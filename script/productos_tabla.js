const cuerpo = document.getElementById('cuerpo_productos');
const rango = document.getElementById('rango_mostrado');
const paginacion = document.getElementById('paginacion');
const formFiltros = document.querySelector('.form_productos');
const campoBuscar = document.getElementById('buscar_producto');
const selEstado = document.getElementById('sel_estado');
const selExistencia = document.getElementById('sel_existencia');
const chkBuscar = document.getElementById('chk_buscar');
const chkEstado = document.getElementById('chk_estado');
const chkExistencia = document.getElementById('chk_existencia');

const MAX_BUSQUEDA = 60;
const REGEX_BUSQUEDA_INVALIDA = /[^a-zA-Z0-9áéíóúÁÉÍÓÚüÜñÑ\s\-_.()']/g;
let paginaActual = 1;

function crear(etiqueta, clase, texto) {
  const elemento = document.createElement(etiqueta);
  if (clase) elemento.className = clase;
  if (texto !== undefined) elemento.textContent = texto;
  return elemento;
}

function formatoPrecio(valor) {
  return '$' + Number(valor).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function escaparHTML(valor) {
  return String(valor ?? '').replace(/[&<>"']/g, (caracter) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[caracter]));
}

// Tarjeta visual de alerta dentro del bloque de filtros
const alertaFiltro = document.createElement('div');
alertaFiltro.id = 'alerta_filtro_productos';
alertaFiltro.setAttribute('role', 'alert');
alertaFiltro.style.cssText = `
  display: none;
  align-items: center;
  gap: 0.65rem;
  margin-top: 1rem;
  padding: 0.75rem 1rem;
  border-radius: 12px;
  background: #fdf2f2;
  border: 1px solid #f5c2c7;
  color: #861427;
  font-size: 0.92rem;
  font-weight: 500;
`;
if (formFiltros) {
  formFiltros.insertAdjacentElement('afterend', alertaFiltro);
}

function mostrarMensajeFiltro(texto) {
  const mensajeLimpio = String(texto ?? '').replace(/\.+$/, '');
  alertaFiltro.innerHTML = `
    <span style="
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 22px;
      height: 22px;
      border-radius: 50%;
      background: #861427;
      color: #fff;
      font-weight: 700;
      font-size: 0.8rem;
      flex-shrink: 0;
    ">!</span>
    <span>${escaparHTML(mensajeLimpio)}</span>
  `;
  alertaFiltro.style.display = 'flex';
}

function ocultarMensajeFiltro() {
  alertaFiltro.style.display = 'none';
  alertaFiltro.innerHTML = '';
}

function filaProducto(p) {
  const fila = document.createElement('tr');

  // Imagen: se pide aparte al servidor
  const celdaImagen = crear('td', 'col_imagen');
  const miniatura = crear('span', 'mini_producto');
  if (p.tiene_imagen) {
    const img = document.createElement('img');
    img.src = '/api/productos/' + p.id + '/imagen';
    img.alt = p.nombre;
    img.loading = 'lazy';
    img.style.cssText = 'width:100%;height:100%;object-fit:cover;border-radius:inherit;display:block';
    miniatura.appendChild(img);
  } else {
    miniatura.setAttribute('aria-label', 'Sin imagen');
  }
  celdaImagen.appendChild(miniatura);

  // Existencia: el servidor indica si es baja
  const celdaExistencia = crear('td', 'col_existencia');
  if (p.existencia_baja) {
    celdaExistencia.appendChild(crear('span', 'chip chip_bajo', String(p.cantidad)));
  } else {
    celdaExistencia.textContent = p.cantidad;
  }

  const activo = p.estado === 'activo';
  const celdaEstado = crear('td', 'col_estado');
  celdaEstado.appendChild(crear('span', activo ? 'chip chip_ok' : 'chip', activo ? '✓ Activo' : 'Inactivo'));

  // Acción editar
  const celdaAcciones = crear('td', 'col_acciones');
  const editar = crear('a', 'enlace_accion', 'Editar');
  editar.href = 'producto_form.html?id=' + p.id;
  celdaAcciones.append(editar);

  fila.append(
    celdaImagen,
    crear('td', 'col_codigo', p.codigo),
    crear('td', 'col_producto', p.nombre),
    crear('td', 'col_total al_derecha', formatoPrecio(p.precio)),
    celdaExistencia,
    celdaEstado,
    celdaAcciones
  );
  return fila;
}

function mostrarMensajeTabla(texto) {
  cuerpo.innerHTML = '';
  const fila = document.createElement('tr');
  const celda = crear('td', '', texto);
  celda.colSpan = 7;
  fila.appendChild(celda);
  cuerpo.appendChild(fila);
}

function botonPagina(texto, destino, etiqueta, deshabilitado) {
  const enlace = crear('a', 'pag_boton', texto);
  enlace.href = '#';
  enlace.dataset.pagina = destino;
  enlace.setAttribute('aria-label', etiqueta);
  if (deshabilitado) enlace.setAttribute('aria-disabled', 'true');
  return enlace;
}

function dibujarPaginacion(pagina, totalPaginas) {
  paginacion.innerHTML = '';
  paginacion.appendChild(botonPagina('‹', pagina - 1, 'Pagina anterior', pagina === 1));

  // Ventana de hasta 5 números alrededor de la página actual
  const fin = Math.min(totalPaginas, Math.max(1, pagina - 2) + 4);
  const inicio = Math.max(1, fin - 4);
  for (let n = inicio; n <= fin; n++) {
    if (n === pagina) {
      const actual = crear('span', 'pag_actual', String(n));
      actual.setAttribute('aria-current', 'page');
      paginacion.appendChild(actual);
    } else {
      paginacion.appendChild(botonPagina(String(n), n, 'Ir a la pagina ' + n, false));
    }
  }

  paginacion.appendChild(botonPagina('›', pagina + 1, 'Pagina siguiente', pagina === totalPaginas));
}

// Pide los productos al servidor con los filtros activos y dibuja la tabla
async function cargarProductos() {
  const busquedaActiva = chkBuscar && chkBuscar.checked ? campoBuscar.value.trim() : '';
  const estadoActivo = chkEstado && chkEstado.checked ? selEstado.value : 'Todos';
  const existenciaActiva = chkExistencia && chkExistencia.checked ? selExistencia.value : 'Todas';

  const parametros = new URLSearchParams({
    busqueda: busquedaActiva,
    estado: estadoActivo,
    existencia: existenciaActiva,
    pagina: paginaActual
  });

  try {
    const respuesta = await fetch('/api/productos?' + parametros);
    const datos = await respuesta.json();
    if (!respuesta.ok) throw new Error(datos.mensaje);

    paginaActual = datos.pagina; // el servidor corrige la página si quedó fuera de rango

    if (datos.productos.length === 0) {
      mostrarMensajeTabla('No se encontraron productos');
      rango.textContent = 'Mostrando 0 de 0';
    } else {
      cuerpo.innerHTML = '';
      datos.productos.forEach((p) => cuerpo.appendChild(filaProducto(p)));
      const desde = (datos.pagina - 1) * datos.porPagina + 1;
      const hasta = desde + datos.productos.length - 1;
      rango.textContent = 'Mostrando ' + desde + '–' + hasta + ' de ' + datos.total;
    }
    dibujarPaginacion(datos.pagina, datos.totalPaginas);
  } catch (e) {
    mostrarMensajeTabla('No se pudieron cargar los productos');
  }
}

// Bloquea signos especiales (permite letras, números, espacios y ' ( ) - _ .) y limita a 60 caracteres
if (campoBuscar) {
  campoBuscar.maxLength = MAX_BUSQUEDA;

  campoBuscar.addEventListener('keydown', (evento) => {
    const teclasPermitidas = [
      'Backspace',
      'Delete',
      'Tab',
      'Escape',
      'Enter',
      'ArrowLeft',
      'ArrowRight',
      'ArrowUp',
      'ArrowDown',
      'Home',
      'End'
    ];
    if (evento.ctrlKey || evento.metaKey || evento.altKey || teclasPermitidas.includes(evento.key)) {
      return;
    }

    REGEX_BUSQUEDA_INVALIDA.lastIndex = 0;
    if (evento.key.length === 1 && REGEX_BUSQUEDA_INVALIDA.test(evento.key)) {
      REGEX_BUSQUEDA_INVALIDA.lastIndex = 0;
      evento.preventDefault();
      mostrarMensajeFiltro('El código o nombre no admite signos especiales');
      return;
    }
    REGEX_BUSQUEDA_INVALIDA.lastIndex = 0;

    const haySeleccion = campoBuscar.selectionStart !== campoBuscar.selectionEnd;
    if (evento.key.length === 1 && !haySeleccion && campoBuscar.value.length >= MAX_BUSQUEDA) {
      evento.preventDefault();
      mostrarMensajeFiltro('La búsqueda por código o nombre no puede tener más de 60 caracteres');
    }
  });

  campoBuscar.addEventListener('input', () => {
    const sinSignos = campoBuscar.value.replace(REGEX_BUSQUEDA_INVALIDA, '');
    if (sinSignos !== campoBuscar.value) {
      campoBuscar.value = sinSignos.slice(0, MAX_BUSQUEDA);
      mostrarMensajeFiltro('El código o nombre no admite signos especiales');
    } else if (campoBuscar.value.length > MAX_BUSQUEDA) {
      campoBuscar.value = campoBuscar.value.slice(0, MAX_BUSQUEDA);
      mostrarMensajeFiltro('La búsqueda por código o nombre no puede tener más de 60 caracteres');
    } else {
      ocultarMensajeFiltro();
    }

    if (chkBuscar && campoBuscar.value.trim() !== '') {
      chkBuscar.checked = true;
    }
  });
}

if (chkBuscar) {
  chkBuscar.addEventListener('change', () => {
    ocultarMensajeFiltro();
    if (chkBuscar.checked && campoBuscar) {
      campoBuscar.focus();
    }
  });
}

if (selEstado && chkEstado) {
  selEstado.addEventListener('change', () => {
    ocultarMensajeFiltro();
    chkEstado.checked = true;
  });
}
if (selExistencia && chkExistencia) {
  selExistencia.addEventListener('change', () => {
    ocultarMensajeFiltro();
    chkExistencia.checked = true;
  });
}

formFiltros.addEventListener('submit', (evento) => {
  evento.preventDefault();
  ocultarMensajeFiltro();

  if (chkBuscar && chkBuscar.checked) {
    const textoBusqueda = campoBuscar ? campoBuscar.value.trim() : '';
    if (!textoBusqueda) {
      mostrarMensajeFiltro('El campo de código o nombre está vacío');
      campoBuscar?.focus();
      return;
    }
  }

  paginaActual = 1;
  cargarProductos();
});

formFiltros.addEventListener('reset', () => {
  ocultarMensajeFiltro();
  setTimeout(() => {
    paginaActual = 1;
    cargarProductos();
  }, 0);
});

// Clics en la paginación
paginacion.addEventListener('click', (evento) => {
  const enlace = evento.target.closest('a[data-pagina]');
  if (!enlace) return;
  evento.preventDefault();
  if (enlace.getAttribute('aria-disabled') === 'true') return;
  paginaActual = Number(enlace.dataset.pagina);
  cargarProductos();
});

cargarProductos();