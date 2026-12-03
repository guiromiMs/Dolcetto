const formFiltros = document.getElementById('form_filtros');
const chkFolio = document.getElementById('chk_folio');
const chkFecha = document.getElementById('chk_fecha');
const chkProveedor = document.getElementById('chk_proveedor');
const campoFolio = document.getElementById('buscar_folio');
const fechaInicial = document.getElementById('fecha_inicial');
const fechaFinal = document.getElementById('fecha_final');
const selProveedor = document.getElementById('sel_proveedor');
const totalRegistradas = document.getElementById('compras_reg');
const totalComprado = document.getElementById('total_comprado');
const cuerpo = document.getElementById('cuerpo_compras');
const rango = document.querySelector('.pie_tabla > span');
const paginacion = document.getElementById('paginacion');

const MAX_DIGITOS_FOLIO = 9;

let paginaActual = 1;
let cargandoDetalle = false;

function crear(etiqueta, clase, texto) {
  const elemento = document.createElement(etiqueta);
  if (clase) elemento.className = clase;
  if (texto !== undefined) elemento.textContent = texto;
  return elemento;
}

function formatoNumero(n) {
  return Number(n).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function dinero(n) {
  return '$' + formatoNumero(n);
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
alertaFiltro.id = 'alerta_filtro_compras';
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
formFiltros.insertAdjacentElement('afterend', alertaFiltro);

function mostrarMensaje(texto) {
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
    <span>${escaparHTML(texto)}</span>
  `;
  alertaFiltro.style.display = 'flex';
}

function quitarMensaje() {
  alertaFiltro.style.display = 'none';
  alertaFiltro.innerHTML = '';
}

// Limpia el folio dejando solo prefijo opcional "C-" y hasta 9 dígitos
function normalizarFolio(valor) {
  const sinInvalidos = String(valor || '').replace(/[^cC0-9-]/g, '');
  const huboCaracteresInvalidos = sinInvalidos !== String(valor || '');

  let resto = sinInvalidos;
  let prefijo = '';

  if (/^[cC]/.test(resto)) {
    prefijo = 'C';
    resto = resto.slice(1);
    if (resto.startsWith('-')) {
      prefijo = 'C-';
      resto = resto.slice(1);
    }
  }

  const soloDigitos = resto.replace(/\D/g, '');
  const excedioDigitos = soloDigitos.length > MAX_DIGITOS_FOLIO;
  const digitosRecortados = soloDigitos.slice(0, MAX_DIGITOS_FOLIO);

  return {
    texto: prefijo + digitosRecortados,
    huboCaracteresInvalidos,
    excedioDigitos
  };
}

function validarFiltrosSeleccionados() {
  quitarMensaje();

  if (!chkFolio.checked && !chkFecha.checked && !chkProveedor.checked) {
    mostrarMensaje('Seleccione un tipo de filtro');
    chkFolio.focus();
    return false;
  }

  if (chkFolio.checked) {
    const valorFolio = campoFolio.value.trim();
    const soloDigitos = valorFolio.replace(/\D/g, '');

    if (valorFolio === '') {
      mostrarMensaje('Escriba un número de folio para realizar la búsqueda');
      campoFolio.focus();
      return false;
    }
    if (soloDigitos.length === 0 || soloDigitos.length > MAX_DIGITOS_FOLIO) {
      mostrarMensaje('Escriba un folio válido de hasta 9 dígitos, por ejemplo C-0042');
      campoFolio.focus();
      return false;
    }
  }

  if (chkFecha.checked) {
    const tieneInicio = Boolean(fechaInicial.value);
    const tieneFinal = Boolean(fechaFinal.value);

    if (!tieneInicio && !tieneFinal) {
      mostrarMensaje('Ingrese fecha de inicio y fecha final');
      fechaInicial.focus();
      return false;
    }
    if (!tieneInicio) {
      mostrarMensaje('Ingrese fecha de inicio');
      fechaInicial.focus();
      return false;
    }
    if (!tieneFinal) {
      mostrarMensaje('Ingrese fecha final');
      fechaFinal.focus();
      return false;
    }
    if (fechaInicial.value > fechaFinal.value) {
      mostrarMensaje('La fecha de inicio no puede ser mayor que la fecha final');
      fechaInicial.focus();
      return false;
    }
  }

  return true;
}

// Filtra caracteres y marca checkbox automáticamente al escribir el folio
campoFolio.addEventListener('input', () => {
  const resultado = normalizarFolio(campoFolio.value);
  campoFolio.value = resultado.texto;

  if (resultado.excedioDigitos) {
    mostrarMensaje('El folio no puede tener más de 9 dígitos');
  } else if (resultado.huboCaracteresInvalidos) {
    mostrarMensaje('El folio solo acepta el prefijo C- y números');
  } else {
    quitarMensaje();
  }

  if (campoFolio.value.trim() !== '') {
    chkFolio.checked = true;
  }
});

[fechaInicial, fechaFinal].forEach((campoFecha) => {
  campoFecha.addEventListener('change', () => {
    quitarMensaje();
    if (fechaInicial.value || fechaFinal.value) {
      chkFecha.checked = true;
    }
  });
});

selProveedor.addEventListener('change', () => {
  quitarMensaje();
  chkProveedor.checked = true;
});

chkFolio.addEventListener('change', () => {
  quitarMensaje();
  if (chkFolio.checked) {
    campoFolio.focus();
  } else {
    campoFolio.value = '';
  }
});

chkFecha.addEventListener('change', () => {
  quitarMensaje();
  if (!chkFecha.checked) {
    fechaInicial.value = '';
    fechaFinal.value = '';
  } else {
    fechaInicial.focus();
  }
});

chkProveedor.addEventListener('change', () => {
  quitarMensaje();
  if (!chkProveedor.checked) {
    selProveedor.value = '';
  } else {
    selProveedor.focus();
  }
});

// Solo se envian los filtros cuyas casillas estan marcadas (y que tengan algo escrito o elegido)
function parametrosFiltros() {
  const parametros = new URLSearchParams();
  if (chkFolio.checked && campoFolio.value.trim()) {
    parametros.set('folio', campoFolio.value.trim());
  }
  if (chkFecha.checked) {
    if (fechaInicial.value) parametros.set('fecha_inicial', fechaInicial.value);
    if (fechaFinal.value) parametros.set('fecha_final', fechaFinal.value);
  }
  if (chkProveedor.checked && selProveedor.value) {
    parametros.set('proveedor', selProveedor.value);
  }
  parametros.set('pagina', paginaActual);
  return parametros;
}

// El proveedor se escribe a mano al registrar la compra, asi que la lista sale de las compras guardadas
async function cargarProveedores() {
  try {
    const respuesta = await fetch('/api/compras/proveedores');
    const datos = await respuesta.json();
    if (!datos.ok) return;

    Array.from(selProveedor.options)
      .filter((opcion) => opcion.value !== '')
      .forEach((opcion) => opcion.remove());
    datos.proveedores.forEach((nombre) => {
      const opcion = document.createElement('option');
      opcion.value = nombre;
      opcion.textContent = nombre;
      selProveedor.appendChild(opcion);
    });
  } catch (e) {
    // Sin lista de proveedores: el resto de la pantalla sigue funcionando
  }
}

// Ventana modal con el detalle de la compra (mismo diseño que Ventas y Devoluciones)
function mostrarDetalleModal(compra, lineas) {
  if (!document.getElementById('estilos-modal-compra')) {
    const estilo = document.createElement('style');
    estilo.id = 'estilos-modal-compra';
    estilo.textContent = `
      .modal-compra {
        width: min(760px, calc(100% - 28px));
        max-width: 760px;
        max-height: 88vh;
        padding: 0;
        border: none;
        border-radius: 20px;
        background: transparent;
        overflow: visible;
        margin: auto;
      }

      .modal-compra::backdrop {
        background: rgba(30, 20, 35, 0.62);
        backdrop-filter: blur(3px);
      }

      .modal-compra-tarjeta {
        background: #fff;
        border-radius: 20px;
        overflow: hidden;
        max-height: 88vh;
        display: flex;
        flex-direction: column;
        font-family: Inter, Arial, sans-serif;
        color: #333;
        box-shadow: 0 18px 55px rgba(0, 0, 0, 0.20);
      }

      .modal-compra-encabezado {
        background: linear-gradient(135deg, #f1aa99, #F2D1C9);
        color: #1f1414;
        padding: 25px 28px;
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 15px;
      }

      .modal-compra-encabezado h2 {
        font-size: 23px;
        margin: 4px 0;
      }

      .modal-compra-cerrar {
        border: none;
        border-radius: 50%;
        width: 36px;
        height: 36px;
        flex-shrink: 0;
        background: rgba(226, 111, 111, 0.18);
        color: #fff;
        font-size: 24px;
        cursor: pointer;
      }

      .modal-compra-cerrar:hover {
        background: rgba(255, 255, 255, 0.35);
      }

      .modal-compra-contenido {
        padding: 25px 28px;
        overflow-y: auto;
      }

      .modal-compra-subtitulo {
        font-size: 15px;
        margin: 0 0 15px;
        color: #B01F33;
      }

      .modal-compra-datos {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 15px;
        margin-bottom: 22px;
      }

      .modal-compra-dato {
        background: #fbf7f7;
        border: 1px solid #eee5f0;
        padding: 13px;
        border-radius: 11px;
        min-width: 0;
      }

      .modal-compra-dato span {
        display: block;
        font-size: 11px;
        color: #b58989;
        margin-bottom: 6px;
      }

      .modal-compra-dato strong {
        font-size: 14px;
        overflow-wrap: anywhere;
      }

      .modal-compra-tabla-contenedor {
        overflow-x: auto;
        border: 1px solid #eee8ef;
        border-radius: 11px;
      }

      .modal-compra-tabla {
        width: 100%;
        min-width: 530px;
        border-collapse: collapse;
        font-size: 12px;
      }

      .modal-compra-tabla th {
        background: #fbf7f7;
        color: #222;
        padding: 13px 12px;
        text-align: left;
      }

      .modal-compra-tabla td {
        padding: 13px 12px;
        border-top: 1px solid #eee8ef;
      }

      .modal-compra-tabla .numerico {
        text-align: right;
        white-space: nowrap;
      }

      .modal-compra-total {
        margin-top: 22px;
        padding: 18px;
        border-radius: 12px;
        background: #f7cece;
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 12px;
      }

      .modal-compra-total span {
        color: #784747;
        font-weight: 600;
        font-size: 14px;
      }

      .modal-compra-total strong {
        font-size: 23px;
        color: #784747;
      }

      .modal-compra-pie {
        display: flex;
        justify-content: flex-end;
        margin-top: 20px;
      }

      .modal-compra-boton {
        background: #861427;
        color: white;
        border: 2px solid #861427;
        border-radius: 9px;
        padding: 11px 25px;
        font-weight: 600;
        cursor: pointer;
      }

      .modal-compra-boton:hover {
        background: white;
        color: #861427;
      }

      @media (max-width: 550px) {
        .modal-compra-encabezado,
        .modal-compra-contenido {
          padding: 20px;
        }

        .modal-compra-datos {
          grid-template-columns: 1fr;
        }

        .modal-compra-total strong {
          font-size: 19px;
        }
      }
    `;
    document.head.appendChild(estilo);
  }

  const filasProductos = (lineas || []).map((l) => `
    <tr>
      <td>${escaparHTML(l.codigo || '—')}</td>
      <td>${escaparHTML(l.nombre)}</td>
      <td class="numerico">${Number(l.cantidad)}</td>
      <td class="numerico">${dinero(l.costo_unitario)}</td>
      <td class="numerico">${dinero(l.importe)}</td>
    </tr>
  `).join('');

  const folioMostrar = compra.folio_texto || `C-${String(compra.folio || '').padStart(4, '0')}`;
  const totalPiezas = Number(compra.articulos || 0);

  const modal = document.createElement('dialog');
  modal.className = 'modal-compra';
  modal.setAttribute('aria-labelledby', 'titulo-modal-compra');

  modal.innerHTML = `
    <div class="modal-compra-tarjeta">
      <header class="modal-compra-encabezado">
        <div>
          <h2 id="titulo-modal-compra">Detalle de compra</h2>
          <h2>${escaparHTML(folioMostrar)}</h2>
        </div>
        <button type="button" class="modal-compra-cerrar" data-cerrar aria-label="Cerrar ventana">
          &times;
        </button>
      </header>
      <div class="modal-compra-contenido">
        <h3 class="modal-compra-subtitulo">Información general</h3>
        <div class="modal-compra-datos">
          <div class="modal-compra-dato">
            <span>Proveedor</span>
            <strong>${escaparHTML(compra.proveedor || '—')}</strong>
          </div>
          <div class="modal-compra-dato">
            <span>Fecha y hora</span>
            <strong>${escaparHTML(compra.fecha_hora || '—')}</strong>
          </div>
          <div class="modal-compra-dato">
            <span>Responsable</span>
            <strong>${escaparHTML(compra.responsable || '—')}</strong>
          </div>
          <div class="modal-compra-dato">
            <span>Artículos comprados</span>
            <strong>${totalPiezas}</strong>
          </div>
        </div>

        <h3 class="modal-compra-subtitulo">Productos comprados</h3>
        <div class="modal-compra-tabla-contenedor">
          <table class="modal-compra-tabla">
            <thead>
              <tr>
                <th>Código</th>
                <th>Producto</th>
                <th class="numerico">Cantidad</th>
                <th class="numerico">Costo unitario</th>
                <th class="numerico">Importe</th>
              </tr>
            </thead>
            <tbody>
              ${filasProductos || `
                <tr>
                  <td colspan="5">No hay productos registrados en esta compra</td>
                </tr>
              `}
            </tbody>
          </table>
        </div>

        <div class="modal-compra-total">
          <span>Total de la compra · ${totalPiezas} piezas</span>
          <strong>${dinero(compra.total)}</strong>
        </div>

        <div class="modal-compra-pie">
          <button type="button" class="modal-compra-boton" data-cerrar>Cerrar</button>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  const cerrarModal = () => {
    if (modal.open) modal.close();
  };

  modal.querySelectorAll('[data-cerrar]').forEach((boton) => {
    boton.addEventListener('click', cerrarModal);
  });

  modal.addEventListener('click', (evento) => {
    if (evento.target === modal) cerrarModal();
  });

  modal.addEventListener('close', () => {
    modal.remove();
  }, { once: true });

  modal.showModal();
}

async function abrirDetalleCompra(compraResumen) {
  if (cargandoDetalle) return;
  cargandoDetalle = true;
  quitarMensaje();

  try {
    const respuesta = await fetch('/api/compras/' + encodeURIComponent(compraResumen.folio));
    const datos = await respuesta.json();
    if (!datos.ok) {
      mostrarMensaje(datos.mensaje || 'No se pudo cargar el detalle de la compra');
      return;
    }

    const compraCompleta = {
      ...compraResumen,
      ...(datos.compra || {})
    };
    mostrarDetalleModal(compraCompleta, datos.lineas || []);
  } catch (e) {
    mostrarMensaje('No se pudo cargar el detalle de la compra');
  } finally {
    cargandoDetalle = false;
  }
}

function filaCompra(c) {
  const fila = document.createElement('tr');

  const celdaEstado = crear('td', 'col_estado');
  celdaEstado.appendChild(crear('span', 'chip chip_ok', c.estado));

  const enlace = crear('a', 'enlace_accion', 'Ver detalle');
  enlace.href = '#';
  enlace.addEventListener('click', (evento) => {
    evento.preventDefault();
    abrirDetalleCompra(c);
  });
  const celdaAcciones = crear('td', 'col_acciones');
  celdaAcciones.appendChild(enlace);

  fila.append(
    crear('td', 'col_folio', c.folio_texto),
    crear('td', 'col_fecha', c.fecha_hora),
    crear('td', 'col_proveedor', c.proveedor),
    crear('td', 'col_responsable', c.responsable),
    crear('td', 'col_articulos', String(c.articulos)),
    crear('td', 'col_total al_derecha', dinero(c.total)),
    celdaEstado,
    celdaAcciones
  );
  return fila;
}

function mostrarMensajeTabla(texto) {
  cuerpo.innerHTML = '';
  const fila = document.createElement('tr');
  const celda = crear('td', '', texto);
  celda.colSpan = 8;
  fila.appendChild(celda);
  cuerpo.appendChild(fila);
}

// paginacion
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

  // Ventana de hasta 5 numeros alrededor de la pagina actual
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

async function cargarCompras() {
  quitarMensaje();
  try {
    const respuesta = await fetch('/api/compras?' + parametrosFiltros());
    const datos = await respuesta.json();

    // Filtros invalidos (por ejemplo fecha inicial posterior a la final): se avisa y se deja la tabla como estaba
    if (!datos.ok) {
      mostrarMensaje(datos.mensaje);
      return;
    }

    paginaActual = datos.pagina;
    totalRegistradas.textContent = datos.total;
    totalComprado.textContent = formatoNumero(datos.total_comprado);

    if (datos.compras.length === 0) {
      mostrarMensajeTabla('No se encontraron compras con esos filtros');
      rango.textContent = 'Mostrando 0 de 0';
    } else {
      cuerpo.innerHTML = '';
      datos.compras.forEach((c) => cuerpo.appendChild(filaCompra(c)));
      const desde = (datos.pagina - 1) * datos.porPagina + 1;
      const hasta = desde + datos.compras.length - 1;
      rango.textContent = 'Mostrando ' + desde + '–' + hasta + ' de ' + datos.total;
    }
    dibujarPaginacion(datos.pagina, datos.totalPaginas);
  } catch (e) {
    mostrarMensajeTabla('No se pudieron cargar las compras');
  }
}

formFiltros.addEventListener('submit', (evento) => {
  evento.preventDefault();
  if (!validarFiltrosSeleccionados()) return;
  paginaActual = 1;
  cargarCompras();
});

formFiltros.addEventListener('reset', () => {
  quitarMensaje();
  if (window.location.search) {
    window.history.replaceState({}, '', window.location.pathname);
  }
  paginaActual = 1;
  setTimeout(cargarCompras, 0); // en el evento reset los campos todavia no se han limpiado
});

paginacion.addEventListener('click', (evento) => {
  const enlace = evento.target.closest('a[data-pagina]');
  if (!enlace) return;
  evento.preventDefault();
  if (enlace.getAttribute('aria-disabled') === 'true') return;
  paginaActual = Number(enlace.dataset.pagina);
  cargarCompras();
});

// Aplicar filtro automático si viene ?folio= desde inicio_admin.html
const paramsUrl = new URLSearchParams(window.location.search);
const folioUrl = (paramsUrl.get('folio') || '').trim();
if (folioUrl && chkFolio && campoFolio) {
  chkFolio.checked = true;
  campoFolio.value = normalizarFolio(folioUrl).texto;
}

cargarProveedores();
cargarCompras();