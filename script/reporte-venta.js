document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('form_filtros');
  const inpInicial = document.getElementById('fecha_inicial');
  const inpFinal = document.getElementById('fecha_final');
  const selCajero = document.getElementById('sel_cajero');
  const btnLimpiar = document.getElementById('btn_limpiar');

  const tbody = document.getElementById('cuerpo_reporte');
  const elTotalFacturado = document.getElementById('total_facturado');
  const elNumTickets = document.getElementById('num_tickets');
  const elTicketProm = document.getElementById('ticket_prom');
  const elRango = document.getElementById('rango_mostrado');
  const navPaginacion = document.getElementById('paginacion');

  const btnCsv = document.getElementById('btn_csv');
  const btnImprimir = document.getElementById('btn_imprimir');

  const subtituloPagina = document.querySelector('.intro .subtitulo');
  const cabeceraImpresion = document.querySelector('.cabecera_impresion');
  const pieImpresion = document.querySelector('.pie_impresion');

  function escaparHTML(valor) {
    return String(valor ?? '').replace(/[&<>"']/g, (caracter) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[caracter]));
  }

  function formatearEtiquetaCajero(c) {
    const nombre = String(c.nombre || c.nombre_completo || '').trim();
    const usuario = String(c.usuario || '').trim();
    const estado = String(c.estado || '').trim().toLowerCase();
    const estaInactivo = estado === 'inactivo' || c.activo === 0 || c.activo === false;

    const base = nombre && nombre !== usuario ? `${nombre} (${usuario})` : (usuario || nombre);
    return estaInactivo ? `${base} · Inactivo` : base;
  }

  // Tarjeta visual de alerta para errores de filtros, consulta, CSV o impresión
  const alertaFiltro = document.createElement('div');
  alertaFiltro.id = 'alerta_reporte_ventas';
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
  if (form) {
    form.insertAdjacentElement('afterend', alertaFiltro);
  }

  function mostrarErrorReporte(texto) {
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

  function ocultarErrorReporte() {
    alertaFiltro.style.display = 'none';
    alertaFiltro.innerHTML = '';
  }

  function validarFechasReporte({ permitirVacio = false } = {}) {
    ocultarErrorReporte();
    const tieneInicio = Boolean(inpInicial?.value);
    const tieneFinal = Boolean(inpFinal?.value);

    if (!tieneInicio && !tieneFinal) {
      if (permitirVacio) return true;
      mostrarErrorReporte('Ingrese fecha de inicio y fecha final.');
      inpInicial?.focus();
      return false;
    }
    if (!tieneInicio) {
      mostrarErrorReporte('Ingrese fecha de inicio.');
      inpInicial?.focus();
      return false;
    }
    if (!tieneFinal) {
      mostrarErrorReporte('Ingrese fecha final.');
      inpFinal?.focus();
      return false;
    }
    if (inpInicial.value > inpFinal.value) {
      mostrarErrorReporte('La fecha de inicio no puede ser mayor que la fecha final.');
      inpInicial?.focus();
      return false;
    }
    return true;
  }

  [inpInicial, inpFinal, selCajero].forEach((campo) => {
    campo?.addEventListener('change', ocultarErrorReporte);
  });

  let paginaActual = 1;

  const fmtMoneda = (n) =>
    Number(n || 0).toLocaleString('es-MX', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });

  function obtenerUsuarioActual() {
    try {
      const u =
        JSON.parse(sessionStorage.getItem('usuario')) ||
        JSON.parse(localStorage.getItem('dolcetto_usuario'));
      return u && (u.usuario || u.nombre_completo) ? u.usuario || u.nombre_completo : 'admin';
    } catch {
      return 'admin';
    }
  }

  function construirParams(extra = {}) {
    const params = new URLSearchParams();
    if (inpInicial?.value) params.set('fecha_inicial', inpInicial.value);
    if (inpFinal?.value) params.set('fecha_final', inpFinal.value);
    if (selCajero?.value) params.set('cajero', selCajero.value);

    Object.entries(extra).forEach(([clave, valor]) => {
      if (valor !== undefined && valor !== null && valor !== '') {
        params.set(clave, String(valor));
      }
    });
    return params.toString();
  }

  function actualizarEncabezadosImpresion(data) {
    const ini = data.filtros?.fecha_inicial || '';
    const fin = data.filtros?.fecha_final || '';
    const cajeroTxt = data.filtros?.cajero_nombre || 'todos';

    let rangoFechas = 'todas las fechas';
    if (ini && fin) {
      rangoFechas = ini === fin ? ini : `${ini} a ${fin}`;
    } else if (ini) {
      rangoFechas = `desde ${ini}`;
    } else if (fin) {
      rangoFechas = `hasta ${fin}`;
    }

    if (subtituloPagina) {
      subtituloPagina.textContent = `Ventas por rango · ${rangoFechas}`;
    }

    if (cabeceraImpresion) {
      const nombreNegocio = cabeceraImpresion.querySelector('.nombre_negocio');
      if (nombreNegocio && data.negocio?.nombre_comercial) {
        nombreNegocio.textContent = data.negocio.nombre_comercial;
      }
      const parrafos = cabeceraImpresion.querySelectorAll('p');
      if (parrafos[1]) {
        parrafos[1].textContent = `Filtros: ${rangoFechas} · Cajero: ${cajeroTxt}`;
      }
      if (parrafos[2]) {
        parrafos[2].textContent = `Generado: ${data.generado || ''}`;
      }
    }

    if (pieImpresion) {
      const pResp = pieImpresion.querySelector('p');
      if (pResp) {
        pResp.textContent = `Responsable: ${obtenerUsuarioActual()}`;
      }
    }
  }

  function renderizarTabla(ventas) {
    if (!tbody) return;

    if (!ventas || ventas.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="6" style="text-align: center; padding: 1.25rem;">
            No se encontraron ventas en el rango seleccionado
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = ventas
      .map(
        (v) => `
        <tr>
          <td class="col_folio">${v.folioFormateado}</td>
          <td class="col_fecha">${v.fecha_hora}</td>
          <td class="col_cajero">${v.cajero}</td>
          <td class="col_total al_derecha">$${fmtMoneda(v.subtotal)}</td>
          <td class="col_total al_derecha">$${fmtMoneda(v.iva)}</td>
          <td class="col_total al_derecha imp_rojo">$${fmtMoneda(v.total)}</td>
        </tr>
      `
      )
      .join('');
  }

  function renderizarPaginacion(data) {
    if (!navPaginacion) return;
    const { pagina, totalPaginas, total, porPagina } = data;

    const inicio = total === 0 ? 0 : (pagina - 1) * porPagina + 1;
    const fin = Math.min(total, pagina * porPagina);
    if (elRango) {
      elRango.textContent = `Mostrando ${inicio}–${fin} de ${total}`;
    }

    let html = `
      <a class="pag_boton" href="#" data-pag="${pagina - 1}" aria-label="Pagina anterior">‹</a>
    `;

    for (let p = 1; p <= totalPaginas; p++) {
      if (p === pagina) {
        html += `<span class="pag_actual" aria-current="page">${p}</span>`;
      } else {
        html += `<a class="pag_boton" href="#" data-pag="${p}">${p}</a>`;
      }
    }

    html += `
      <a class="pag_boton" href="#" data-pag="${pagina + 1}" aria-label="Pagina siguiente">›</a>
    `;

    navPaginacion.innerHTML = html;
  }

  async function cargarCajeros() {
    if (!selCajero) return;
    try {
      const resp = await fetch('/api/ventas/cajeros', { cache: 'no-store' });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        selCajero.innerHTML = '<option value="">Todos los cajeros</option>';
        mostrarErrorReporte(data.mensaje || 'No se pudo cargar la lista de cajeros');
        return;
      }

      const seleccionPrevia = selCajero.value;
      const soloOperadores = (data.cajeros || []).filter((c) => {
        const rol = String(c.rol || '').trim().toLowerCase();
        return rol === 'operador';
      });

      selCajero.innerHTML = '<option value="">Todos los cajeros</option>';
      soloOperadores.forEach((c) => {
        const opt = document.createElement('option');
        opt.value = String(c.id);
        opt.textContent = formatearEtiquetaCajero(c);
        selCajero.appendChild(opt);
      });

      if (seleccionPrevia) {
        selCajero.value = seleccionPrevia;
      }
    } catch (err) {
      console.error('Error al cargar cajeros:', err);
      selCajero.innerHTML = '<option value="">Todos los cajeros</option>';
      mostrarErrorReporte('No se pudo cargar la lista de cajeros');
    }
  }

  async function cargarReporte(pagina = 1) {
    paginaActual = pagina;
    try {
      const resp = await fetch(`/api/reportes/ventas?${construirParams({ pagina })}`);
      const data = await resp.json();

      if (!resp.ok || !data.ok) {
        mostrarErrorReporte(data.mensaje || 'No se pudo generar el reporte de ventas');
        return;
      }

      ocultarErrorReporte();
      if (elTotalFacturado) elTotalFacturado.textContent = fmtMoneda(data.resumen.total_facturado);
      if (elNumTickets) elNumTickets.textContent = String(data.resumen.num_tickets);
      if (elTicketProm) elTicketProm.textContent = fmtMoneda(data.resumen.ticket_promedio);

      actualizarEncabezadosImpresion(data);
      renderizarTabla(data.ventas);
      renderizarPaginacion(data);
    } catch (err) {
      console.error('Error al cargar reporte de ventas:', err);
      mostrarErrorReporte('Error de conexión al consultar el reporte');
      if (tbody) {
        tbody.innerHTML = `
          <tr>
            <td colspan="6" style="text-align: center; padding: 1.25rem; color: #b42318;">
              No se pudo cargar el reporte de ventas desde la base de datos
            </td>
          </tr>
        `;
      }
    }
  }

  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const hayCajero = Boolean(selCajero?.value);
      if (!validarFechasReporte({ permitirVacio: hayCajero })) return;
      cargarReporte(1);
    });
  }

  if (btnLimpiar) {
    btnLimpiar.addEventListener('click', () => {
      if (inpInicial) inpInicial.value = '';
      if (inpFinal) inpFinal.value = '';
      if (selCajero) selCajero.value = '';
      ocultarErrorReporte();
      cargarReporte(1);
    });
  }

  if (navPaginacion) {
    navPaginacion.addEventListener('click', (e) => {
      const enlace = e.target.closest('a[data-pag]');
      if (!enlace) return;
      e.preventDefault();
      const destino = Number(enlace.dataset.pag);
      if (destino >= 1 && destino !== paginaActual) {
        cargarReporte(destino);
      }
    });
  }

  if (btnCsv) {
    btnCsv.addEventListener('click', async () => {
      if (!validarFechasReporte({ permitirVacio: true })) return;
      try {
        const resp = await fetch(`/api/reportes/ventas/csv?${construirParams()}`);
        if (!resp.ok) {
          const err = await resp.json().catch(() => ({}));
          mostrarErrorReporte(err.mensaje || 'No se pudo exportar el archivo CSV');
          return;
        }

        const blob = await resp.blob();
        const disposicion = resp.headers.get('Content-Disposition') || '';
        const match = disposicion.match(/filename="?([^"]+)"?/);
        const nombreArchivo = match ? match[1] : 'reporte_ventas.csv';

        const url = URL.createObjectURL(blob);
        const enlace = document.createElement('a');
        enlace.href = url;
        enlace.download = nombreArchivo;
        document.body.appendChild(enlace);
        enlace.click();
        enlace.remove();
        URL.revokeObjectURL(url);
      } catch (err) {
        console.error('Error al descargar CSV:', err);
        mostrarErrorReporte('Error de conexión al descargar el CSV');
      }
    });
  }

  if (btnImprimir) {
    btnImprimir.addEventListener('click', async () => {
      if (!validarFechasReporte({ permitirVacio: true })) return;
      try {
        const resp = await fetch(`/api/reportes/ventas?${construirParams({ todas: 1 })}`);
        const data = await resp.json();

        if (!resp.ok || !data.ok) {
          mostrarErrorReporte(data.mensaje || 'No se pudo preparar el reporte para imprimir');
          return;
        }

        actualizarEncabezadosImpresion(data);
        renderizarTabla(data.ventas);
        window.print();
        cargarReporte(paginaActual);
      } catch (err) {
        console.error('Error al imprimir reporte:', err);
        mostrarErrorReporte('Error de conexión al preparar la impresión');
      }
    });
  }

  cargarCajeros().then(() => cargarReporte(1));
});