const campoFolio = document.getElementById('folio_compra');
const campoFecha = document.getElementById('fecha_compra');
const campoProveedor = document.getElementById('sel_proveedor');
const campoResponsable = document.getElementById('usuario_resp');
const formDetalle = document.querySelector('.form_detalle');
const campoCodigo = document.getElementById('codigo_producto');
const campoNombre = document.getElementById('buscar_nombre');
const cuerpo = document.getElementById('cuerpo_detalle');
const totalCompra = document.getElementById('total_compra');
const botonConfirmar = document.querySelector('.barra_total .boton_ok');

const MAX_CANTIDAD = 10000;
const MAX_COSTO = 10000;
const MAX_CODIGO = 20;
const MAX_BUSQUEDA = 60;
const MAX_PROVEEDOR = 60;
const REGEX_TEXTO_INVALIDO = /[^a-zA-Z0-9áéíóúÁÉÍÓÚüÜñÑ\s().&'-]/g;

// Usuario que inició sesión
let usuario = null;
try {
  usuario = JSON.parse(sessionStorage.getItem('usuario'));
} catch (e) {
  usuario = null;
}

// Líneas de la compra en pantalla: { id, codigo, nombre, cantidad, costo }
let lineas = [];
let guardando = false;

function crear(etiqueta, clase, texto) {
  const elemento = document.createElement(etiqueta);
  if (clase) elemento.className = clase;
  if (texto !== undefined) elemento.textContent = texto;
  return elemento;
}

function dosDigitos(n) {
  return String(n).padStart(2, '0');
}

function ahoraTexto() {
  const d = new Date();
  return (
    d.getFullYear() + '-' + dosDigitos(d.getMonth() + 1) + '-' + dosDigitos(d.getDate()) +
    ' ' + dosDigitos(d.getHours()) + ':' + dosDigitos(d.getMinutes())
  );
}

function formatoNumero(n) {
  return Number(n).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function dinero(n) {
  return '$' + formatoNumero(n);
}

// Convierte lo que escribió el usuario en número; NaN si no es válido
function aNumero(texto) {
  const limpio = String(texto).replace(/[$,\s]/g, '');
  const numero = Number(limpio);
  return limpio !== '' && Number.isFinite(numero) ? numero : NaN;
}

function importeLinea(linea) {
  const costo = aNumero(linea.costo);
  return Number.isFinite(costo) ? Math.round(linea.cantidad * costo * 100) / 100 : 0;
}

function actualizarTotal() {
  const centavos = lineas.reduce((suma, l) => suma + Math.round(importeLinea(l) * 100), 0);
  totalCompra.textContent = formatoNumero(centavos / 100);
}

// Mensaje unificado (mismo estilo de alerta que en Devolución)
const mensaje = document.createElement('p');
mensaje.className = 'msj_error';
mensaje.setAttribute('role', 'alert');

function mostrarMensaje(texto, tipo = 'error') {
  mensaje.textContent = texto;
  mensaje.style.padding = '0.65rem 1rem';
  mensaje.style.borderRadius = '10px';

  if (tipo === 'ok') {
    mensaje.style.color = '#067647';
    mensaje.style.backgroundColor = '#ecfdf3';
    mensaje.style.border = '1px solid #abefc6';
    mensaje.style.fontWeight = '600';
  } else {
    mensaje.style.color = '#b42318';
    mensaje.style.backgroundColor = '#fef3f2';
    mensaje.style.border = '1px solid #fecdca';
    mensaje.style.fontWeight = '';
  }

  if (!mensaje.isConnected) {
    document.querySelector('.barra_total').before(mensaje);
  }
}

function quitarMensaje() {
  mensaje.remove();
}

// Filtra caracteres especiales, limita a 60 caracteres y limpia alertas al escribir proveedor
campoProveedor.addEventListener('input', () => {
  const sinSimbolos = campoProveedor.value.replace(REGEX_TEXTO_INVALIDO, '');
  if (sinSimbolos !== campoProveedor.value) {
    campoProveedor.value = sinSimbolos.slice(0, MAX_PROVEEDOR);
    mostrarMensaje('El nombre del proveedor no admite símbolos especiales');
    return;
  }

  if (campoProveedor.value.length > MAX_PROVEEDOR) {
    campoProveedor.value = campoProveedor.value.slice(0, MAX_PROVEEDOR);
    mostrarMensaje('El nombre del proveedor no puede tener más de 60 caracteres');
    return;
  }

  if (campoProveedor.value.trim() !== '') quitarMensaje();
});

// El folio lo asigna la base de datos: aquí solo se muestra y NO se puede escribir
campoFolio.readOnly = true;
campoFolio.placeholder = '';
campoFecha.value = ahoraTexto();
if (usuario) campoResponsable.value = usuario.usuario;

async function cargarFolio() {
  try {
    const respuesta = await fetch('/api/compras/siguiente-folio');
    const datos = await respuesta.json();
    if (datos.ok) campoFolio.value = datos.folio_texto;
  } catch (e) {
    campoFolio.value = '';
  }
}

// Bloquea teclas no válidas en campos numéricos (enteros o decimales)
function bloquearTeclasInvalidas(evento, input, permitirDecimal) {
  const teclasPermitidas = [
    'Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'Tab', 'Home', 'End', 'Enter'
  ];

  if (
    teclasPermitidas.includes(evento.key) ||
    ((evento.ctrlKey || evento.metaKey) && ['a', 'c', 'v', 'x'].includes(evento.key.toLowerCase()))
  ) {
    return;
  }

  if (permitirDecimal && evento.key === '.') {
    if (input.value.includes('.')) {
      evento.preventDefault();
    }
    return;
  }

  if (!/^\d$/.test(evento.key)) {
    evento.preventDefault();
    return;
  }

  if (!permitirDecimal) {
    const todoSeleccionado =
      input.selectionStart === 0 && input.selectionEnd === input.value.length;
    if (evento.key === '0' && (input.value === '' || todoSeleccionado)) {
      evento.preventDefault();
    }
  }
}

// Tabla detalles
function cambiarCantidad(linea, nueva) {
  if (nueva < 1) {
    lineas = lineas.filter((l) => l !== linea);
    quitarMensaje();
  } else if (nueva > MAX_CANTIDAD) {
    linea.cantidad = MAX_CANTIDAD;
    mostrarMensaje('No puedes ingresar una cantidad mayor a 10,000 piezas');
  } else {
    linea.cantidad = nueva;
    quitarMensaje();
  }
  dibujarTabla();
}

function crearFila(linea) {
  const fila = document.createElement('tr');
  const celdaImporte = crear('td', 'col_total al_derecha', dinero(importeLinea(linea)));
  const celdaCantidad = crear('td', 'col_cantidad');
  const control = crear('div', 'control_cantidad');
  const menos = crear('button', '', '−');
  menos.type = 'button';
  menos.setAttribute('aria-label', 'Reducir cantidad');
  const mas = crear('button', '', '+');
  mas.type = 'button';
  mas.setAttribute('aria-label', 'Aumentar cantidad');

  const entrada = document.createElement('input');
  entrada.type = 'text';
  entrada.inputMode = 'numeric';
  entrada.pattern = '[0-9]*';
  entrada.value = String(linea.cantidad);
  entrada.className = 'campo_texto';
  entrada.style.cssText = 'width:82px;height:36px;padding:0 6px;text-align:center';
  entrada.setAttribute('aria-label', 'Cantidad de ' + linea.nombre);

  menos.addEventListener('click', () => cambiarCantidad(linea, linea.cantidad - 1));
  mas.addEventListener('click', () => cambiarCantidad(linea, linea.cantidad + 1));

  entrada.addEventListener('focus', () => entrada.select());
  entrada.addEventListener('keydown', (evento) => {
    if (evento.key === 'Enter') {
      evento.preventDefault();
      entrada.blur();
      return;
    }
    bloquearTeclasInvalidas(evento, entrada, false);
  });

  entrada.addEventListener('input', () => {
    const soloDigitos = entrada.value.replace(/\D/g, '').replace(/^0+/, '');
    if (soloDigitos === '') {
      entrada.value = '';
      quitarMensaje();
      return;
    }

    let numero = Number(soloDigitos);
    if (numero > MAX_CANTIDAD) {
      numero = MAX_CANTIDAD;
      mostrarMensaje('No puedes ingresar una cantidad mayor a 10,000 piezas');
    } else {
      quitarMensaje();
    }

    entrada.value = String(numero);
    linea.cantidad = numero;
    celdaImporte.textContent = dinero(importeLinea(linea));
    actualizarTotal();
  });

  // Si se sale del campo vacío, se restaura la última cantidad válida
  entrada.addEventListener('blur', () => {
    entrada.value = String(linea.cantidad);
  });

  control.append(menos, entrada, mas);
  celdaCantidad.appendChild(control);

  // Costo unitario
  const celdaCosto = crear('td', 'col_costo');
  const etiqueta = crear('label', 'solo_lector', 'Costo unitario de ' + linea.nombre);
  etiqueta.htmlFor = 'costo_' + linea.id;
  const costo = document.createElement('input');
  costo.type = 'text';
  costo.inputMode = 'decimal';
  costo.id = 'costo_' + linea.id;
  costo.className = 'campo_texto campo_costo';
  costo.placeholder = '$0.00';
  costo.value = linea.costo;

  costo.addEventListener('focus', () => costo.select());
  costo.addEventListener('keydown', (evento) => {
    if (evento.key === 'Enter') {
      evento.preventDefault();
      costo.blur();
      return;
    }
    bloquearTeclasInvalidas(evento, costo, true);
  });

  costo.addEventListener('input', () => {
    let limpio = costo.value.replace(/[^0-9.]/g, '');

    const indicePunto = limpio.indexOf('.');
    if (indicePunto !== -1) {
      const enteros = limpio.slice(0, indicePunto);
      const decimales = limpio.slice(indicePunto + 1).replace(/\./g, '').slice(0, 2);
      limpio = (enteros === '' ? '0' : enteros) + '.' + decimales;
    }

    if (limpio.length > 1 && limpio.startsWith('0') && limpio[1] !== '.') {
      limpio = limpio.replace(/^0+/, '') || '0';
    }

    const numero = aNumero(limpio);
    if (Number.isFinite(numero) && numero > MAX_COSTO) {
      limpio = MAX_COSTO.toFixed(2);
      mostrarMensaje('No puedes ingresar un costo unitario mayor a $10,000.00');
    } else {
      quitarMensaje();
    }

    costo.value = limpio;
    linea.costo = limpio;
    celdaImporte.textContent = dinero(importeLinea(linea));
    actualizarTotal();
  });

  celdaCosto.append(etiqueta, costo);

  fila.append(
    crear('td', 'col_codigo', linea.codigo),
    crear('td', 'col_producto', linea.nombre),
    celdaCantidad,
    celdaCosto,
    celdaImporte
  );
  return fila;
}

function dibujarTabla() {
  cuerpo.innerHTML = '';
  const sinProductos = lineas.length === 0;

  if (sinProductos) {
    const fila = document.createElement('tr');
    const celda = crear('td', '', 'Agrega productos con el lector de códigos o buscándolos por nombre');
    celda.colSpan = 5;
    fila.appendChild(celda);
    cuerpo.appendChild(fila);
  } else {
    lineas.forEach((l) => cuerpo.appendChild(crearFila(l)));
  }

  // El botón Confirmar compra solo se habilita cuando hay al menos un producto en la tabla
  botonConfirmar.disabled = sinProductos;
  botonConfirmar.style.opacity = sinProductos ? '0.55' : '1';
  botonConfirmar.style.cursor = sinProductos ? 'not-allowed' : 'pointer';

  actualizarTotal();
}

// Agrega el producto con cantidad 1, o suma 1 si ya estaba en la compra
function agregarProducto(producto) {
  const existente = lineas.find((l) => l.id === producto.id);
  let esNueva = false;
  if (existente) {
    if (existente.cantidad >= MAX_CANTIDAD) {
      mostrarMensaje('No puedes ingresar una cantidad mayor a 10,000 piezas');
    } else {
      existente.cantidad += 1;
    }
  } else {
    esNueva = true;
    const costoSugerido =
      producto.ultimo_costo != null
        ? Math.min(Number(producto.ultimo_costo), MAX_COSTO).toFixed(2)
        : '';
    lineas.push({
      id: producto.id,
      codigo: producto.codigo,
      nombre: producto.nombre,
      cantidad: 1,
      costo: costoSugerido
    });
  }
  dibujarTabla();

  campoCodigo.value = '';
  campoNombre.value = '';
  const campoCostoNuevo = document.getElementById('costo_' + producto.id);
  if (esNueva && campoCostoNuevo && campoCostoNuevo.value === '') campoCostoNuevo.focus();
  else campoCodigo.focus();
}

formDetalle.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  quitarMensaje();
  const codigo = campoCodigo.value.trim();
  const nombre = campoNombre.value.trim();

  try {
    if (codigo) {
      const respuesta = await fetch('/api/compras/producto?' + new URLSearchParams({ codigo }));
      const datos = await respuesta.json();
      if (!datos.ok) {
        mostrarMensaje(datos.mensaje);
        campoCodigo.select();
        return;
      }
      agregarProducto(datos.producto);
    } else if (nombre) {
      const respuesta = await fetch('/api/compras/productos?' + new URLSearchParams({ busqueda: nombre }));
      const datos = await respuesta.json();
      const encontrados = datos.productos || [];

      let elegido = null;
      if (encontrados.length === 1) {
        elegido = encontrados[0];
      } else {
        const iguales = encontrados.filter((p) => p.nombre.toLowerCase() === nombre.toLowerCase());
        if (iguales.length === 1) elegido = iguales[0];
      }
      if (!elegido) {
        mostrarMensaje(
          encontrados.length === 0
            ? 'No se encontró ningún producto activo que coincida con "' + nombre + '"'
            : 'Hay varios productos que coinciden con "' + nombre + '". Elige uno de las sugerencias o escribe su código'
        );
        return;
      }
      agregarProducto(elegido);
    } else {
      mostrarMensaje('Escribe o escanea un código, o busca un producto por nombre');
    }
  } catch (e) {
    mostrarMensaje('No se pudo conectar con el servidor');
  }
});

