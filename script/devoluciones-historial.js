document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('form_filtros');
  const chkFolio = document.getElementById('chk_folio');
  const inputFolio = document.getElementById('buscar_folio');
  const chkFecha = document.getElementById('chk_fecha');
  const inputFechaInicial = document.getElementById('fecha_inicial');
  const inputFechaFinal = document.getElementById('fecha_final');
  const chkMotivo = document.getElementById('chk_motivo');
  const selMotivo = document.getElementById('filtro_motivo');

  const tbody = document.getElementById('cuerpo_devoluciones');
  const paginacion = document.getElementById('paginacion');
  const textoPaginacion =
    document.querySelector('.pie_tabla > span');
  const datoDevoluciones =
    document.getElementById('devs_registradas');
  const datoImporte =
    document.getElementById('importe_devuelto');
  if (!form || !tbody || !paginacion) {
    console.error(
      'No se encontraron los elementos necesarios del historial de devoluciones'
    );
    return;
  }

  const LIMITE_POR_PAGINA = 10;
  const MAX_DIGITOS_FOLIO = 9;
  let paginaActual = 1;

  function escaparHTML(valor) {
    return String(valor ?? '').replace(
      /[&<>"']/g,
      (caracter) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
      })[caracter]
    );
  }

  // Tarjeta visual de alerta para validación de filtros
  const alertaFiltro = document.createElement('div');
  alertaFiltro.id = 'alerta_filtro_devoluciones';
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
  form.insertAdjacentElement('afterend', alertaFiltro);

  function mostrarMensajeFiltro(mensaje) {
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
      <span>${escaparHTML(mensaje)}</span>
    `;
    alertaFiltro.style.display = 'flex';
  }

  function ocultarMensajeFiltro() {
    alertaFiltro.style.display = 'none';
    alertaFiltro.innerHTML = '';
  }

  // Limpia el folio dejando solo prefijo opcional "D-" o "V-" y hasta 9 dígitos
  function normalizarFolio(valor) {
    const original = String(valor || '');
    let resto = original;
    let prefijo = '';

    if (/^[dDvV]/.test(resto)) {
      prefijo = resto[0].toUpperCase();
      resto = resto.slice(1);
      if (resto.startsWith('-')) {
        prefijo += '-';
        resto = resto.slice(1);
      }
    }

    const huboCaracteresInvalidos = /[^0-9]/.test(resto);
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
    ocultarMensajeFiltro();

    if (!chkFolio?.checked && !chkFecha?.checked && !chkMotivo?.checked) {
      mostrarMensajeFiltro('Seleccione un tipo de filtro');
      chkFolio?.focus();
      return false;
    }

    if (chkFolio?.checked) {
      const valorFolio = inputFolio.value.trim();
      const soloDigitos = valorFolio.replace(/\D/g, '');

      if (valorFolio === '') {
        mostrarMensajeFiltro('Escriba un número de folio para realizar la búsqueda');
        inputFolio.focus();
        return false;
      }
      if (soloDigitos.length === 0 || soloDigitos.length > MAX_DIGITOS_FOLIO) {
        mostrarMensajeFiltro('Escriba un folio válido de hasta 9 dígitos, por ejemplo D-0012 o V-0042');
        inputFolio.focus();
        return false;
      }
    }

    if (chkFecha?.checked) {
      const tieneInicio = Boolean(inputFechaInicial.value);
      const tieneFinal = Boolean(inputFechaFinal.value);

      if (!tieneInicio && !tieneFinal) {
        mostrarMensajeFiltro('Ingrese fecha de inicio y fecha final');
        inputFechaInicial.focus();
        return false;
      }
      if (!tieneInicio) {
        mostrarMensajeFiltro('Ingrese fecha de inicio');
        inputFechaInicial.focus();
        return false;
      }
      if (!tieneFinal) {
        mostrarMensajeFiltro('Ingrese fecha final');
        inputFechaFinal.focus();
        return false;
      }
      if (inputFechaInicial.value > inputFechaFinal.value) {
        mostrarMensajeFiltro('La fecha de inicio no puede ser mayor que la fecha final');
        inputFechaInicial.focus();
        return false;
      }
    }

    return true;
  }

  // Filtra caracteres, aplica límite de 9 dígitos y marca checkbox automáticamente
  if (inputFolio) {
    inputFolio.maxLength = 12;
    inputFolio.addEventListener('input', () => {
      const resultado = normalizarFolio(inputFolio.value);
      inputFolio.value = resultado.texto;

      if (resultado.excedioDigitos) {
        mostrarMensajeFiltro('El folio no puede tener más de 9 dígitos');
      } else if (resultado.huboCaracteresInvalidos) {
        mostrarMensajeFiltro('El folio solo acepta el prefijo D- o V- y números');
      } else {
        ocultarMensajeFiltro();
      }

      if (inputFolio.value.trim() !== '') {
        chkFolio.checked = true;
      }
    });
  }

  [inputFechaInicial, inputFechaFinal].forEach((campoFecha) => {
    campoFecha?.addEventListener('change', () => {
      ocultarMensajeFiltro();
      if (inputFechaInicial.value || inputFechaFinal.value) {
        chkFecha.checked = true;
      }
    });
  });

  selMotivo?.addEventListener('change', () => {
    ocultarMensajeFiltro();
    chkMotivo.checked = true;
  });

  chkFolio?.addEventListener('change', () => {
    ocultarMensajeFiltro();
    if (chkFolio.checked) {
      inputFolio.focus();
    } else {
      inputFolio.value = '';
    }
  });

  chkFecha?.addEventListener('change', () => {
    ocultarMensajeFiltro();
    if (!chkFecha.checked) {
      inputFechaInicial.value = '';
      inputFechaFinal.value = '';
    } else {
      inputFechaInicial.focus();
    }
  });

  chkMotivo?.addEventListener('change', () => {
    ocultarMensajeFiltro();
    if (!chkMotivo.checked) {
      selMotivo.value = '';
    } else {
      selMotivo.focus();
    }
  });

  const formatoFechaHora = (valor) => {
    const fecha = String(valor || '');
    return fecha.replace('T', ' ').slice(0, 16);
  };
  const formatoDinero = (cantidad) =>
    Number(cantidad || 0).toLocaleString('es-MX', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });

  const crearCelda = (texto, clase = '') => {
    const td = document.createElement('td');
    if (clase) {
      td.className = clase;
    }
    td.textContent = texto ?? '';
    return td;
  };

  async function solicitarJSON(url) {
    const respuesta = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json'
      }
    });
    let datos;
    try {
      datos = await respuesta.json();
    } catch {
      throw new Error(
        'El servidor devolvió una respuesta que no es válida'
      );
    }
    if (!respuesta.ok || datos.ok === false) {
      throw new Error(
        datos.mensaje || 'No se pudo completar la consulta'
      );
    }
    return datos;
  }

  // filtros
  function obtenerFiltros() {
    const filtros = new URLSearchParams();
    // Filtro por folio
    if (chkFolio?.checked) {
      const folio = inputFolio?.value.trim();
      if (folio) {
        filtros.set('folio', folio);
      }
    }
    // Filtro por fecha
    if (chkFecha?.checked) {
      const fechaInicial = inputFechaInicial?.value;
      const fechaFinal = inputFechaFinal?.value;
      if (fechaInicial) {
        filtros.set('fechaInicial', fechaInicial);
      }
      if (fechaFinal) {
        filtros.set('fechaFinal', fechaFinal);
      }
    }
    // Filtro por motivo
    if (chkMotivo?.checked) {
      const motivo = selMotivo?.value;
      if (motivo) {
        filtros.set('motivo', motivo);
      }
    }

    filtros.set('pagina', String(paginaActual));
    filtros.set(
      'limite',
      String(LIMITE_POR_PAGINA)
    );
    return filtros;
  }

  function mostrarCargando() {
    tbody.replaceChildren();
    const fila = document.createElement('tr');
    const celda = crearCelda(
      'Cargando devoluciones...',
      'col_acciones'
    );
    celda.colSpan = 8;
    fila.appendChild(celda);
    tbody.appendChild(fila);
  }

  function mostrarError(mensaje) {
    tbody.replaceChildren();
    const fila = document.createElement('tr');
    const celda = crearCelda(
      mensaje,
      'col_acciones'
    );
    celda.colSpan = 8;
    fila.appendChild(celda);
    tbody.appendChild(fila);
  }

  function crearAccion(texto, accion, folio) {
    const enlace = document.createElement('a');
    enlace.className = 'enlace_accion';
    enlace.href = '#';
    enlace.textContent = texto;
    enlace.dataset.accion = accion;
    enlace.dataset.folio = String(folio);
    return enlace;
  }

  function pintarTabla(devoluciones) {
    tbody.replaceChildren();
    if (!devoluciones.length) {
      const fila = document.createElement('tr');
      const celda = crearCelda(
        'No se encontraron devoluciones con los filtros seleccionados'
      );
      celda.colSpan = 8;
      fila.appendChild(celda);
      tbody.appendChild(fila);
      return;
    }
    devoluciones.forEach((devolucion) => {
      const fila = document.createElement('tr');
      fila.appendChild(
        crearCelda(
          devolucion.folioFormateado,
          'col_folio'
        )
      );

      fila.appendChild(
        crearCelda(
          formatoFechaHora(devolucion.fecha_hora),
          'col_fecha'
        )
      );

      fila.appendChild(
        crearCelda(
          devolucion.ventaFolioFormateado,
          'col_folio'
        )
      );

      fila.appendChild(
        crearCelda(
          devolucion.usuario,
          'col_usuario'
        )
      );
      fila.appendChild(
        crearCelda(
          String(devolucion.unidades),
          'col_unidades al_derecha'
        )
      );

      fila.appendChild(
        crearCelda(
          `$${formatoDinero(devolucion.importe_ajustado)}`,
          'col_total al_derecha'
        )
      );
      fila.appendChild(
        crearCelda(
          devolucion.motivo,
          'col_motivo'
        )
      );
      const acciones = document.createElement('td');
      acciones.className = 'col_acciones';
      acciones.appendChild(
        crearAccion(
          'Ver detalle',
          'detalle',
          devolucion.folio
        )
      );
      acciones.appendChild(
        document.createTextNode(' · ')
      );
      acciones.appendChild(
        crearAccion(
          'Reimprimir',
          'reimprimir',
          devolucion.folio
        )
      );

      fila.appendChild(acciones);
      tbody.appendChild(fila);
    });
  }

  function pintarPaginacion(info) {
    const pagina = Number(info.pagina || 1);
    const totalPaginas = Number(
      info.totalPaginas || 1
    );

    paginacion.replaceChildren();

    const crearBoton = (
      texto,
      destino,
      etiqueta,
      deshabilitado = false
    ) => {
      const enlace = document.createElement('a');
      enlace.className = 'pag_boton';
      enlace.href = '#';
      enlace.textContent = texto;
      enlace.setAttribute(
        'aria-label',
        etiqueta
      );
      enlace.dataset.pagina = String(destino);
      if (deshabilitado) {
        enlace.setAttribute(
          'aria-disabled',
          'true'
        );
        enlace.tabIndex = -1;
        enlace.classList.add('deshabilitado');
      }
      return enlace;
    };

    // Btn anterior
    paginacion.appendChild(
      crearBoton(
        '‹',
        pagina - 1,
        'Página anterior',
        pagina <= 1
      )
    );

    let paginas = [];
    if (totalPaginas <= 7) {
      paginas = Array.from(
        { length: totalPaginas },
        (_, indice) => indice + 1
      );
    } else {
      const inicio = Math.max(
        1,
        Math.min(pagina - 2, totalPaginas - 4)
      );
      paginas = Array.from(
        { length: 5 },
        (_, indice) => inicio + indice
      );
    }
    paginas.forEach((numero) => {
      const elemento = document.createElement(
        numero === pagina ? 'span' : 'a'
      );

      elemento.className =
        numero === pagina
          ? 'pag_actual'
          : 'pag_boton';
      elemento.textContent = String(numero);
      if (numero === pagina) {
        elemento.setAttribute(
          'aria-current',
          'page'
        );
      } else {
        elemento.href = '#';
        elemento.dataset.pagina = String(numero);
      }
      paginacion.appendChild(elemento);
    });

    // Btn siguiente
    paginacion.appendChild(
      crearBoton(
        '›',
        pagina + 1,
        'Página siguiente',
        pagina >= totalPaginas
      )
    );
    if (textoPaginacion) {
      textoPaginacion.textContent =
        `Mostrando ${info.desde || 0}–${info.hasta || 0} de ${info.totalRegistros || 0}`;
    }
  }

  async function cargarHistorial() {
    mostrarCargando();
    const filtros = obtenerFiltros();
    try {
      const datos = await solicitarJSON(
        `/api/devoluciones/historial?${filtros.toString()}`
      );
      pintarTabla(datos.devoluciones || []);
      // Actualizar número de devoluciones
      if (datoDevoluciones) {
        datoDevoluciones.textContent = String(
          datos.resumen?.devolucionesRegistradas || 0
        );
      }
      // Actualizar importe total
      if (datoImporte) {
        datoImporte.textContent = formatoDinero(
          datos.resumen?.importeDevuelto || 0
        );
      }
      pintarPaginacion(
        datos.paginacion || {}
      );
      paginaActual = Number(
        datos.paginacion?.pagina || 1
      );
    } catch (error) {
      mostrarError(error.message);
      if (datoDevoluciones) {
        datoDevoluciones.textContent = '0';
      }
      if (datoImporte) {
        datoImporte.textContent = '0.00';
      }
      pintarPaginacion({
        pagina: 1,
        totalPaginas: 1,
        totalRegistros: 0,
        desde: 0,
        hasta: 0
      });
    }
  }

  async function obtenerDetalle(folio) {
    const datos = await solicitarJSON(
      `/api/devoluciones/historial/${encodeURIComponent(folio)}`
    );
    return datos.devolucion;
  }

  function mostrarDetalleModal(devolucion) {
    // Agregar los estilos solamente una vez
    if (!document.getElementById('estilos-modal-devolucion')) {
      const estilo = document.createElement('style');
      estilo.id = 'estilos-modal-devolucion';
      estilo.textContent = `
        .modal-devolucion {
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

        .modal-devolucion::backdrop {
          background: rgba(30, 20, 35, 0.62);
          backdrop-filter: blur(3px);
        }

        .modal-dev-tarjeta {
          background: #fff;
          border-radius: 20px;
          overflow: hidden;
          max-height: 88vh;
          display: flex;
          flex-direction: column;
          font-family: Inter, Arial, sans-serif;
          color: #333;
          box-shadow: 0 18px 55px rgba(0,0,0,.20);
        }

        .modal-dev-encabezado {
          background: linear-gradient(135deg, #f1aa99, #F2D1C9);
          color: black;
          padding: 25px 28px;
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 15px;
        }

        .modal-dev-etiqueta {
          font-size: 11px;
          letter-spacing: 1.3px;
          font-weight: 700;
          opacity: .8;
        }

        .modal-dev-encabezado h2 {
          font-size: 23px;
          margin: 8px 0;
        }

        .modal-dev-encabezado p {
          margin: 0;
          font-size: 13px;
          opacity: .85;
        }

        .modal-dev-cerrar {
          border: none;
          border-radius: 50%;
          width: 36px;
          height: 36px;
          flex-shrink: 0;
          background: rgba(226, 111, 111, 0.18);
          color: white;
          font-size: 24px;
          cursor: pointer;
        }

        .modal-dev-cerrar:hover {
          background: rgba(255,255,255,.32);
        }

        .modal-dev-contenido {
          padding: 25px 28px;
          overflow-y: auto;
        }

        .modal-dev-subtitulo {
          font-size: 15px;
          margin: 0 0 15px;
          color: #B01F33;
        }

        .modal-dev-datos {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 15px;
          margin-bottom: 22px;
        }

        .modal-dev-dato {
          background: #fbf7f7;
          border: 1px solid #eee5f0;
          padding: 13px;
          border-radius: 11px;
          min-width: 0;
        }

        .modal-dev-dato span {
          display: block;
          font-size: 11px;
          color: #c09696;
          margin-bottom: 6px;
        }

        .modal-dev-dato strong {
          font-size: 14px;
          overflow-wrap: anywhere;
        }

        .modal-dev-motivo {
          background: #fff8ee;
          border: 1px solid #f3e3c7;
          border-radius: 11px;
          padding: 15px;
          margin-bottom: 23px;
        }

        .modal-dev-motivo span {
          display: block;
          color: #927348;
          font-size: 11px;
          margin-bottom: 6px;
        }

        .modal-dev-motivo strong {
          font-size: 14px;
        }

        .modal-dev-tabla-contenedor {
          overflow-x: auto;
          border: 1px solid #eee8ef;
          border-radius: 11px;
        }

        .modal-dev-tabla {
          width: 100%;
          min-width: 530px;
          border-collapse: collapse;
          font-size: 12px;
        }

        .modal-dev-tabla th {
          background: #fbf7f7;
          color: black;
          padding: 13px 12px;
          text-align: left;
        }

        .modal-dev-tabla td {
          padding: 13px 12px;
          border-top: 1px solid #eee8ef;
        }

        .modal-dev-tabla .numerico {
          text-align: right;
          white-space: nowrap;
        }

        .modal-dev-total {
          margin-top: 22px;
          padding: 18px;
          border-radius: 12px;
          background: #f7cece;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
        }

        .modal-dev-total span {
          color: #784747;
          font-weight: 600;
          font-size: 14px;
        }

        .modal-dev-total strong {
          font-size: 23px;
          color: #784747;
        }

        .modal-dev-pie {
          display: flex;
          justify-content: flex-end;
          margin-top: 20px;
        }

        .modal-dev-boton {
          background: #861427;
          color: white;
          border: 2px solid #861427;
          border-radius: 9px;
          padding: 11px 25px;
          font-weight: 600;
          cursor: pointer;
        }

        .modal-dev-boton:hover {
          background: white;
          color: #861427;
        }

        @media (max-width: 550px) {
          .modal-dev-encabezado,
          .modal-dev-contenido {
            padding: 20px;
          }

          .modal-dev-datos {
            grid-template-columns: 1fr;
          }

          .modal-dev-total strong {
            font-size: 19px;
          }
        }
      `;
      document.head.appendChild(estilo);
    }

    // Construir las filas de productos
    const productos = (devolucion.items || []).map(item => `
      <tr>
        <td>
          ${escaparHTML(item.codigo_consulta || '—')}
        </td>
        <td>
          ${escaparHTML(item.nombre)}
        </td>
        <td class="numerico">
          ${Number(item.cantidad)}
        </td>
        <td class="numerico">
          $${formatoDinero(item.precio_unitario)}
        </td>
        <td class="numerico">
          $${formatoDinero(item.importe)}
        </td>
      </tr>
    `).join('');

    const modal = document.createElement('dialog');
    modal.className = 'modal-devolucion';
    modal.setAttribute(
      'aria-labelledby',
      'titulo-modal-devolucion'
    );

    modal.innerHTML = `
      <div class="modal-dev-tarjeta">
        <header class="modal-dev-encabezado">
          <div>
            <h2 id="titulo-modal-devolucion">
              Detalle de devolución
            </h2>
            <h2>
              ${escaparHTML(devolucion.folioFormateado)}
            </h2>
          </div>
          <button type="button" class="modal-dev-cerrar" data-cerrar aria-label="Cerrar ventana">
            &times;
          </button>
        </header>
        <div class="modal-dev-contenido">
          <h3 class="modal-dev-subtitulo">
            Información general
          </h3>
          <div class="modal-dev-datos">
            <div class="modal-dev-dato">
              <span>Folio de venta</span>
              <strong>
                ${escaparHTML(devolucion.ventaFolioFormateado)}
              </strong>
            </div>
            <div class="modal-dev-dato">
              <span>Fecha y hora</span>
              <strong>
                ${escaparHTML(formatoFechaHora(devolucion.fecha_hora))}
              </strong>
            </div>
            <div class="modal-dev-dato">
              <span>Usuario</span>
              <strong>
                ${escaparHTML(devolucion.usuario)}
              </strong>
            </div>
            <div class="modal-dev-dato">
              <span>Unidades devueltas</span>
              <strong>
                ${Number(devolucion.unidades || 0)}
              </strong>
            </div>
          </div>
          <div class="modal-dev-motivo">
            <span>Motivo de devolución</span>
            <strong>
              ${escaparHTML(devolucion.motivo)}
            </strong>
          </div>
          <h3 class="modal-dev-subtitulo">
            Productos devueltos
          </h3>
          <div class="modal-dev-tabla-contenedor">
            <table class="modal-dev-tabla">
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Producto</th>
                  <th class="numerico">Cantidad</th>
                  <th class="numerico">Precio</th>
                  <th class="numerico">Importe</th>
                </tr>
              </thead>
              <tbody>
                ${productos || `
                  <tr>
                    <td colspan="5">
                      No hay productos registrados
                    </td>
                  </tr>
                `}
              </tbody>
            </table>
          </div>
          <div class="modal-dev-total">
            <span>Importe devuelto</span>
            <strong>
              $${formatoDinero(devolucion.total_devuelto)}
            </strong>
          </div>
          <div class="modal-dev-pie">
            <button type="button" class="modal-dev-boton" data-cerrar>
              Cerrar
            </button>
          </div>
        </div>
      </div>
    `;

    // Agregar modal al documento
    document.body.appendChild(modal);
    // Función para cerrar la ventana
    const cerrarModal = () => {
      if (modal.open) {
        modal.close();
      }
    };
    modal.querySelectorAll('[data-cerrar]').forEach(boton => {
      boton.addEventListener('click', cerrarModal);
    });
    // Cerrar al pulsar fuera de la tarjeta
    modal.addEventListener('click', evento => {
      if (evento.target === modal) {
        cerrarModal();
      }
    });
    // Eliminar el modal al cerrarse
    modal.addEventListener('close', () => {
      modal.remove();
    }, { once: true });
    modal.showModal();
  }

  form.addEventListener('submit', (evento) => {
    evento.preventDefault();
    if (!validarFiltrosSeleccionados()) return;
    paginaActual = 1;
    cargarHistorial();
  });

  // LIMPIAR FILTROS
  form.addEventListener('reset', () => {
    ocultarMensajeFiltro();
    if (window.location.search) {
      window.history.replaceState({}, '', window.location.pathname);
    }
    window.setTimeout(() => {
      paginaActual = 1;
      cargarHistorial();
    }, 0);
  });

  paginacion.addEventListener('click', (evento) => {
    const enlace = evento.target.closest(
      'a[data-pagina]'
    );
    if (
      !enlace ||
      enlace.getAttribute('aria-disabled') === 'true'
    ) {
      return;
    }
    evento.preventDefault();
    paginaActual =
      Number(enlace.dataset.pagina) || 1;
    cargarHistorial();
  });

  tbody.addEventListener('click', async (evento) => {
    const enlace = evento.target.closest(
      'a[data-accion]'
    );
    if (!enlace) return;
    evento.preventDefault();
    const folio = enlace.dataset.folio;
    const accion = enlace.dataset.accion;
    try {
      // VER DETALLE
      if (accion === 'detalle') {
        const devolucion = await obtenerDetalle(folio);
        mostrarDetalleModal(devolucion);
      }
      // REIMPRIMIR
      else if (accion === 'reimprimir') {
        const devolucion = await obtenerDetalle(folio);
        window.TicketDolcetto?.imprimirDevolucion(devolucion, { esReimpresion: true });
      }
    } catch (error) {
      mostrarMensajeFiltro(error.message);
    }
  });

  // Si viene ?folio= desde inicio_admin.html, activa el filtro y escribe el folio en automático
  const paramsUrl = new URLSearchParams(window.location.search);
  const folioUrl = (paramsUrl.get('folio') || '').trim();
  if (folioUrl && chkFolio && inputFolio) {
    chkFolio.checked = true;
    inputFolio.value = normalizarFolio(folioUrl).texto;
  }

  cargarHistorial();
});