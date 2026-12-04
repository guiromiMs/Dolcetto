document.addEventListener('DOMContentLoaded', () => {
  const form = document.querySelector('.form_reporte');
  const inpFecha = document.getElementById('fecha_cierre');
  const btnLimpiar = document.getElementById('btn_limpiar');
  const tbody = document.getElementById('cuerpo_reporte');

  const elVentas = document.getElementById('cierre_ventas');
  const elDev = document.getElementById('cierre_dev');
  const elNeto = document.getElementById('cierre_neto');
  const elRango = document.getElementById('rango_mostrado');
  const navPaginacion = document.getElementById('paginacion');

  const btnCsv = document.getElementById('btn_csv');
  const btnImprimir = document.getElementById('btn_imprimir');

  const notaVentas = elVentas?.closest('.resumen_dato')?.querySelector('.nota');
  const notaDev = elDev?.closest('.resumen_dato')?.querySelector('.nota');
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

  // Tarjeta visual de alerta (mismo diseño que el resto de los módulos)
  const alertaFiltro = document.createElement('div');
  alertaFiltro.id = 'alerta_reporte_cierre';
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

  function ocultarErrorReporte() {
    alertaFiltro.style.display = 'none';
    alertaFiltro.innerHTML = '';
  }

  let paginaActual = 1;

  if (inpFecha && inpFecha.value === '2026-11-19') inpFecha.value = '';

  const fmtMoneda = (n) =>
    Number(n || 0).toLocaleString('es-MX', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });

  const fmtEntero = (n) => Number(n || 0).toLocaleString('es-MX');

  function fechaHoyLocal() {
    const d = new Date();
    const dos = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
  }

  function actualizarLimiteFecha() {
    const hoy = fechaHoyLocal();
    if (inpFecha) {
      inpFecha.max = hoy;
    }
    return hoy;
  }

  function validarFechaCierre() {
    ocultarErrorReporte();
    const hoy = actualizarLimiteFecha();
    const fechaSeleccionada = inpFecha?.value || '';

    if (!fechaSeleccionada) {
      mostrarErrorReporte('Seleccione una fecha para consultar el cierre de caja');
      inpFecha?.focus();
      return false;
    }

    if (fechaSeleccionada > hoy) {
      mostrarErrorReporte('No se puede seleccionar una fecha futura para el cierre de caja');
      inpFecha?.focus();
      return false;
    }

    return true;
  }

  // Inicializa el campo con la fecha de hoy y bloquea días futuros en el calendario
  if (inpFecha) {
    const hoy = actualizarLimiteFecha();
    inpFecha.value = hoy;

    inpFecha.addEventListener('change', () => {
      const limiteHoy = actualizarLimiteFecha();
      if (inpFecha.value && inpFecha.value > limiteHoy) {
        mostrarErrorReporte('No se puede seleccionar una fecha futura para el cierre de caja');
      } else {
        ocultarErrorReporte();
      }
    });
  }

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
    if (inpFecha?.value) params.set('fecha_cierre', inpFecha.value);

    Object.entries(extra).forEach(([clave, valor]) => {
      if (valor !== undefined && valor !== null && valor !== '') {
        params.set(clave, String(valor));
      }
    });
    return params.toString();
  }

  function actualizarEncabezados(data) {
    const fecha = data.filtros?.fecha_cierre || '';
    const textoFecha = fecha ? `${fecha} (corte 00:00 a 23:59)` : 'todas las fechas';

    if (subtituloPagina) {
      subtituloPagina.textContent = `Cierre de caja · ${fecha || 'todas las fechas'}`;
    }

    if (cabeceraImpresion) {
      const nombreNegocio = cabeceraImpresion.querySelector('.nombre_negocio');
      if (nombreNegocio && data.negocio?.nombre_comercial) {
        nombreNegocio.textContent = data.negocio.nombre_comercial;
      }
      const parrafos = cabeceraImpresion.querySelectorAll('p');
      if (parrafos[1]) {
        parrafos[1].textContent = `Filtros: Fecha: ${textoFecha}`;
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

  function renderizarTabla(usuarios) {
    if (!tbody) return;

    if (!usuarios || usuarios.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="6" style="text-align: center; padding: 1.25rem;">
            No se encontraron movimientos en la fecha seleccionada
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = usuarios
      .map(
        (u) => `
        <tr>
          <td class="col_usuario">${escaparHTML(u.usuario)}</td>
          <td class="col_cantidad al_derecha">${fmtEntero(u.tickets)}</td>
          <td class="col_tickets_dev al_derecha">${fmtEntero(u.num_devs || 0)}</td>
          <td class="col_total al_derecha">$${fmtMoneda(u.ventas)}</td>
          <td class="col_total al_derecha imp_rojo">−$${fmtMoneda(u.devoluciones)}</td>
          <td class="col_total al_derecha ${u.total_neto < 0 ? 'imp_rojo' : ''}">
            ${u.total_neto < 0 ? '−$' + fmtMoneda(Math.abs(u.total_neto)) : '$' + fmtMoneda(u.total_neto)}
          </td>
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

  async function cargarCierre(pagina = 1) {
    if (!validarFechaCierre()) return;
    paginaActual = pagina;
    try {
      const resp = await fetch(`/api/reportes/cierre?${construirParams({ pagina })}`);
      const data = await resp.json();

      if (!resp.ok || !data.ok) {
        mostrarErrorReporte(data.mensaje || 'No se pudo generar el cierre de caja');
        return;
      }

      ocultarErrorReporte();
      if (elVentas) elVentas.textContent = fmtMoneda(data.resumen.ventas);
      if (notaVentas) {
        notaVentas.textContent = `${fmtEntero(data.resumen.tickets)} tickets · IVA incluido`;
      }
      if (elDev) elDev.textContent = fmtMoneda(data.resumen.devoluciones);
      if (notaDev) {
        notaDev.textContent = `${fmtEntero(data.resumen.num_devs)} devoluciones registradas`;
      }
      if (elNeto) {
        const neto = Number(data.resumen.total_neto || 0);
        const pNeto = elNeto.closest('.dato_grande');
        if (pNeto) {
          pNeto.classList.toggle('imp_rojo', neto < 0);
          if (pNeto.firstChild && pNeto.firstChild.nodeType === Node.TEXT_NODE) {
            pNeto.firstChild.nodeValue = neto < 0 ? '−$' : '$';
          }
        }
        elNeto.textContent = fmtMoneda(Math.abs(neto));
      }

      actualizarEncabezados(data);
      renderizarTabla(data.usuarios);
      renderizarPaginacion(data);
    } catch (err) {
      console.error('Error al cargar cierre de caja:', err);
      mostrarErrorReporte('Error de conexión al consultar el cierre de caja');
      if (tbody) {
        tbody.innerHTML = `
          <tr>
            <td colspan="6" style="text-align: center; padding: 1.25rem; color: #b42318;">
              No se pudo cargar el cierre de caja desde la base de datos
            </td>
          </tr>
        `;
      }
    }
  }

  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!validarFechaCierre()) return;
      cargarCierre(1);
    });
  }

  if (btnLimpiar) {
    btnLimpiar.addEventListener('click', () => {
      const hoy = actualizarLimiteFecha();
      if (inpFecha) inpFecha.value = hoy;
      ocultarErrorReporte();
      cargarCierre(1);
    });
  }

  if (navPaginacion) {
    navPaginacion.addEventListener('click', (e) => {
      const enlace = e.target.closest('a[data-pag]');
      if (!enlace) return;
      e.preventDefault();
      const destino = Number(enlace.dataset.pag);
      if (destino >= 1 && destino !== paginaActual) {
        cargarCierre(destino);
      }
    });
  }

  if (btnCsv) {
    btnCsv.addEventListener('click', async () => {
      if (!validarFechaCierre()) return;
      try {
        const resp = await fetch(`/api/reportes/cierre/csv?${construirParams()}`);
        if (!resp.ok) {
          const err = await resp.json().catch(() => ({}));
          mostrarErrorReporte(err.mensaje || 'No se pudo exportar el CSV de cierre');
          return;
        }

        const blob = await resp.blob();
        const disposicion = resp.headers.get('Content-Disposition') || '';
        const match = disposicion.match(/filename="?([^"]+)"?/);
        const nombreArchivo = match ? match[1] : 'reporte_cierre.csv';

        const url = URL.createObjectURL(blob);
        const enlace = document.createElement('a');
        enlace.href = url;
        enlace.download = nombreArchivo;
        document.body.appendChild(enlace);
        enlace.click();
        enlace.remove();
        URL.revokeObjectURL(url);
      } catch (err) {
        console.error('Error al descargar CSV de cierre:', err);
        mostrarErrorReporte('Error de conexión al descargar el CSV');
      }
    });
  }

  if (btnImprimir) {
    btnImprimir.addEventListener('click', async () => {
      if (!validarFechaCierre()) return;
      try {
        const resp = await fetch(`/api/reportes/cierre?${construirParams({ todas: 1 })}`);
        const data = await resp.json();

        if (!resp.ok || !data.ok) {
          mostrarErrorReporte(data.mensaje || 'No se pudo preparar el cierre para imprimir');
          return;
        }

        actualizarEncabezados(data);
        renderizarTabla(data.usuarios);
        window.print();
        cargarCierre(paginaActual);
      } catch (err) {
        console.error('Error al imprimir cierre:', err);
        mostrarErrorReporte('Error de conexión al preparar la impresión');
      }
    });
  }

  cargarCierre(1);
});