// Sugerencias mientras se escribe el nombre
const listaSugerencias = document.createElement('datalist');
listaSugerencias.id = 'sugerencias_producto';
document.body.appendChild(listaSugerencias);
campoNombre.setAttribute('list', listaSugerencias.id);

campoCodigo.addEventListener('input', () => {
  campoNombre.value = '';

  const sinSimbolos = campoCodigo.value.replace(/[^a-zA-Z0-9ñÑ_-]/g, '');
  if (sinSimbolos !== campoCodigo.value) {
    campoCodigo.value = sinSimbolos;
    mostrarMensaje('El código solo puede contener letras, números y guiones');
    return;
  }

  if (campoCodigo.value.length > MAX_CODIGO) {
    campoCodigo.value = campoCodigo.value.slice(0, MAX_CODIGO);
    mostrarMensaje('El código de producto no puede tener más de 20 caracteres');
  } else {
    quitarMensaje();
  }
});

let temporizador = null;
let numeroBusqueda = 0;
campoNombre.addEventListener('input', () => {
  campoCodigo.value = '';
  clearTimeout(temporizador);

  const sinSimbolos = campoNombre.value.replace(REGEX_TEXTO_INVALIDO, '');
  if (sinSimbolos !== campoNombre.value) {
    campoNombre.value = sinSimbolos.slice(0, MAX_BUSQUEDA);
    mostrarMensaje('La búsqueda por nombre no admite símbolos especiales');
  } else if (campoNombre.value.length > MAX_BUSQUEDA) {
    campoNombre.value = campoNombre.value.slice(0, MAX_BUSQUEDA);
    mostrarMensaje('La búsqueda por nombre no puede tener más de 60 caracteres');
  } else {
    quitarMensaje();
  }

  const texto = campoNombre.value.trim();
  if (texto.length < 2) {
    listaSugerencias.innerHTML = '';
    return;
  }
  temporizador = setTimeout(async () => {
    const miBusqueda = ++numeroBusqueda;
    try {
      const respuesta = await fetch('/api/compras/productos?' + new URLSearchParams({ busqueda: texto }));
      const datos = await respuesta.json();
      if (miBusqueda !== numeroBusqueda) return;
      listaSugerencias.innerHTML = '';
      (datos.productos || []).forEach((p) => {
        const opcion = document.createElement('option');
        opcion.value = p.nombre;
        opcion.label = p.codigo;
        listaSugerencias.appendChild(opcion);
      });
    } catch (e) {

    }
  }, 250);
});

