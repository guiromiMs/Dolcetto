document.addEventListener("DOMContentLoaded", () => {
    const spanVentasHoy = document.getElementById("ventas_hoy");
    const spanTicketsEmitidos = document.getElementById("tickets_emitidos");
    const spanProductosActivos = document.getElementById("productos_activos");
    const spanAlertasStock = document.getElementById("alertas_stock");

    const tbodyMovimientos = document.getElementById("cuerpo_movimientos");
    const tbodyInvBajo = document.getElementById("cuerpo_inv_bajo");

    // Helper para crear el pie de tabla igual que en Reportes ("Mostrando X–Y de Z" + botones ‹ 1 2 3 ›)
    function crearPiePaginacion(tbody, idNav, ariaLabel) {
        const contenedorTabla = tbody
            ? (tbody.closest(".tabla_scroll") || tbody.closest("table"))
            : null;

        if (!contenedorTabla || !contenedorTabla.parentNode) {
            return { spanConteo: null, navPaginacion: null };
        }

        const pieTabla = document.createElement("div");
        pieTabla.className = "pie_tabla";

        const spanConteo = document.createElement("span");
        spanConteo.textContent = "Mostrando 0–0 de 0";

        const navPaginacion = document.createElement("nav");
        navPaginacion.className = "paginacion";
        navPaginacion.id = idNav;
        navPaginacion.setAttribute("aria-label", ariaLabel);

        pieTabla.appendChild(spanConteo);
        pieTabla.appendChild(navPaginacion);
        contenedorTabla.insertAdjacentElement("afterend", pieTabla);

        return { spanConteo, navPaginacion };
    }

    const { spanConteo: spanConteoMovimientos, navPaginacion: navPaginacionMovimientos } =
        crearPiePaginacion(tbodyMovimientos, "paginacion_movimientos", "Paginación de movimientos recientes");

    const { spanConteo: spanConteoInvBajo, navPaginacion: navPaginacionInvBajo } =
        crearPiePaginacion(tbodyInvBajo, "paginacion_inv_bajo", "Paginación de inventario bajo");

    const bannerInicio = document.createElement("p");
    bannerInicio.id = "msj_error_inicio";
    bannerInicio.setAttribute("role", "alert");
    bannerInicio.style.display = "none";
    bannerInicio.style.margin = "0 0 1rem 0";
    bannerInicio.style.padding = "0.75rem 1rem";
    bannerInicio.style.borderRadius = "10px";
    bannerInicio.style.fontSize = "0.9rem";
    bannerInicio.style.fontWeight = "500";
    bannerInicio.style.color = "#b42318";
    bannerInicio.style.backgroundColor = "#fef3f2";
    bannerInicio.style.border = "1px solid #fecdca";

    const contenedorTarjetas = spanVentasHoy
        ? spanVentasHoy.closest("section, .tarjetas_resumen, .resumen_inicio, .grid_tarjetas")
        : null;
    if (contenedorTarjetas && contenedorTarjetas.parentNode) {
        contenedorTarjetas.parentNode.insertBefore(bannerInicio, contenedorTarjetas);
    }

    function mostrarErrorInicio(texto) {
        bannerInicio.textContent = texto;
        bannerInicio.style.display = "block";
    }

    function ocultarErrorInicio() {
        bannerInicio.style.display = "none";
        bannerInicio.textContent = "";
    }

    const POR_PAGINA_MOVIMIENTOS = 10;
    const UMBRAL_STOCK_BAJO = 10;
    const POR_PAGINA_INV_BAJO = 10;

    let todosLosMovimientos = [];
    let paginaMovimientosActual = 1;
    let todoInventarioBajo = [];
    let paginaInvBajoActual = 1;

    const formatoMoneda = new Intl.NumberFormat("es-MX", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

    function formatearFolio(prefijo, numero) {
        return `${prefijo}-${String(numero).padStart(4, "0")}`;
    }

    function obtenerClaseChipTipo(tipo) {
        if (tipo === "Venta") return "chip_ok";
        if (tipo === "Compra") return "chip_info";
        return "chip_bajo";
    }

    function obtenerEnlaceMovimiento(mov, folioTexto) {
        if (mov.tipo === "Venta") {
            return `historial_ventas.html?folio=${encodeURIComponent(folioTexto)}`;
        }
        if (mov.tipo === "Compra") {
            return `compra_historial.html?folio=${encodeURIComponent(folioTexto)}`;
        }
        return `devolucion_historial.html?folio=${encodeURIComponent(folioTexto)}`;
    }

    function renderizarIndicadores(indicadores) {
        spanVentasHoy.textContent = formatoMoneda.format(Number(indicadores.ventasHoy || 0));
        spanTicketsEmitidos.textContent = Number(indicadores.ticketsEmitidos || 0);
        spanProductosActivos.textContent = Number(indicadores.productosActivos || 0);
        spanAlertasStock.textContent = Number(indicadores.alertasStock || 0);
    }

    function renderizarControlesPaginacion({
        spanConteo,
        navPaginacion,
        paginaActual,
        totalRegistros,
        totalPaginas,
        desde,
        hasta,
        onCambiarPagina
    }) {
        if (spanConteo) {
            spanConteo.textContent = `Mostrando ${desde}–${hasta} de ${totalRegistros}`;
        }

        if (!navPaginacion) return;
        navPaginacion.innerHTML = "";

        const btnAnterior = document.createElement("a");
        btnAnterior.className = "pag_boton";
        btnAnterior.href = "#";
        btnAnterior.setAttribute("aria-label", "Página anterior");
        btnAnterior.textContent = "‹";
        if (paginaActual <= 1) {
            btnAnterior.setAttribute("aria-disabled", "true");
            btnAnterior.tabIndex = -1;
            btnAnterior.style.opacity = "0.45";
            btnAnterior.style.pointerEvents = "none";
        }
        btnAnterior.addEventListener("click", (e) => {
            e.preventDefault();
            if (paginaActual > 1) {
                onCambiarPagina(paginaActual - 1);
            }
        });
        navPaginacion.appendChild(btnAnterior);

        let paginas = [];
        if (totalPaginas <= 7) {
            paginas = Array.from({ length: totalPaginas }, (_, idx) => idx + 1);
        } else {
            const inicio = Math.max(1, Math.min(paginaActual - 2, totalPaginas - 4));
            paginas = Array.from({ length: 5 }, (_, idx) => inicio + idx);
        }

        paginas.forEach((numero) => {
            if (numero === paginaActual) {
                const spanActual = document.createElement("span");
                spanActual.className = "pag_actual";
                spanActual.setAttribute("aria-current", "page");
                spanActual.textContent = String(numero);
                navPaginacion.appendChild(spanActual);
            } else {
                const enlacePagina = document.createElement("a");
                enlacePagina.className = "pag_boton";
                enlacePagina.href = "#";
                enlacePagina.textContent = String(numero);
                enlacePagina.addEventListener("click", (e) => {
                    e.preventDefault();
                    onCambiarPagina(numero);
                });
                navPaginacion.appendChild(enlacePagina);
            }
        });

        const btnSiguiente = document.createElement("a");
        btnSiguiente.className = "pag_boton";
        btnSiguiente.href = "#";
        btnSiguiente.setAttribute("aria-label", "Página siguiente");
        btnSiguiente.textContent = "›";
        if (paginaActual >= totalPaginas) {
            btnSiguiente.setAttribute("aria-disabled", "true");
            btnSiguiente.tabIndex = -1;
            btnSiguiente.style.opacity = "0.45";
            btnSiguiente.style.pointerEvents = "none";
        }
        btnSiguiente.addEventListener("click", (e) => {
            e.preventDefault();
            if (paginaActual < totalPaginas) {
                onCambiarPagina(paginaActual + 1);
            }
        });
        navPaginacion.appendChild(btnSiguiente);
    }

    function renderizarInventarioBajo() {
        tbodyInvBajo.innerHTML = "";
        const totalRegistros = todoInventarioBajo.length;

        if (totalRegistros === 0) {
            paginaInvBajoActual = 1;
            tbodyInvBajo.innerHTML = `
                <tr>
                    <td colspan="4" style="text-align: center; padding: 1.25rem;">
                        No hay productos con stock bajo en este momento.
                    </td>
                </tr>
            `;
            renderizarControlesPaginacion({
                spanConteo: spanConteoInvBajo,
                navPaginacion: navPaginacionInvBajo,
                paginaActual: 1,
                totalRegistros: 0,
                totalPaginas: 1,
                desde: 0,
                hasta: 0,
                onCambiarPagina: () => {}
            });
            return;
        }

        const totalPaginas = Math.max(1, Math.ceil(totalRegistros / POR_PAGINA_INV_BAJO));
        if (paginaInvBajoActual > totalPaginas) paginaInvBajoActual = totalPaginas;
        if (paginaInvBajoActual < 1) paginaInvBajoActual = 1;

        const inicio = (paginaInvBajoActual - 1) * POR_PAGINA_INV_BAJO;
        const listaPagina = todoInventarioBajo.slice(inicio, inicio + POR_PAGINA_INV_BAJO);
        const desde = inicio + 1;
        const hasta = inicio + listaPagina.length;

        listaPagina.forEach((prod) => {
            const tr = document.createElement("tr");
            const codigoUrl = encodeURIComponent(prod.codigo_consulta);

            tr.innerHTML = `
                <td class="col_codigo">${prod.codigo_consulta}</td>
                <td class="col_producto">${prod.nombre}</td>
                <td class="col_existencia"><span class="chip chip_bajo">${prod.cantidad} pzas.</span></td>
                <td class="col_compra">
                    <a class="boton_prin boton_compra" href="compra.html?codigo=${codigoUrl}">Registrar compra</a>
                </td>
            `;
            tbodyInvBajo.appendChild(tr);
        });

        renderizarControlesPaginacion({
            spanConteo: spanConteoInvBajo,
            navPaginacion: navPaginacionInvBajo,
            paginaActual: paginaInvBajoActual,
            totalRegistros,
            totalPaginas,
            desde,
            hasta,
            onCambiarPagina: (nuevaPagina) => {
                paginaInvBajoActual = nuevaPagina;
                renderizarInventarioBajo();
            }
        });
    }

    function renderizarMovimientos() {
        tbodyMovimientos.innerHTML = "";
        const totalRegistros = todosLosMovimientos.length;

        if (totalRegistros === 0) {
            paginaMovimientosActual = 1;
            tbodyMovimientos.innerHTML = `
                <tr>
                    <td colspan="6" style="text-align: center; padding: 1.25rem;">
                        Aún no hay movimientos registrados en la base de datos.
                    </td>
                </tr>
            `;
            renderizarControlesPaginacion({
                spanConteo: spanConteoMovimientos,
                navPaginacion: navPaginacionMovimientos,
                paginaActual: 1,
                totalRegistros: 0,
                totalPaginas: 1,
                desde: 0,
                hasta: 0,
                onCambiarPagina: () => {}
            });
            return;
        }

        const totalPaginas = Math.max(1, Math.ceil(totalRegistros / POR_PAGINA_MOVIMIENTOS));
        if (paginaMovimientosActual > totalPaginas) paginaMovimientosActual = totalPaginas;
        if (paginaMovimientosActual < 1) paginaMovimientosActual = 1;

        const inicio = (paginaMovimientosActual - 1) * POR_PAGINA_MOVIMIENTOS;
        const listaPagina = todosLosMovimientos.slice(inicio, inicio + POR_PAGINA_MOVIMIENTOS);
        const desde = inicio + 1;
        const hasta = inicio + listaPagina.length;

        listaPagina.forEach((mov) => {
            const tr = document.createElement("tr");
            const folioTexto = formatearFolio(mov.prefijo, mov.folio);
            const claseChip = obtenerClaseChipTipo(mov.tipo);
            const urlDestino = obtenerEnlaceMovimiento(mov, folioTexto);

            tr.innerHTML = `
                <td class="col_folio">${folioTexto}</td>
                <td class="col_tipo"><span class="chip ${claseChip}">${mov.tipo}</span></td>
                <td class="col_usuario">${mov.usuario}</td>
                <td class="col_fecha">${mov.fecha_hora}</td>
                <td class="col_total al_derecha">$${formatoMoneda.format(Number(mov.total || 0))}</td>
                <td class="col_accion">
                    <a class="enlace_flecha" href="${urlDestino}" aria-label="Ver detalle de ${folioTexto}">›</a>
                </td>
            `;
            tbodyMovimientos.appendChild(tr);
        });

        renderizarControlesPaginacion({
            spanConteo: spanConteoMovimientos,
            navPaginacion: navPaginacionMovimientos,
            paginaActual: paginaMovimientosActual,
            totalRegistros,
            totalPaginas,
            desde,
            hasta,
            onCambiarPagina: (nuevaPagina) => {
                paginaMovimientosActual = nuevaPagina;
                renderizarMovimientos();
            }
        });
    }

    async function inicializarInicio() {
        try {
            const respuesta = await fetch(`/api/inicio?umbral=${UMBRAL_STOCK_BAJO}`, { cache: "no-store" });
            const datos = await respuesta.json();

            if (!respuesta.ok || !datos.ok) {
                throw new Error(datos.mensaje || "Error al consultar el servidor.");
            }

            ocultarErrorInicio();
            renderizarIndicadores(datos.indicadores);

            todosLosMovimientos = datos.movimientos || [];
            renderizarMovimientos();

            todoInventarioBajo = datos.inventarioBajo || [];
            renderizarInventarioBajo();
        } catch (error) {
            console.error("Error al inicializar inicio_admin:", error);
            mostrarErrorInicio("No se pudieron cargar los indicadores desde la base de datos. Verifica la conexión con el servidor.");
            tbodyMovimientos.innerHTML = `
                <tr>
                    <td colspan="6" style="text-align: center; padding: 1.25rem; color: #b42318;">
                        No se pudieron cargar los movimientos desde la base de datos.
                    </td>
                </tr>
            `;
            renderizarControlesPaginacion({
                spanConteo: spanConteoMovimientos,
                navPaginacion: navPaginacionMovimientos,
                paginaActual: 1,
                totalRegistros: 0,
                totalPaginas: 1,
                desde: 0,
                hasta: 0,
                onCambiarPagina: () => {}
            });

            tbodyInvBajo.innerHTML = `
                <tr>
                    <td colspan="4" style="text-align: center; padding: 1.25rem; color: #b42318;">
                        No se pudo cargar el inventario bajo.
                    </td>
                </tr>
            `;
            renderizarControlesPaginacion({
                spanConteo: spanConteoInvBajo,
                navPaginacion: navPaginacionInvBajo,
                paginaActual: 1,
                totalRegistros: 0,
                totalPaginas: 1,
                desde: 0,
                hasta: 0,
                onCambiarPagina: () => {}
            });
        }
    }

    inicializarInicio();
    window.addEventListener("focus", inicializarInicio);
});