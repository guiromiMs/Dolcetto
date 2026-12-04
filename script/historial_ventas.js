document.addEventListener("DOMContentLoaded", () => {
    const formFiltros = document.getElementById("form_filtros");
    const chkFolio = document.getElementById("chk_folio");
    const inputFolio = document.getElementById("buscar_folio");

    const chkFecha = document.getElementById("chk_fecha");
    const inputFechaInicial = document.getElementById("fecha_inicial");
    const inputFechaFinal = document.getElementById("fecha_final");

    const chkCajero = document.getElementById("chk_cajero");
    const selCajero = document.getElementById("sel_cajero");

    const btnLimpiar = document.getElementById("btn_limpiar");

    const spanVentasRegistradas = document.getElementById("ventas_registradas");
    const spanTotalFacturado = document.getElementById("total_facturado");
    const tbodyVentas = document.getElementById("cuerpo_ventas");
    const navPaginacion = document.getElementById("paginacion");

    let spanConteoPaginacion = document.querySelector(".pie_tabla > span");
    if (!spanConteoPaginacion && navPaginacion && navPaginacion.parentNode) {
        const pieTabla = document.createElement("div");
        pieTabla.className = "pie_tabla";
        spanConteoPaginacion = document.createElement("span");
        spanConteoPaginacion.textContent = "Mostrando 0–0 de 0";
        navPaginacion.parentNode.insertBefore(pieTabla, navPaginacion);
        pieTabla.appendChild(spanConteoPaginacion);
        pieTabla.appendChild(navPaginacion);
    }

    const MAX_DIGITOS_FOLIO = 9;
    const POR_PAGINA_DEFECTO = 10;

    // Banner arriba de la tabla para errores al abrir Ver detalle
    const bannerVentas = document.createElement("p");
    bannerVentas.className = "msj_error oculto";
    bannerVentas.setAttribute("role", "alert");
    bannerVentas.style.cssText = `
        margin-bottom: 0.75rem;
        padding: 0.65rem 1rem;
        border-radius: 10px;
        color: #b42318;
        background-color: #fef3f2;
        border: 1px solid #fecdca;
    `;
    const tablaVentasEl = tbodyVentas.closest(".tabla_scroll, table");
    if (tablaVentasEl && tablaVentasEl.parentNode) {
        tablaVentasEl.parentNode.insertBefore(bannerVentas, tablaVentasEl);
    }

    function mostrarErrorVentas(texto) {
        bannerVentas.textContent = String(texto || "").replace(/\.+$/, "");
        bannerVentas.classList.remove("oculto");
    }

    function ocultarErrorVentas() {
        bannerVentas.textContent = "";
        bannerVentas.classList.add("oculto");
    }

    let paginaActual = 1;

    // Crea el contenedor visual de alerta dentro de la tarjeta de filtros con el diseño de Dolcetto
    const alertaFiltro = document.createElement("div");
    alertaFiltro.id = "alerta_filtro_ventas";
    alertaFiltro.setAttribute("role", "alert");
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
    formFiltros.insertAdjacentElement("afterend", alertaFiltro);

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
        alertaFiltro.style.display = "flex";
    }

    function ocultarMensajeFiltro() {
        alertaFiltro.style.display = "none";
        alertaFiltro.innerHTML = "";
    }

    // Limpia el folio dejando solo prefijo opcional "V-" y hasta 9 dígitos
    function normalizarFolioVenta(valor) {
        const sinInvalidos = String(valor || "").replace(/[^vV0-9-]/g, "");
        const huboCaracteresInvalidos = sinInvalidos !== String(valor || "");

        let resto = sinInvalidos;
        let prefijo = "";

        if (/^[vV]/.test(resto)) {
            prefijo = "V";
            resto = resto.slice(1);
            if (resto.startsWith("-")) {
                prefijo = "V-";
                resto = resto.slice(1);
            }
        }

        const soloDigitos = resto.replace(/\D/g, "");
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

        if (!chkFolio.checked && !chkFecha.checked && !chkCajero.checked) {
            mostrarMensajeFiltro("Seleccione un tipo de filtro");
            chkFolio.focus();
            return false;
        }

        if (chkFolio.checked) {
            const valorFolio = inputFolio.value.trim();
            const soloDigitos = valorFolio.replace(/\D/g, "");

            if (valorFolio === "") {
                mostrarMensajeFiltro("Escriba un número de folio para realizar la búsqueda");
                inputFolio.focus();
                return false;
            }
            if (soloDigitos.length === 0 || soloDigitos.length > MAX_DIGITOS_FOLIO) {
                mostrarMensajeFiltro("Escriba un folio válido de hasta 9 dígitos, por ejemplo V-0042");
                inputFolio.focus();
                return false;
            }
        }

        if (chkFecha.checked) {
            const tieneInicio = Boolean(inputFechaInicial.value);
            const tieneFinal = Boolean(inputFechaFinal.value);

            if (!tieneInicio && !tieneFinal) {
                mostrarMensajeFiltro("Ingrese fecha de inicio y fecha final");
                inputFechaInicial.focus();
                return false;
            }
            if (!tieneInicio) {
                mostrarMensajeFiltro("Ingrese fecha de inicio");
                inputFechaInicial.focus();
                return false;
            }
            if (!tieneFinal) {
                mostrarMensajeFiltro("Ingrese fecha final");
                inputFechaFinal.focus();
                return false;
            }
            if (inputFechaInicial.value > inputFechaFinal.value) {
                mostrarMensajeFiltro("La fecha de inicio no puede ser mayor que la fecha final");
                inputFechaInicial.focus();
                return false;
            }
        }

        return true;
    }

    const formatoMoneda = new Intl.NumberFormat("es-MX", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

    function formatearFolio(numero) {
        return `V-${String(numero).padStart(4, "0")}`;
    }

    function obtenerClaseEstado(estado) {
        if (estado === "Completada") return "chip_ok";
        if (estado === "Dev. parcial") return "chip_info";
        return "chip_bajo";
    }

    function escaparHTML(valor) {
        return String(valor ?? "").replace(/[&<>"']/g, (caracter) => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        }[caracter]));
    }

    function formatearEtiquetaCajero(c) {
        const nombre = String(c.nombre || c.nombre_completo || "").trim();
        const usuario = String(c.usuario || "").trim();
        const estado = String(c.estado || "").trim().toLowerCase();
        const estaInactivo = estado === "inactivo" || c.activo === 0 || c.activo === false;

        const base = nombre && nombre !== usuario ? `${nombre} (${usuario})` : (usuario || nombre);
        return estaInactivo ? `${base} · Inactivo` : base;
    }

    // Filtra caracteres y marca el checkbox al escribir
    inputFolio.maxLength = 12;
    inputFolio.addEventListener("input", () => {
        const resultado = normalizarFolioVenta(inputFolio.value);
        inputFolio.value = resultado.texto;

        if (resultado.excedioDigitos) {
            mostrarMensajeFiltro("El folio no puede tener más de 9 dígitos");
        } else if (resultado.huboCaracteresInvalidos) {
            mostrarMensajeFiltro("El folio solo acepta el prefijo V- y números");
        } else {
            ocultarMensajeFiltro();
        }

        if (inputFolio.value.trim() !== "") {
            chkFolio.checked = true;
        }
    });

    [inputFechaInicial, inputFechaFinal].forEach((campoFecha) => {
        campoFecha.addEventListener("change", () => {
            ocultarMensajeFiltro();
            if (inputFechaInicial.value || inputFechaFinal.value) {
                chkFecha.checked = true;
            }
        });
    });

    selCajero.addEventListener("change", () => {
        ocultarMensajeFiltro();
        chkCajero.checked = true;
    });

    chkFolio.addEventListener("change", () => {
        ocultarMensajeFiltro();
        if (chkFolio.checked) {
            inputFolio.focus();
        } else {
            inputFolio.value = "";
        }
    });

    chkFecha.addEventListener("change", () => {
        ocultarMensajeFiltro();
        if (!chkFecha.checked) {
            inputFechaInicial.value = "";
            inputFechaFinal.value = "";
        } else {
            inputFechaInicial.focus();
        }
    });

    chkCajero.addEventListener("change", () => {
        ocultarMensajeFiltro();
        if (!chkCajero.checked) {
            selCajero.value = "";
        } else {
            selCajero.focus();
        }
    });

    async function cargarCajeros() {
        try {
            const resp = await fetch("/api/ventas/cajeros", { cache: "no-store" });
            const datos = await resp.json();
            if (!resp.ok || !datos.ok) return;

            const seleccionPrevia = selCajero.value;

            const soloOperadores = (datos.cajeros || []).filter((c) => {
                const rol = String(c.rol || "").trim().toLowerCase();
                return rol === "operador";
            });

            selCajero.innerHTML = '<option value="">Todos los cajeros</option>';
            soloOperadores.forEach((c) => {
                const option = document.createElement("option");
                option.value = c.usuario;
                option.textContent = formatearEtiquetaCajero(c);
                selCajero.appendChild(option);
            });

            if (seleccionPrevia) {
                selCajero.value = seleccionPrevia;
            }
        } catch (error) {
            console.error("Error al cargar lista de cajeros:", error);
        }
    }

    function construirQueryParams(pagina) {
        const params = new URLSearchParams();
        params.set("pagina", String(pagina));

        if (chkFolio.checked && inputFolio.value.trim()) {
            params.set("folio", inputFolio.value.trim());
        }

        if (chkFecha.checked) {
            if (inputFechaInicial.value) params.set("fechaInicial", inputFechaInicial.value);
            if (inputFechaFinal.value) params.set("fechaFinal", inputFechaFinal.value);
        }

        if (chkCajero.checked && selCajero.value) {
            params.set("cajero", selCajero.value);
        }

        return params.toString();
    }

    function renderizarTablaVentas(ventas) {
        tbodyVentas.innerHTML = "";

        if (!ventas || ventas.length === 0) {
            tbodyVentas.innerHTML = `
                <tr>
                    <td colspan="8" style="text-align: center; padding: 1.5rem;">
                        No se encontraron ventas con los filtros seleccionados
                    </td>
                </tr>
            `;
            return;
        }

        ventas.forEach((venta) => {
            const tr = document.createElement("tr");
            const folioTexto = formatearFolio(venta.folio);
            const claseEstado = obtenerClaseEstado(venta.estado);

            const totalVenta = Number(venta.total || 0);
            const totalDevuelto = Number(venta.total_devuelto || 0);
            const montoFinal = Number(
                venta.monto_final !== undefined
                    ? venta.monto_final
                    : Math.max(0, totalVenta - totalDevuelto)
            );

            tr.innerHTML = `
                <td class="col_folio">${folioTexto}</td>
                <td class="col_fecha">${venta.fecha_hora}</td>
                <td class="col_cajero">${venta.cajero}</td>
                <td class="col_articulos">${venta.articulos}</td>
                <td class="col_total al_derecha">$${formatoMoneda.format(totalVenta)}</td>
                <td class="col_monto_final al_derecha"><strong>$${formatoMoneda.format(montoFinal)}</strong></td>
                <td class="col_estado"><span class="chip ${claseEstado}">${venta.estado}</span></td>
                <td class="col_acciones">
                    <a class="enlace_accion btn_ver_detalle" href="#" data-folio="${venta.folio}">Ver detalle</a>
                    <span>·</span>
                    <a class="enlace_accion btn_reimprimir" href="#" data-folio="${venta.folio}">Reimprimir</a>
                </td>
            `;
            tbodyVentas.appendChild(tr);
        });
    }

    function renderizarPaginacion(info) {
        const pagina = Number(info.pagina || 1);
        const totalPaginas = Number(info.totalPaginas || 1);
        const totalRegistros = Number(info.totalRegistros || 0);
        const porPagina = Number(info.porPagina || POR_PAGINA_DEFECTO);
        const cantidadEnPagina = Number(info.cantidadEnPagina || 0);

        const desde = totalRegistros === 0
            ? 0
            : Number(info.desde ?? ((pagina - 1) * porPagina + 1));
        const hasta = totalRegistros === 0
            ? 0
            : Number(info.hasta ?? ((pagina - 1) * porPagina + cantidadEnPagina));

        if (spanConteoPaginacion) {
            spanConteoPaginacion.textContent = `Mostrando ${desde}–${hasta} de ${totalRegistros}`;
        }

        navPaginacion.innerHTML = "";

        const btnAnterior = document.createElement("a");
        btnAnterior.className = "pag_boton";
        btnAnterior.href = "#";
        btnAnterior.setAttribute("aria-label", "Página anterior");
        btnAnterior.textContent = "‹";
        if (pagina <= 1) {
            btnAnterior.setAttribute("aria-disabled", "true");
            btnAnterior.tabIndex = -1;
            btnAnterior.style.opacity = "0.45";
            btnAnterior.style.pointerEvents = "none";
        }
        btnAnterior.addEventListener("click", (e) => {
            e.preventDefault();
            if (pagina > 1) consultarVentas(pagina - 1);
        });
        navPaginacion.appendChild(btnAnterior);

        let paginas = [];
        if (totalPaginas <= 7) {
            paginas = Array.from({ length: totalPaginas }, (_, idx) => idx + 1);
        } else {
            const inicio = Math.max(1, Math.min(pagina - 2, totalPaginas - 4));
            paginas = Array.from({ length: 5 }, (_, idx) => inicio + idx);
        }

        paginas.forEach((numero) => {
            if (numero === pagina) {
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
                    consultarVentas(numero);
                });
                navPaginacion.appendChild(enlacePagina);
            }
        });

        const btnSiguiente = document.createElement("a");
        btnSiguiente.className = "pag_boton";
        btnSiguiente.href = "#";
        btnSiguiente.setAttribute("aria-label", "Página siguiente");
        btnSiguiente.textContent = "›";
        if (pagina >= totalPaginas) {
            btnSiguiente.setAttribute("aria-disabled", "true");
            btnSiguiente.tabIndex = -1;
            btnSiguiente.style.opacity = "0.45";
            btnSiguiente.style.pointerEvents = "none";
        }
        btnSiguiente.addEventListener("click", (e) => {
            e.preventDefault();
            if (pagina < totalPaginas) consultarVentas(pagina + 1);
        });
        navPaginacion.appendChild(btnSiguiente);
    }

    async function consultarVentas(pagina = 1) {
        paginaActual = pagina;
        const query = construirQueryParams(paginaActual);

        try {
            const resp = await fetch(`/api/ventas?${query}`, { cache: "no-store" });
            const datos = await resp.json();

            if (!resp.ok || !datos.ok) {
                throw new Error(datos.mensaje || "Error al consultar ventas");
            }

            ocultarErrorVentas();
            const ventas = datos.ventas || [];
            const totalRegistros = Number(datos.total ?? datos.resumen?.ventasRegistradas ?? 0);

            spanVentasRegistradas.textContent = totalRegistros;
            spanTotalFacturado.textContent = formatoMoneda.format(
                Number(datos.resumen?.totalFacturado || 0)
            );

            renderizarTablaVentas(ventas);
            renderizarPaginacion({
                pagina: datos.pagina || 1,
                totalPaginas: datos.totalPaginas || 1,
                totalRegistros,
                porPagina: datos.porPagina || POR_PAGINA_DEFECTO,
                cantidadEnPagina: ventas.length,
                desde: datos.desde,
                hasta: datos.hasta
            });
        } catch (error) {
            console.error("Error al consultar historial de ventas:", error);
            tbodyVentas.innerHTML = `
                <tr>
                    <td colspan="8" style="text-align: center; padding: 1.5rem; color: #b42318;">
                        No se pudo cargar el historial de ventas desde la base de datos
                    </td>
                </tr>
            `;
            renderizarPaginacion({
                pagina: 1,
                totalPaginas: 1,
                totalRegistros: 0,
                cantidadEnPagina: 0,
                desde: 0,
                hasta: 0
            });
        }
    }

    function mostrarDetalleModal(venta) {
        if (!document.getElementById("estilos-modal-venta")) {
            const estilo = document.createElement("style");
            estilo.id = "estilos-modal-venta";
            estilo.textContent = `
                .modal-venta {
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
                .modal-venta::backdrop {
                    background: rgba(30, 20, 35, 0.62);
                    backdrop-filter: blur(3px);
                }
                .modal-venta-tarjeta {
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
                .modal-venta-encabezado {
                    background: linear-gradient(135deg, #f1aa99, #F2D1C9);
                    color: #1f1414;
                    padding: 25px 28px;
                    display: flex;
                    justify-content: space-between;
                    align-items: flex-start;
                    gap: 15px;
                }
                .modal-venta-encabezado h2 {
                    font-size: 23px;
                    margin: 4px 0;
                }
                .modal-venta-cerrar {
                    border: none;
                    border-radius: 50%;
                    width: 36px;
                    height: 36px;
                    flex-shrink: 0;
                    background: rgba(134, 20, 39, 0.18);
                    color: #861427;
                    font-size: 24px;
                    cursor: pointer;
                }
                .modal-venta-cerrar:hover {
                    background: rgba(255, 255, 255, 0.55);
                }
                .modal-venta-contenido {
                    padding: 25px 28px;
                    overflow-y: auto;
                }
                .modal-venta-subtitulo {
                    font-size: 15px;
                    margin: 0 0 15px;
                    color: #B01F33;
                }
                .modal-venta-datos {
                    display: grid;
                    grid-template-columns: repeat(2, 1fr);
                    gap: 15px;
                    margin-bottom: 22px;
                }
                .modal-venta-dato {
                    background: #fbf7f7;
                    border: 1px solid #eee5f0;
                    padding: 13px;
                    border-radius: 11px;
                    min-width: 0;
                }
                .modal-venta-dato span {
                    display: block;
                    font-size: 11px;
                    color: #9e7676;
                    margin-bottom: 6px;
                }
                .modal-venta-dato strong {
                    font-size: 14px;
                    overflow-wrap: anywhere;
                }
                .modal-venta-tabla-contenedor {
                    overflow-x: auto;
                    border: 1px solid #eee8ef;
                    border-radius: 11px;
                }
                .modal-venta-tabla {
                    width: 100%;
                    min-width: 530px;
                    border-collapse: collapse;
                    font-size: 12px;
                }
                .modal-venta-tabla th {
                    background: #fbf7f7;
                    color: #222;
                    padding: 13px 12px;
                    text-align: left;
                }
                .modal-venta-tabla td {
                    padding: 13px 12px;
                    border-top: 1px solid #eee8ef;
                }
                .modal-venta-tabla .numerico {
                    text-align: right;
                    white-space: nowrap;
                }
                .modal-venta-resumen {
                    margin-top: 20px;
                    padding: 16px 18px;
                    border-radius: 12px;
                    background: #fbf7f7;
                    border: 1px solid #eee5f0;
                    display: flex;
                    flex-direction: column;
                    gap: 8px;
                    font-size: 13px;
                }
                .modal-venta-fila-resumen {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                }
                .modal-venta-total {
                    margin-top: 6px;
                    padding-top: 10px;
                    border-top: 1px solid #e4d5d5;
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    color: #861427;
                }
                .modal-venta-total span {
                    font-weight: 600;
                    font-size: 15px;
                }
                .modal-venta-total strong {
                    font-size: 22px;
                }
                .modal-venta-pie {
                    display: flex;
                    justify-content: flex-end;
                    margin-top: 20px;
                }
                .modal-venta-boton {
                    background: #861427;
                    color: white;
                    border: 2px solid #861427;
                    border-radius: 9px;
                    padding: 11px 25px;
                    font-weight: 600;
                    cursor: pointer;
                }
                .modal-venta-boton:hover {
                    background: white;
                    color: #861427;
                }
                @media (max-width: 550px) {
                    .modal-venta-encabezado,
                    .modal-venta-contenido {
                        padding: 20px;
                    }
                    .modal-venta-datos {
                        grid-template-columns: 1fr;
                    }
                }
            `;
            document.head.appendChild(estilo);
        }

        const filasProductos = (venta.items || []).map((item) => `
            <tr>
                <td>${escaparHTML(item.codigo_consulta || "—")}</td>
                <td>${escaparHTML(item.nombre)}</td>
                <td class="numerico">${Number(item.cantidad)}</td>
                <td class="numerico">$${formatoMoneda.format(Number(item.precio_unitario || 0))}</td>
                <td class="numerico">$${formatoMoneda.format(Number(item.importe || 0))}</td>
            </tr>
        `).join("");

        const totalVenta = Number(venta.total || 0);
        const totalDevuelto = Number(venta.total_devuelto || 0);
        const montoFinal = Number(
            venta.monto_final !== undefined
                ? venta.monto_final
                : Math.max(0, totalVenta - totalDevuelto)
        );

        const filaDevuelto = totalDevuelto > 0
            ? `
                <div class="modal-venta-fila-resumen" style="color: #b42318;">
                    <span>Monto devuelto</span>
                    <strong>−$${formatoMoneda.format(totalDevuelto)}</strong>
                </div>
            `
            : "";

        const modal = document.createElement("dialog");
        modal.className = "modal-venta";
        modal.setAttribute("aria-labelledby", "titulo-modal-venta");

        modal.innerHTML = `
            <div class="modal-venta-tarjeta">
                <header class="modal-venta-encabezado">
                    <div>
                        <h2 id="titulo-modal-venta">Detalle de venta</h2>
                        <h2>${escaparHTML(venta.folioFormateado)}</h2>
                    </div>
                    <button type="button" class="modal-venta-cerrar" data-cerrar aria-label="Cerrar ventana">&times;</button>
                </header>
                <div class="modal-venta-contenido">
                    <h3 class="modal-venta-subtitulo">Información general</h3>
                    <div class="modal-venta-datos">
                        <div class="modal-venta-dato">
                            <span>Fecha y hora</span>
                            <strong>${escaparHTML(venta.fecha_hora)}</strong>
                        </div>
                        <div class="modal-venta-dato">
                            <span>Cajero</span>
                            <strong>${escaparHTML(venta.cajero)}</strong>
                        </div>
                        <div class="modal-venta-dato">
                            <span>Estado</span>
                            <strong>${escaparHTML(venta.estado)}</strong>
                        </div>
                        <div class="modal-venta-dato">
                            <span>Artículos vendidos</span>
                            <strong>${Number(venta.unidades || 0)}</strong>
                        </div>
                    </div>

                    <h3 class="modal-venta-subtitulo">Productos vendidos</h3>
                    <div class="modal-venta-tabla-contenedor">
                        <table class="modal-venta-tabla">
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
                                ${filasProductos || `
                                    <tr>
                                        <td colspan="5">No hay productos registrados en esta venta</td>
                                    </tr>
                                `}
                            </tbody>
                        </table>
                    </div>

                    <div class="modal-venta-resumen">
                        <div class="modal-venta-fila-resumen">
                            <span>Subtotal</span>
                            <strong>$${formatoMoneda.format(Number(venta.subtotal || 0))}</strong>
                        </div>
                        <div class="modal-venta-fila-resumen">
                            <span>IVA (16%)</span>
                            <strong>$${formatoMoneda.format(Number(venta.iva || 0))}</strong>
                        </div>
                        <div class="modal-venta-fila-resumen">
                            <span>Total cobrado</span>
                            <strong>$${formatoMoneda.format(totalVenta)}</strong>
                        </div>
                        ${filaDevuelto}
                        <div class="modal-venta-total">
                            <span>Monto final</span>
                            <strong>$${formatoMoneda.format(montoFinal)}</strong>
                        </div>
                    </div>

                    <div class="modal-venta-pie">
                        <button type="button" class="modal-venta-boton" data-cerrar>Cerrar</button>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        const cerrarModal = () => {
            if (modal.open) modal.close();
        };

        modal.querySelectorAll("[data-cerrar]").forEach((boton) => {
            boton.addEventListener("click", cerrarModal);
        });

        modal.addEventListener("click", (evento) => {
            if (evento.target === modal) cerrarModal();
        });

        modal.addEventListener("close", () => {
            modal.remove();
        }, { once: true });

        modal.showModal();
    }

    async function abrirDetalleVenta(folio) {
        ocultarErrorVentas();
        try {
            const resp = await fetch(`/api/ventas/${encodeURIComponent(folio)}`);
            const datos = await resp.json();
            if (!resp.ok || !datos.ok) {
                mostrarErrorVentas(datos.mensaje || "No se pudo obtener el detalle de la venta");
                return;
            }
            mostrarDetalleModal(datos.venta);
        } catch (error) {
            console.error("Error al consultar detalle de venta:", error);
            mostrarErrorVentas("Error de conexión al consultar el detalle de la venta");
        }
    }

    async function reimprimirVenta(folio) {
        ocultarErrorVentas();
        try {
            const resp = await fetch(`/api/ventas/${encodeURIComponent(folio)}`);
            const datos = await resp.json();
            if (!resp.ok || !datos.ok) {
                mostrarErrorVentas(datos.mensaje || "No se pudo obtener la venta para reimprimir");
                return;
            }
            window.TicketDolcetto?.imprimirVenta(datos.venta, { esReimpresion: true });
        } catch (error) {
            console.error("Error al reimprimir venta:", error);
            mostrarErrorVentas("Error de conexión al reimprimir el ticket");
        }
    }

    formFiltros.addEventListener("submit", (e) => {
        e.preventDefault();
        if (!validarFiltrosSeleccionados()) return;
        consultarVentas(1);
    });

    btnLimpiar.addEventListener("click", () => {
        ocultarMensajeFiltro();
        setTimeout(() => {
            if (window.location.search) {
                window.history.replaceState({}, "", window.location.pathname);
            }
            consultarVentas(1);
        }, 0);
    });

    tbodyVentas.addEventListener("click", (e) => {
        const btnDetalle = e.target.closest(".btn_ver_detalle");
        if (btnDetalle) {
            e.preventDefault();
            abrirDetalleVenta(btnDetalle.dataset.folio);
            return;
        }

        const btnReimprimir = e.target.closest(".btn_reimprimir");
        if (btnReimprimir) {
            e.preventDefault();
            reimprimirVenta(btnReimprimir.dataset.folio);
        }
    });

    // Inicialización: aplica ?folio= de la URL si viene desde inicio_admin.html
    const paramsUrl = new URLSearchParams(window.location.search);
    const folioUrl = paramsUrl.get("folio");
    if (folioUrl) {
        const normalizado = normalizarFolioVenta(folioUrl).texto;
        if (normalizado) {
            chkFolio.checked = true;
            inputFolio.value = normalizado;
        }
    }

    cargarCajeros();
    consultarVentas(1);
});