// Confirma compra
botonConfirmar.addEventListener('click', async () => {
  if (guardando || lineas.length === 0) return;
  quitarMensaje();

  if (!usuario) {
    mostrarMensaje('Tu sesión no es válida. Vuelve a iniciar sesión');
    return;
  }
  const proveedorLimpio = campoProveedor.value.trim();
  if (!proveedorLimpio) {
    mostrarMensaje('Ingresa el proveedor');
    campoProveedor.focus();
    return;
  }
  if (proveedorLimpio.length > MAX_PROVEEDOR) {
    mostrarMensaje('El nombre del proveedor no puede tener más de 60 caracteres');
    campoProveedor.focus();
    return;
  }
  if (lineas.length === 0) {
    mostrarMensaje('Agrega al menos un producto a la compra');
    return;
  }
  const sinCosto = lineas.find((l) => !(aNumero(l.costo) > 0) || aNumero(l.costo) > MAX_COSTO);
  if (sinCosto) {
    mostrarMensaje('Ingresa un costo unitario válido (entre $0.01 y $10,000.00) para "' + sinCosto.nombre + '"');
    const campo = document.getElementById('costo_' + sinCosto.id);
    if (campo) campo.focus();
    return;
  }

  guardando = true;
  botonConfirmar.disabled = true;
  try {
    const respuesta = await fetch('/api/compras', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        usuario_id: usuario.id,
        proveedor: proveedorLimpio,
        lineas: lineas.map((l) => ({
          producto_id: l.id,
          cantidad: l.cantidad,
          costo_unitario: aNumero(l.costo)
        }))
      })
    });
    const datos = await respuesta.json();
    if (!datos.ok) {
      mostrarMensaje(datos.mensaje);
      return;
    }

    // Arma los datos del ticket antes de limpiar la pantalla
    const compraParaTicket = {
      folioFormateado: datos.folio_texto,
      proveedor: proveedorLimpio,
      fecha: campoFecha.value || ahoraTexto(),
      total: datos.total,
      items: lineas.map((l) => ({
        cantidad: l.cantidad,
        nombre: l.nombre,
        costo_unitario: aNumero(l.costo),
        subtotal: importeLinea(l)
      }))
    };

    window.dispatchEvent(new CustomEvent('dolcetto:compra-completada', {
      detail: compraParaTicket
    }));

    // Compra guardada: se limpia la pantalla para la siguiente
    lineas = [];
    campoProveedor.value = '';
    campoCodigo.value = '';
    campoNombre.value = '';
    campoFecha.value = ahoraTexto();
    dibujarTabla();
    cargarFolio();
    mostrarMensaje(
      '✓ Compra ' + datos.folio_texto + ' registrada: ' + datos.unidades +
        (datos.unidades === 1 ? ' pieza' : ' piezas') + ', total ' + dinero(datos.total) +
        '. Las existencias ya se actualizaron',
      'ok'
    );
  } catch (e) {
    mostrarMensaje('No se pudo conectar con el servidor. La compra no se registró');
  } finally {
    guardando = false;
    botonConfirmar.disabled = lineas.length === 0;
  }
});

// Precarga el producto si se llega desde una alerta de inventario bajo
async function precargarProductoDesdeUrl() {
  const paramsUrl = new URLSearchParams(window.location.search);
  const codigoUrl = (paramsUrl.get('codigo') || '').trim();
  if (!codigoUrl) return;

  try {
    const respuesta = await fetch('/api/compras/producto?' + new URLSearchParams({ codigo: codigoUrl }));
    const datos = await respuesta.json();
    if (datos.ok && datos.producto) {
      agregarProducto(datos.producto);
    } else if (datos.mensaje) {
      mostrarMensaje(datos.mensaje);
    }
  } catch (e) {
    mostrarMensaje('No se pudo cargar el producto seleccionado desde inventario bajo');
  } finally {
    window.history.replaceState({}, '', window.location.pathname);
  }
}

dibujarTabla();
cargarFolio();
precargarProductoDesdeUrl();