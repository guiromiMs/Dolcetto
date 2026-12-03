document.addEventListener('DOMContentLoaded', () => {
  const form = document.querySelector('.form_reporte');
  const inpBusqueda = document.getElementById('buscar_producto');
  const selEstado = document.getElementById('sel_estado');
  const btnLimpiar = document.getElementById('btn_limpiar');
  const tbody = document.getElementById('cuerpo_reporte');

  const elActivos = document.getElementById('prod_activos');
  const elExistTotales = document.getElementById('exist_totales');
  const elAgotados = document.getElementById('prod_agotados');
  const elRango = document.getElementById('rango_mostrado');
  const navPaginacion = document.getElementById('paginacion');

  const btnCsv = document.getElementById('btn_csv');
  const btnImprimir = document.getElementById('btn_imprimir');

  const notaCatalogo = elActivos?.closest('.resumen_dato')?.querySelector('.nota');
  const subtituloPagina = document.querySelector('.intro .subtitulo');
  const cabeceraImpresion = document.querySelector('.cabecera_impresion');
  const pieImpresion = document.querySelector('.pie_impresion');

  const MAX_BUSQUEDA = 60;
  const REGEX_BUSQUEDA_INVALIDA = /[^a-zA-Z0-9áéíóúÁÉÍÓÚüÜñÑ\s()._&'-]/g;

  // Mensaje de validación justo debajo del campo "Buscar por código o nombre"
  let msjBusqueda = document.getElementById('msj_busqueda');
  if (!msjBusqueda && inpBusqueda) {
    msjBusqueda = document.createElement('p');
    msjBusqueda.className = 'msj_error oculto';
    msjBusqueda.id = 'msj_busqueda';
    msjBusqueda.setAttribute('role', 'alert');
    msjBusqueda.style.marginTop = '0.35rem';
    inpBusqueda.after(msjBusqueda);
  }

  function mostrarErrorBusqueda(texto) {
    if (!msjBusqueda) return;
    msjBusqueda.textContent = String(texto || '').replace(/\.+$/, '');
    msjBusqueda.classList.remove('oculto');
  }

  function ocultarErrorBusqueda() {
    if (!msjBusqueda) return;
    msjBusqueda.textContent = '';
    msjBusqueda.classList.add('oculto');
  }

  // Banner arriba de la tabla para errores de consulta, CSV o impresión
  const bannerReporte = document.createElement('p');
  bannerReporte.className = 'msj_error oculto';
  bannerReporte.setAttribute('role', 'alert');
  bannerReporte.style.cssText = `
    margin-bottom: 0.75rem;
    padding: 0.65rem 1rem;
    border-radius: 10px;
    color: #b42318;
    background-color: #fef3f2;
    border: 1px solid #fecdca;
  `;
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

  // Al cargar por primera vez, deja búsqueda vacía y estado en "Todos" ("")
  if (inpBusqueda) {
    inpBusqueda.value = '';
    inpBusqueda.addEventListener('input', () => {
      const sinSimbolos = inpBusqueda.value.replace(REGEX_BUSQUEDA_INVALIDA, '');
      if (sinSimbolos !== inpBusqueda.value) {
        inpBusqueda.value = sinSimbolos.slice(0, MAX_BUSQUEDA);
        mostrarErrorBusqueda('La búsqueda por código o nombre no admite símbolos especiales');
        return;
      }

      if (inpBusqueda.value.length > MAX_BUSQUEDA) {
        inpBusqueda.value = inpBusqueda.value.slice(0, MAX_BUSQUEDA);
        mostrarErrorBusqueda('La búsqueda por código o nombre no puede tener más de 60 caracteres');
      } else {
        ocultarErrorBusqueda();
      }
    });
  }
  if (selEstado) selEstado.value = '';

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
    if (inpBusqueda?.value.trim()) params.set('busqueda', inpBusqueda.value.trim());
    if (selEstado !== null) params.set('estado', selEstado.value);

    Object.entries(extra).forEach(([clave, valor]) => {
      if (valor !== undefined && valor !== null && valor !== '') {
        params.set(clave, String(valor));
      }
    });
    return params.toString();
  }

  function actualizarEncabezados(data) {
    const estadoMap = {
      activos: 'solo activos',
      inactivos: 'solo inactivos',
      '': 'todos'
    };
    const estadoTxt = estadoMap[data.filtros?.estado ?? ''] ?? 'todos';
    const busqTxt = data.filtros?.busqueda ? data.filtros.busqueda : 'ninguna';

    if (subtituloPagina) {
      subtituloPagina.textContent = `Inventario actual · Actualizado el ${data.generado || ''}`;
    }

    if (cabeceraImpresion) {
      const nombreNegocio = cabeceraImpresion.querySelector('.nombre_negocio');
      if (nombreNegocio && data.negocio?.nombre_comercial) {
        nombreNegocio.textContent = data.negocio.nombre_comercial;
      }
      const parrafos = cabeceraImpresion.querySelectorAll('p');
      if (parrafos[1]) {
        parrafos[1].textContent = `Filtros: Estado: ${estadoTxt} · Búsqueda: ${busqTxt}`;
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

  function renderizarTabla(productos) {
    if (!tbody) return;

    if (!productos || productos.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="5" style="text-align: center; padding: 1.25rem;">
            No se encontraron productos con los filtros seleccionados
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = productos
      .map(
        (p) => `
        <tr>
          <td class="col_codigo">${p.codigo}</td>
          <td class="col_producto">${p.nombre}</td>
          <td class="col_total al_derecha">$${fmtMoneda(p.precio)}</td>
          <td class="col_existencia al_derecha">${fmtEntero(p.existencia)} u.</td>
          <td class="col_estado ${p.activo ? '' : 'txt_rojo'}">${p.estado}</td>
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

  async function cargarInventario(pagina = 1) {
    paginaActual = pagina;
    try {
      const resp = await fetch(`/api/reportes/inventario?${construirParams({ pagina })}`);
      const data = await resp.json();

      if (!resp.ok || !data.ok) {
        mostrarErrorReporte(data.mensaje || 'No se pudo cargar el reporte de inventario');
        return;
      }

      ocultarErrorReporte();
      if (elActivos) elActivos.textContent = fmtEntero(data.resumen.productos_activos);
      if (notaCatalogo) {
        notaCatalogo.textContent = `${fmtEntero(data.resumen.total_catalogo)} productos en catálogo (${fmtEntero(data.resumen.productos_listados)} listados)`;
      }
      if (elExistTotales) elExistTotales.textContent = fmtEntero(data.resumen.existencias_totales);
      if (elAgotados) elAgotados.textContent = fmtEntero(data.resumen.productos_agotados);

      actualizarEncabezados(data);
      renderizarTabla(data.productos);
      renderizarPaginacion(data);
    } catch (err) {
      console.error('Error al cargar inventario:', err);
      mostrarErrorReporte('Error de conexión al consultar el inventario');
      if (tbody) {
        tbody.innerHTML = `
          <tr>
            <td colspan="5" style="text-align: center; padding: 1.25rem; color: #b42318;">
              No se pudo cargar el inventario desde la base de datos
            </td>
          </tr>
        `;
      }
    }
  }

  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      ocultarErrorBusqueda();
      ocultarErrorReporte();
      cargarInventario(1);
    });
  }

  if (btnLimpiar) {
    btnLimpiar.addEventListener('click', () => {
      if (inpBusqueda) inpBusqueda.value = '';
      if (selEstado) selEstado.value = '';
      ocultarErrorBusqueda();
      ocultarErrorReporte();
      cargarInventario(1);
    });
  }

  if (navPaginacion) {
    navPaginacion.addEventListener('click', (e) => {
      const enlace = e.target.closest('a[data-pag]');
      if (!enlace) return;
      e.preventDefault();
      const destino = Number(enlace.dataset.pag);
      if (destino >= 1 && destino !== paginaActual) {
        cargarInventario(destino);
      }
    });
  }

  if (btnCsv) {
    btnCsv.addEventListener('click', async () => {
      ocultarErrorReporte();
      try {
        const resp = await fetch(`/api/reportes/inventario/csv?${construirParams()}`);
        if (!resp.ok) {
          const err = await resp.json().catch(() => ({}));
          mostrarErrorReporte(err.mensaje || 'No se pudo exportar el CSV de inventario');
          return;
        }

        const blob = await resp.blob();
        const disposicion = resp.headers.get('Content-Disposition') || '';
        const match = disposicion.match(/filename="?([^"]+)"?/);
        const nombreArchivo = match ? match[1] : 'reporte_inventario.csv';

        const url = URL.createObjectURL(blob);
        const enlace = document.createElement('a');
        enlace.href = url;
        enlace.download = nombreArchivo;
        document.body.appendChild(enlace);
        enlace.click();
        enlace.remove();
        URL.revokeObjectURL(url);
      } catch (err) {
        console.error('Error al descargar CSV de inventario:', err);
        mostrarErrorReporte('Error de conexión al descargar el CSV');
      }
    });
  }

  if (btnImprimir) {
    btnImprimir.addEventListener('click', async () => {
      ocultarErrorReporte();
      try {
        const resp = await fetch(`/api/reportes/inventario?${construirParams({ todas: 1 })}`);
        const data = await resp.json();

        if (!resp.ok || !data.ok) {
          mostrarErrorReporte(data.mensaje || 'No se pudo preparar el inventario para imprimir');
          return;
        }

        actualizarEncabezados(data);
        renderizarTabla(data.productos);
        window.print();
        cargarInventario(paginaActual);
      } catch (err) {
        console.error('Error al imprimir inventario:', err);
        mostrarErrorReporte('Error de conexión al preparar la impresión');
      }
    });
  }

  cargarInventario(1);
});