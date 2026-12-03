const formulario = document.querySelector('form');
const botonGuardar = formulario.querySelector('button[type="submit"]');
const inputImagen = document.getElementById('imagen_producto');
const vistaPrevia = document.getElementById('vista_previa');
const msjCodigo = document.getElementById('msj_codigo');
const tituloFormulario = document.getElementById('titulo_formulario');
const campoId = document.getElementById('id_producto');
const campoCodigo = document.getElementById('codigo_producto');
const campoNombre = document.getElementById('nombre_producto');
const campoPrecio = document.getElementById('precio_producto');
const campoEstado = document.getElementById('sel_estado');
const campoDesc = document.getElementById('desc_producto');

const MAX_CODIGO = 20;
const MAX_NOMBRE = 60;
const MAX_PRECIO = 10000;
const MAX_DESC = 200;
const REGEX_TEXTO_INVALIDO = /[^a-zA-Z0-9áéíóúÁÉÍÓÚüÜñÑ\s().&'-]/g;
const REGEX_DESC_INVALIDO = /[^a-zA-Z0-9áéíóúÁÉÍÓÚüÜñÑ\s.,;:()\-_/%&!¡?¿"']/g;
const TIPOS_IMAGEN_PERMITIDOS = ['image/jpeg', 'image/png'];
const EXTENSIONES_IMAGEN_PERMITIDAS = /\.(jpe?g|png)$/i;

let imagenOriginalUrl = null;
let imagenOriginalAlt = '';

// Evita que el cursor se ponga en el campo ID interno
if (campoId) {
  campoId.readOnly = true;
  campoId.disabled = true;
  campoId.tabIndex = -1;
  campoId.style.opacity = '1';
  campoId.style.cursor = 'not-allowed';
  campoId.style.caretColor = 'transparent';
  campoId.addEventListener('focus', () => campoId.blur());
}

let msjNombre = document.getElementById('msj_nombre');
if (!msjNombre) {
  msjNombre = document.createElement('p');
  msjNombre.className = 'msj_error oculto';
  msjNombre.id = 'msj_nombre';
  campoNombre.after(msjNombre);
}

let msjPrecio = document.getElementById('msj_precio');
if (!msjPrecio) {
  msjPrecio = document.createElement('p');
  msjPrecio.className = 'msj_error oculto';
  msjPrecio.id = 'msj_precio';
  campoPrecio.after(msjPrecio);
}

let msjDesc = document.getElementById('msj_desc');
if (!msjDesc && campoDesc) {
  msjDesc = document.createElement('p');
  msjDesc.className = 'msj_error oculto';
  msjDesc.id = 'msj_desc';
  campoDesc.after(msjDesc);
}

let msjImagen = document.getElementById('msj_imagen');
if (!msjImagen && inputImagen) {
  msjImagen = document.createElement('p');
  msjImagen.className = 'msj_error oculto';
  msjImagen.id = 'msj_imagen';
  const contenedorArchivo = inputImagen.parentElement;
  const notaImagen = contenedorArchivo?.nextElementSibling?.classList?.contains('nota')
    ? contenedorArchivo.nextElementSibling
    : contenedorArchivo;
  if (notaImagen) {
    notaImagen.after(msjImagen);
  } else {
    inputImagen.after(msjImagen);
  }
}

const params = new URLSearchParams(window.location.search);
const idEdicion = params.get('id');
const esEdicion = Boolean(idEdicion);

// Mensaje general de error y reutiliza la clase msj_error del css
const mensajeGeneral = document.createElement('p');
mensajeGeneral.className = 'msj_error';
mensajeGeneral.setAttribute('role', 'alert');

function limpiarMensajes() {
  mensajeGeneral.remove();
  msjCodigo.textContent = '';
  msjCodigo.classList.add('oculto');
  msjNombre.textContent = '';
  msjNombre.classList.add('oculto');
  msjPrecio.textContent = '';
  msjPrecio.classList.add('oculto');
  if (msjDesc) {
    msjDesc.textContent = '';
    msjDesc.classList.add('oculto');
  }
  if (msjImagen) {
    msjImagen.textContent = '';
    msjImagen.classList.add('oculto');
  }
}

function mostrarError(resultado) {
  if (resultado.campo === 'codigo') {
    msjCodigo.textContent = resultado.mensaje;
    msjCodigo.classList.remove('oculto');
    return;
  }
  if (resultado.campo === 'nombre') {
    msjNombre.textContent = resultado.mensaje;
    msjNombre.classList.remove('oculto');
    return;
  }
  if (resultado.campo === 'precio') {
    msjPrecio.textContent = resultado.mensaje;
    msjPrecio.classList.remove('oculto');
    return;
  }
  if (resultado.campo === 'descripcion' && msjDesc) {
    msjDesc.textContent = resultado.mensaje;
    msjDesc.classList.remove('oculto');
    return;
  }
  if (resultado.campo === 'imagen' && msjImagen) {
    msjImagen.textContent = resultado.mensaje;
    msjImagen.classList.remove('oculto');
    return;
  }
  mensajeGeneral.textContent = resultado.mensaje;
  formulario.insertBefore(mensajeGeneral, formulario.querySelector('.acciones_form'));
}

// Validación del código de barras: letras y números hasta 20 caracteres
campoCodigo.addEventListener('keydown', (evento) => {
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

  if (evento.ctrlKey || evento.metaKey || evento.altKey) return;
  if (teclasPermitidas.includes(evento.key)) return;

  if (!/^[\p{L}\p{N}]$/u.test(evento.key)) {
    evento.preventDefault();
    msjCodigo.textContent = 'El código de barras solo acepta letras y números';
    msjCodigo.classList.remove('oculto');
    return;
  }

  const haySeleccion = campoCodigo.selectionStart !== campoCodigo.selectionEnd;
  if (!haySeleccion && campoCodigo.value.length >= MAX_CODIGO) {
    evento.preventDefault();
    msjCodigo.textContent = 'El código de barras no puede tener más de 20 caracteres';
    msjCodigo.classList.remove('oculto');
  }
});

campoCodigo.addEventListener('input', () => {
  const sinSimbolos = campoCodigo.value.replace(/[^\p{L}\p{N}]+/gu, '');
  if (sinSimbolos !== campoCodigo.value) {
    campoCodigo.value = sinSimbolos;
    msjCodigo.textContent = 'El código de barras solo acepta letras y números';
    msjCodigo.classList.remove('oculto');
    return;
  }

  if (campoCodigo.value.length > MAX_CODIGO) {
    campoCodigo.value = campoCodigo.value.slice(0, MAX_CODIGO);
    msjCodigo.textContent = 'El código de barras no puede tener más de 20 caracteres';
    msjCodigo.classList.remove('oculto');
  } else {
    msjCodigo.classList.add('oculto');
  }
});

// Validación del nombre del producto: sin símbolos especiales y máximo 60 caracteres
campoNombre.addEventListener('input', () => {
  const sinSimbolos = campoNombre.value.replace(REGEX_TEXTO_INVALIDO, '');
  if (sinSimbolos !== campoNombre.value) {
    campoNombre.value = sinSimbolos.slice(0, MAX_NOMBRE);
    msjNombre.textContent = 'El nombre del producto no admite símbolos especiales';
    msjNombre.classList.remove('oculto');
    return;
  }

  if (campoNombre.value.length > MAX_NOMBRE) {
    campoNombre.value = campoNombre.value.slice(0, MAX_NOMBRE);
    msjNombre.textContent = 'El nombre del producto no puede tener más de 60 caracteres';
    msjNombre.classList.remove('oculto');
  } else {
    msjNombre.classList.add('oculto');
  }
});

// Validación del precio: solo números, hasta 2 decimales y máximo $10,000.00
campoPrecio.type = 'text';
campoPrecio.inputMode = 'decimal';

campoPrecio.addEventListener('keydown', (evento) => {
  const teclasPermitidas = [
    'Backspace',
    'Delete',
    'Tab',
    'Escape',
    'Enter',
    'ArrowLeft',
    'ArrowRight',
    'Home',
    'End'
  ];

  if (evento.ctrlKey || evento.metaKey || evento.altKey) return;
  if (teclasPermitidas.includes(evento.key)) return;

  if (evento.key === '.') {
    if (campoPrecio.value.includes('.')) {
      evento.preventDefault();
    }
    return;
  }

  if (!/^\d$/.test(evento.key)) {
    evento.preventDefault();
    msjPrecio.textContent = 'El precio solo acepta números y punto decimal';
    msjPrecio.classList.remove('oculto');
    return;
  }

  const haySeleccion = campoPrecio.selectionStart !== campoPrecio.selectionEnd;
  const valorActual = Number(campoPrecio.value);
  if (!haySeleccion && campoPrecio.value !== '' && Number.isFinite(valorActual) && valorActual >= MAX_PRECIO) {
    evento.preventDefault();
    msjPrecio.textContent = 'El precio máximo permitido es $10,000.00';
    msjPrecio.classList.remove('oculto');
  }
});

campoPrecio.addEventListener('input', () => {
  let limpio = campoPrecio.value.replace(/[^0-9.]/g, '');
  let sinPuntosExtra = limpio;

  const indicePunto = limpio.indexOf('.');
  if (indicePunto !== -1) {
    const enteros = limpio.slice(0, indicePunto);
    const decimalesCompletos = limpio.slice(indicePunto + 1).replace(/\./g, '');
    sinPuntosExtra = (enteros === '' ? '0' : enteros) + '.' + decimalesCompletos;
    limpio = (enteros === '' ? '0' : enteros) + '.' + decimalesCompletos.slice(0, 2);
  }

  if (limpio.length > 1 && limpio.startsWith('0') && limpio[1] !== '.') {
    limpio = limpio.replace(/^0+/, '') || '0';
  }

  const numeroBruto = Number(sinPuntosExtra);
  const numero = Number(limpio);
  if (
    (sinPuntosExtra !== '' && Number.isFinite(numeroBruto) && numeroBruto > MAX_PRECIO) ||
    (limpio !== '' && Number.isFinite(numero) && numero > MAX_PRECIO)
  ) {
    limpio = MAX_PRECIO.toFixed(2);
    msjPrecio.textContent = 'El precio máximo permitido es $10,000.00';
    msjPrecio.classList.remove('oculto');
  } else {
    msjPrecio.classList.add('oculto');
  }

  campoPrecio.value = limpio;
});

// Validación de descripción: máximo 200 caracteres y sin símbolos raros
if (campoDesc) {
  campoDesc.addEventListener('keydown', (evento) => {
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

    if (evento.ctrlKey || evento.metaKey || evento.altKey) return;
    if (teclasPermitidas.includes(evento.key)) return;

    const haySeleccion = campoDesc.selectionStart !== campoDesc.selectionEnd;
    if (!haySeleccion && campoDesc.value.length >= MAX_DESC) {
      evento.preventDefault();
      msjDesc.textContent = 'La descripción no puede tener más de 200 caracteres';
      msjDesc.classList.remove('oculto');
    }
  });

  campoDesc.addEventListener('input', () => {
    const sinSimbolos = campoDesc.value.replace(REGEX_DESC_INVALIDO, '');
    if (sinSimbolos !== campoDesc.value) {
      campoDesc.value = sinSimbolos.slice(0, MAX_DESC);
      msjDesc.textContent = 'La descripción no admite símbolos especiales';
      msjDesc.classList.remove('oculto');
      return;
    }

    if (campoDesc.value.length > MAX_DESC) {
      campoDesc.value = campoDesc.value.slice(0, MAX_DESC);
      msjDesc.textContent = 'La descripción no puede tener más de 200 caracteres';
      msjDesc.classList.remove('oculto');
    } else {
      msjDesc.classList.add('oculto');
    }
  });
}

function esImagenValida(archivo) {
  if (!archivo) return true;
  return (
    TIPOS_IMAGEN_PERMITIDOS.includes(archivo.type) &&
    EXTENSIONES_IMAGEN_PERMITIDAS.test(archivo.name)
  );
}

function mostrarImagenUrl(url, altTexto) {
  vistaPrevia.innerHTML = '';
  const img = document.createElement('img');
  img.alt = altTexto || 'Vista previa del producto';
  img.style.cssText = 'width:100%;height:100%;object-fit:contain';
  img.src = url;
  vistaPrevia.appendChild(img);
}

function restaurarVistaPreviaOriginal() {
  if (esEdicion && imagenOriginalUrl) {
    mostrarImagenUrl(imagenOriginalUrl, imagenOriginalAlt);
  } else {
    vistaPrevia.innerHTML = '';
  }
}

// Restringe el selector y valida que solo se suban archivos JPG o PNG
if (inputImagen) {
  inputImagen.accept = 'image/png, image/jpeg';

  inputImagen.addEventListener('change', () => {
    const archivo = inputImagen.files[0];
    if (!archivo) {
      if (msjImagen) msjImagen.classList.add('oculto');
      restaurarVistaPreviaOriginal();
      return;
    }

    if (!esImagenValida(archivo)) {
      inputImagen.value = '';
      restaurarVistaPreviaOriginal();
      if (msjImagen) {
        msjImagen.textContent = 'Solo se permiten imágenes en formato JPG o PNG';
        msjImagen.classList.remove('oculto');
      }
      return;
    }

    if (msjImagen) msjImagen.classList.add('oculto');
    vistaPrevia.innerHTML = '';
    const img = document.createElement('img');
    img.alt = 'Vista previa del producto';
    img.style.cssText = 'width:100%;height:100%;object-fit:contain';
    img.onload = () => URL.revokeObjectURL(img.src);
    img.src = URL.createObjectURL(archivo);
    vistaPrevia.appendChild(img);
  });
}

async function cargarDatosEdicion() {
  if (!esEdicion) return;
  if (tituloFormulario) tituloFormulario.textContent = 'Editar producto';
  if (campoId) campoId.value = idEdicion;
  if (botonGuardar) botonGuardar.disabled = true;

  let cargaExitosa = false;
  try {
    const respuesta = await fetch(`/api/productos/${encodeURIComponent(idEdicion)}`);
    const resultado = await respuesta.json();
    if (!respuesta.ok || !resultado.ok || !resultado.producto) {
      mostrarError({ mensaje: resultado.mensaje || 'No se pudo cargar el producto' });
      return;
    }

    const p = resultado.producto;
    campoCodigo.value = p.codigo;
    campoNombre.value = p.nombre;
    campoPrecio.value = p.precio;
    campoDesc.value = p.descripcion || '';
    if (campoEstado) {
      campoEstado.value = p.estado === 'inactivo' ? 'Inactivo' : 'Activo';
    }

    if (p.tiene_imagen) {
      imagenOriginalUrl = `/api/productos/${p.id}/imagen?t=${Date.now()}`;
      imagenOriginalAlt = p.nombre;
      mostrarImagenUrl(imagenOriginalUrl, imagenOriginalAlt);
    }
    cargaExitosa = true;
  } catch (e) {
    mostrarError({ mensaje: 'No se pudo conectar con el servidor para cargar el producto' });
  } finally {
    if (botonGuardar && cargaExitosa) botonGuardar.disabled = false;
  }
}

// Guardar producto
formulario.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  limpiarMensajes();

  const codigoLimpio = campoCodigo.value.trim();
  if (codigoLimpio.length > MAX_CODIGO) {
    mostrarError({ campo: 'codigo', mensaje: 'El código de barras no puede tener más de 20 caracteres' });
    campoCodigo.focus();
    return;
  }

  const nombreLimpio = campoNombre.value.trim();
  if (!nombreLimpio) {
    mostrarError({ campo: 'nombre', mensaje: 'Ingresa el nombre del producto' });
    campoNombre.focus();
    return;
  }
  if (nombreLimpio.length > MAX_NOMBRE) {
    mostrarError({ campo: 'nombre', mensaje: 'El nombre del producto no puede tener más de 60 caracteres' });
    campoNombre.focus();
    return;
  }
  if (!/[a-zA-ZáéíóúÁÉÍÓÚüÜñÑ]/.test(nombreLimpio)) {
    mostrarError({ campo: 'nombre', mensaje: 'El nombre del producto debe incluir al menos una letra' });
    campoNombre.focus();
    return;
  }

  const precioNum = Number(campoPrecio.value);
  if (!campoPrecio.value.trim() || !Number.isFinite(precioNum) || precioNum < 0.01 || precioNum > MAX_PRECIO) {
    mostrarError({ campo: 'precio', mensaje: 'Ingresa un precio válido entre $0.01 y $10,000.00' });
    campoPrecio.focus();
    return;
  }

  const descLimpia = campoDesc ? campoDesc.value.trim() : '';
  if (descLimpia.length > MAX_DESC) {
    mostrarError({ campo: 'descripcion', mensaje: 'La descripción no puede tener más de 200 caracteres' });
    campoDesc.focus();
    return;
  }

  const archivoImagen = inputImagen?.files[0];
  if (archivoImagen && !esImagenValida(archivoImagen)) {
    inputImagen.value = '';
    restaurarVistaPreviaOriginal();
    mostrarError({ campo: 'imagen', mensaje: 'Solo se permiten imágenes en formato JPG o PNG' });
    return;
  }

  const datos = new FormData();
  datos.append('codigo', codigoLimpio);
  datos.append('nombre', nombreLimpio);
  datos.append('precio', campoPrecio.value);
  datos.append('estado', campoEstado.value);
  datos.append('descripcion', descLimpia);
  if (archivoImagen) datos.append('imagen', archivoImagen);
  const url = esEdicion ? `/api/productos/${encodeURIComponent(idEdicion)}` : '/api/productos';
  const metodo = esEdicion ? 'PUT' : 'POST';

  botonGuardar.disabled = true; // evita guardar dos veces por doble clic
  try {
    // OJO: no se escribe Content-Type; el navegador lo pone solo con FormData
    const respuesta = await fetch(url, { method: metodo, body: datos });
    const resultado = await respuesta.json();
    if (!resultado.ok) {
      mostrarError(resultado);
      return;
    }
    window.location.href = 'productos.html';
  } catch (e) {
    mostrarError({ mensaje: 'No se pudo conectar con el servidor' });
  } finally {
    botonGuardar.disabled = false;
  }
});

cargarDatosEdicion();