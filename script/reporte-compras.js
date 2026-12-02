document.addEventListener('DOMContentLoaded', () => {
  const form = document.querySelector('.form_reporte');
  const inpInicial = document.getElementById('fecha_inicial');
  const inpFinal = document.getElementById('fecha_final');
  const btnLimpiar = document.getElementById('btn_limpiar');
  const tbody = document.getElementById('cuerpo_reporte');

  const elTotalCompras = document.getElementById('total_compras');
  const elComprasReg = document.getElementById('compras_reg');
  const elRango = document.getElementById('rango_mostrado');
  const navPaginacion = document.getElementById('paginacion');

  const btnCsv = document.getElementById('btn_csv');
  const btnImprimir = document.getElementById('btn_imprimir');

  const subtituloPagina = document.querySelector('.intro .subtitulo');
  const cabeceraImpresion = document.querySelector('.cabecera_impresion');
  const pieImpresion = document.querySelector('.pie_impresion');

  // Banner integrado en pantalla para errores de consulta, CSV o impresión
  const bannerReporte = document.createElement('p');
  bannerReporte.className = 'msj_error oculto';
  bannerReporte.setAttribute('role', 'alert');
  bannerReporte.style.marginBottom = '0.75rem';
  const tablaContenedor = tbody?.closest('.tabla_scroll, table');
  if (tablaContenedor && tablaContenedor.parentNode) {
    tablaContenedor.parentNode.insertBefore(bannerReporte, tablaContenedor);
  }

  function mostrarErrorReporte(texto) {
    bannerReporte.textContent = String(texto || '').replace(/\.+$/, '');
    bannerReporte.classList.remove('oculto');
  }

  function ocultarErrorReporte() {
    bannerReporte.textContent = '';
    bannerReporte.classList.add('oculto');
  }

  let paginaActual = 1;

  // Limpia fechas fijas de plantilla para mostrar todas las compras por defecto al entrar
  if (inpInicial && inpInicial.value === '2026-11-19') inpInicial.value = '';
  if (inpFinal && inpFinal.value === '2026-11-19') inpFinal.value = '';

  const fmtMoneda = (n) =>
    Number(n || 0).toLocaleString('es-MX', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });

  const fmtEntero = (n) => Number(n || 0).toLocaleString('es-MX');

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

    Object.entries(extra).forEach(([clave, valor]) => {
      if (valor !== undefined && valor !== null && valor !== '') {
        params.set(clave, String(valor));
      }
    });
    return params.toString();
  }

  function actualizarEncabezados(data) {
    const ini = data.filtros?.fecha_inicial || '';
    const fin = data.filtros?.fecha_final || '';

    let rangoFechas = 'todas las fechas';
    if (ini && fin) {
      rangoFechas = ini === fin ? ini : `${ini} a ${fin}`;
    } else if (ini) {
      rangoFechas = `desde ${ini}`;
    } else if (fin) {
      rangoFechas = `hasta ${fin}`;
    }

    if (subtituloPagina) {
      subtituloPagina.textContent = `Compras por rango · ${rangoFechas}`;
    }

    if (cabeceraImpresion) {
      const nombreNegocio = cabeceraImpresion.querySelector('.nombre_negocio');
      if (nombreNegocio && data.negocio?.nombre_comercial) {
        nombreNegocio.textContent = data.negocio.nombre_comercial;
      }
      const parrafos = cabeceraImpresion.querySelectorAll('p');
      if (parrafos[1]) {
        parrafos[1].textContent = `Filtros: ${rangoFechas}`;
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

  function renderizarTabla(compras) {
    if (!tbody) return;

    if (!compras || compras.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="4" style="text-align: center; padding: 1.25rem;">
            No se encontraron compras en el rango seleccionado
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = compras
      .map(
        (c) => `
        <tr>
          <td class="col_folio">${c.folioFormateado}</td>
          <td class="col_fecha">${c.fecha}</td>
          <td class="col_proveedor">${c.proveedor}</td>
          <td class="col_total al_derecha imp_rojo">$${fmtMoneda(c.total)}</td>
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

  async function cargarCompras(pagina = 1) {
    paginaActual = pagina;
    try {
      const resp = await fetch(`/api/reportes/compras?${construirParams({ pagina })}`);
      const data = await resp.json();

      if (!resp.ok || !data.ok) {
        mostrarErrorReporte(data.mensaje || 'No se pudo generar el reporte de compras');
        return;
      }

      ocultarErrorReporte();
      if (elTotalCompras) elTotalCompras.textContent = fmtMoneda(data.resumen.total_compras);
      if (elComprasReg) elComprasReg.textContent = fmtEntero(data.resumen.compras_reg);

      actualizarEncabezados(data);
      renderizarTabla(data.compras);
      renderizarPaginacion(data);
    } catch (err) {
      console.error('Error al cargar reporte de compras:', err);
      mostrarErrorReporte('Error de conexión al consultar el reporte de compras');
      if (tbody) {
        tbody.innerHTML = `
          <tr>
            <td colspan="4" style="text-align: center; padding: 1.25rem; color: #b42318;">
              No se pudo cargar el reporte de compras desde la base de datos
            </td>
          </tr>
        `;
      }
    }
  }

  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      ocultarErrorReporte();
      cargarCompras(1);
    });
  }

  if (btnLimpiar) {
    btnLimpiar.addEventListener('click', () => {
      if (inpInicial) inpInicial.value = '';
      if (inpFinal) inpFinal.value = '';
      ocultarErrorReporte();
      cargarCompras(1);
    });
  }

  if (navPaginacion) {
    navPaginacion.addEventListener('click', (e) => {
      const enlace = e.target.closest('a[data-pag]');
      if (!enlace) return;
      e.preventDefault();
      const destino = Number(enlace.dataset.pag);
      if (destino >= 1 && destino !== paginaActual) {
        cargarCompras(destino);
      }
    });
  }

  if (btnCsv) {
    btnCsv.addEventListener('click', async () => {
      ocultarErrorReporte();
      try {
        const resp = await fetch(`/api/reportes/compras/csv?${construirParams()}`);
        if (!resp.ok) {
          const err = await resp.json().catch(() => ({}));
          mostrarErrorReporte(err.mensaje || 'No se pudo exportar el CSV de compras');
          return;
        }

        const blob = await resp.blob();
        const disposicion = resp.headers.get('Content-Disposition') || '';
        const match = disposicion.match(/filename="?([^"]+)"?/);
        const nombreArchivo = match ? match[1] : 'reporte_compras.csv';

        const url = URL.createObjectURL(blob);
        const enlace = document.createElement('a');
        enlace.href = url;
        enlace.download = nombreArchivo;
        document.body.appendChild(enlace);
        enlace.click();
        enlace.remove();
        URL.revokeObjectURL(url);
      } catch (err) {
        console.error('Error al descargar CSV de compras:', err);
        mostrarErrorReporte('Error de conexión al descargar el CSV');
      }
    });
  }

  if (btnImprimir) {
    btnImprimir.addEventListener('click', async () => {
      ocultarErrorReporte();
      try {
        const resp = await fetch(`/api/reportes/compras?${construirParams({ todas: 1 })}`);
        const data = await resp.json();

        if (!resp.ok || !data.ok) {
          mostrarErrorReporte(data.mensaje || 'No se pudo preparar el reporte para imprimir');
          return;
        }

        actualizarEncabezados(data);
        renderizarTabla(data.compras);
        window.print();
        cargarCompras(paginaActual);
      } catch (err) {
        console.error('Error al imprimir compras:', err);
        mostrarErrorReporte('Error de conexión al preparar la impresión');
      }
    });
  }

  cargarCompras(1);
});