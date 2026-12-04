document.addEventListener("DOMContentLoaded", () => {
    const main = document.querySelector("main.dol_contenedor");
    const pasos = main.querySelectorAll(".dol_pasos .dol_paso");
    const seccionesPaso1 = main.querySelectorAll("section.tarjeta-seccion");

    const formBuscar = main.querySelector(".form-buscar");
    const inputFolio = document.getElementById("folio-venta");
    const inputFecha = document.getElementById("fecha-venta");
    const tbodyVentas = seccionesPaso1[1].querySelector("tbody");
    const contenedorPaginacion = seccionesPaso1[1].querySelector(".dol_paginacion");

    const MAX_DIGITOS_FOLIO = 9;
    const LIMITE_POR_PAGINA = 5;
    const MIN_MOTIVO_OTRO = 3;
    const MAX_MOTIVO_OTRO = 100;
    const REGEX_MOTIVO_INVALIDO = /[^a-zA-Z0-9áéíóúÁÉÍÓÚüÜñÑ\s.,;:()\-_/%&!¡?¿"']/g;

    // Crea el pie de tabla con "Mostrando X–Y de Z" a la izquierda y los botones a la derecha
    const pieTablaVentas = document.createElement("div");
    pieTablaVentas.className = "pie_tabla";

    const spanConteoVentas = document.createElement("span");
    spanConteoVentas.textContent = "Mostrando 0–0 de 0";

    if (contenedorPaginacion && contenedorPaginacion.parentNode) {
        contenedorPaginacion.style.marginTop = "0";
        contenedorPaginacion.parentNode.insertBefore(pieTablaVentas, contenedorPaginacion);
        pieTablaVentas.appendChild(spanConteoVentas);
        pieTablaVentas.appendChild(contenedorPaginacion);
    }

    // Limpiar de inmediato cualquier fila estática del HTML
    tbodyVentas.innerHTML = "";

    function fechaHoyLocal() {
        const d = new Date();
        const dos = (n) => String(n).padStart(2, "0");
        return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
    }

    function fijarFechaHoyEnFiltro() {
        const hoy = fechaHoyLocal();
        if (inputFecha) {
            inputFecha.value = hoy;
            inputFecha.min = hoy;
            inputFecha.max = hoy;
        }
        return hoy;
    }

    fijarFechaHoyEnFiltro();

    const ayudaBusqueda = seccionesPaso1[0]?.querySelector(".dol_ayuda");
    if (ayudaBusqueda) {
        ayudaBusqueda.textContent =
            "Solo se permiten devoluciones de compras realizadas el mismo día.";
    }

    // Agregar botón "Limpiar" junto a "Buscar venta"
    const btnLimpiarBusqueda = document.createElement("button");
    btnLimpiarBusqueda.type = "button";
    btnLimpiarBusqueda.id = "btn-limpiar-busqueda-dev";
    btnLimpiarBusqueda.className = "boton_sec";
    btnLimpiarBusqueda.textContent = "Limpiar";
    btnLimpiarBusqueda.style.height = "fit-content";
    btnLimpiarBusqueda.style.alignSelf = "flex-end";
    formBuscar.appendChild(btnLimpiarBusqueda);

    // Crear contenedor para el Paso 2 (Detalle y confirmación)
    const contenedorPaso2 = document.createElement("div");
    contenedorPaso2.id = "paso-2-devolucion";
    contenedorPaso2.style.display = "none";
    contenedorPaso2.innerHTML = `
        <section class="tarjeta bloque_compra" aria-labelledby="titulo_venta">
            <h2 class="titulo_bloque" id="titulo_venta">Venta seleccionada</h2>
            <div class="datos_venta">
                <div class="dato_item"><span>Folio</span><strong id="dev-folio-venta">-</strong></div>
                <div class="dato_item"><span>Fecha / hora</span><strong id="dev-fecha-venta">-</strong></div>
                <div class="dato_item"><span>Cajero</span><strong id="dev-cajero-venta">-</strong></div>
                <div class="dato_item"><span>Total</span><strong class="total_rojo" id="dev-total-venta">$0.00</strong></div>
            </div>
        </section>

        <section class="tarjeta bloque_tabla tabla_devolucion" aria-labelledby="titulo_productos">
            <div class="bloque_titulo">
                <h2 class="titulo_bloque" id="titulo_productos">Productos a devolver</h2>
            </div>
            <div class="tabla_scroll">
                <table class="tabla">
                    <thead>
                        <tr>
                            <th class="col_codigo" scope="col">Código</th>
                            <th class="col_producto" scope="col">Producto</th>
                            <th class="col_cantidad" scope="col">Vendido</th>
                            <th class="col_cantidad" scope="col">Ya devuelto</th>
                            <th class="col_cantidad" scope="col">Disponible</th>
                            <th class="col_cantidad" scope="col">Cantidad a devolver</th>
                            <th class="col_total al_derecha" scope="col">Importe ajustado</th>
                            <th class="col_motivo" scope="col" style="min-width: 195px;">Motivo</th>
                        </tr>
                    </thead>
                    <tbody id="cuerpo_devolucion_op"></tbody>
                </table>
            </div>
            <p class="nota nota_tabla">La cantidad a devolver no puede superar lo disponible.</p>
            <div id="msj_error_dev" role="alert" style="display: none; margin: 0.75rem 0;"></div>
            <div class="barra_total barra_pad">
                <div class="resumen_devolucion">
                    <p>Unidades a devolver <strong id="unidades_dev_op">0</strong></p>
                    <p>Importe a devolver <span class="dato_grande">$<span id="importe_dev_op">0.00</span></span></p>
                </div>
                <div class="acciones_total">
                    <button type="button" class="boton_sec" id="btn-cancelar-dev">Cancelar</button>
                    <button
                        type="button"
                        class="boton_ok"
                        id="btn-confirmar-dev"
                        style="background-color: #b42318; color: #ffffff; border: none;"
                    >Confirmar devolución</button>
                </div>
            </div>
        </section>
    `;
    main.appendChild(contenedorPaso2);

    // Banner de alertas en Paso 1: mismo diseño de tarjeta e ícono que Historial de ventas
    const bannerPaso1 = document.createElement("div");
    bannerPaso1.id = "msj_paso1_dev";
    bannerPaso1.setAttribute("role", "alert");
    bannerPaso1.style.display = "none";
    bannerPaso1.style.marginTop = "1rem";
    seccionesPaso1[0].appendChild(bannerPaso1);

    const elFolioVenta = document.getElementById("dev-folio-venta");
    const elFechaVenta = document.getElementById("dev-fecha-venta");
    const elCajeroVenta = document.getElementById("dev-cajero-venta");
    const elTotalVenta = document.getElementById("dev-total-venta");
    const tbodyDetalle = document.getElementById("cuerpo_devolucion_op");
    const elUnidadesDev = document.getElementById("unidades_dev_op");
    const elImporteDev = document.getElementById("importe_dev_op");
    const msjErrorDev = document.getElementById("msj_error_dev");
    const btnCancelarDev = document.getElementById("btn-cancelar-dev");
    const btnConfirmarDev = document.getElementById("btn-confirmar-dev");

    let paginaActual = 1;
    let ventaSeleccionada = null;
    let renglonesDevolucion = [];

    const formatoMoneda = new Intl.NumberFormat("es-MX", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

    function escaparHTML(valor) {
        return String(valor ?? "").replace(/[&<>"']/g, (caracter) => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        }[caracter]));
    }

    function mostrarMensajeEnPantalla(elemento, texto, tipo = "error") {
        const mensajeLimpio = String(texto ?? "").replace(/\.+$/, "");
        const esOk = tipo === "ok";

        const colorTexto = esOk ? "#067647" : "#861427";
        const colorFondo = esOk ? "#ecfdf3" : "#fdf2f2";
        const colorBorde = esOk ? "#abefc6" : "#f5c2c7";
        const icono = esOk ? "✓" : "!";

        elemento.style.display = "flex";
        elemento.style.alignItems = "center";
        elemento.style.gap = "0.65rem";
        elemento.style.padding = "0.75rem 1rem";
        elemento.style.borderRadius = "12px";
        elemento.style.background = colorFondo;
        elemento.style.border = `1px solid ${colorBorde}`;
        elemento.style.color = colorTexto;
        elemento.style.fontSize = "0.92rem";
        elemento.style.fontWeight = "500";

        elemento.innerHTML = `
            <span style="
                display: inline-flex;
                align-items: center;
                justify-content: center;
                width: 22px;
                height: 22px;
                border-radius: 50%;
                background: ${colorTexto};
                color: #fff;
                font-weight: 700;
                font-size: 0.8rem;
                flex-shrink: 0;
            ">${icono}</span>
            <span>${escaparHTML(mensajeLimpio)}</span>
        `;
        elemento.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }

    function ocultarMensaje(elemento) {
        elemento.style.display = "none";
        elemento.innerHTML = "";
    }

    function obtenerUsuarioSesion() {
        try {
            return JSON.parse(sessionStorage.getItem("usuario"));
        } catch (e) {
            return null;
        }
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

    if (inputFolio) {
        inputFolio.maxLength = 12;
        inputFolio.addEventListener("input", () => {
            const resultado = normalizarFolioVenta(inputFolio.value);
            inputFolio.value = resultado.texto;

            if (resultado.excedioDigitos) {
                mostrarMensajeEnPantalla(
                    bannerPaso1,
                    "El folio de venta no puede tener más de 9 dígitos",
                    "error"
                );
            } else if (resultado.huboCaracteresInvalidos) {
                mostrarMensajeEnPantalla(
                    bannerPaso1,
                    "El folio de venta solo acepta el prefijo V- y números",
                    "error"
                );
            } else {
                ocultarMensaje(bannerPaso1);
            }
        });
    }

    // Bloquea puntos decimales, signos negativos, letras y el 0 como primer dígito
    function bloquearTeclasNoEnteras(evento, input) {
        const teclasPermitidas = [
            "Backspace",
            "Delete",
            "ArrowLeft",
            "ArrowRight",
            "Tab",
            "Home",
            "End"
        ];

        if (
            teclasPermitidas.includes(evento.key) ||
            ((evento.ctrlKey || evento.metaKey) && ["a", "c", "v", "x"].includes(evento.key.toLowerCase()))
        ) {
            return;
        }

        if (evento.key === "Enter") {
            evento.preventDefault();
            input.blur();
            return;
        }

        if (!/^\d$/.test(evento.key)) {
            evento.preventDefault();
            return;
        }

        const todoSeleccionado =
            input.selectionStart === 0 && input.selectionEnd === input.value.length;
        if (evento.key === "0" && (input.value === "" || todoSeleccionado)) {
            evento.preventDefault();
        }
    }

    function limpiarEnteroPositivo(valor) {
        return String(valor ?? "").replace(/\D/g, "").replace(/^0+/, "");
    }

    function mostrarPaso(numeroPaso) {
        if (numeroPaso === 1) {
            pasos[0].classList.add("activo");
            pasos[1].classList.remove("activo");
            seccionesPaso1.forEach((sec) => (sec.style.display = ""));
            contenedorPaso2.style.display = "none";
            ocultarMensaje(msjErrorDev);
            ventaSeleccionada = null;
            renglonesDevolucion = [];
        } else {
            pasos[0].classList.remove("activo");
            pasos[1].classList.add("activo");
            seccionesPaso1.forEach((sec) => (sec.style.display = "none"));
            contenedorPaso2.style.display = "";
            ocultarMensaje(bannerPaso1);
        }
    }

    function renderizarPaginacion(paginacion, cantidadEnPagina = 0) {
        const pagina = Number(paginacion.pagina || 1);
        const totalPaginas = Math.max(1, Number(paginacion.totalPaginas || 1));
        const totalRegistros = Number(paginacion.totalRegistros || 0);

        const desde = totalRegistros === 0 || cantidadEnPagina === 0
            ? 0
            : (pagina - 1) * LIMITE_POR_PAGINA + 1;
        const hasta = totalRegistros === 0 || cantidadEnPagina === 0
            ? 0
            : desde + cantidadEnPagina - 1;

        spanConteoVentas.textContent = `Mostrando ${desde}–${hasta} de ${totalRegistros}`;

        contenedorPaginacion.innerHTML = "";

        const btnPrev = document.createElement("button");
        btnPrev.type = "button";
        btnPrev.className = "btn-pag";
        btnPrev.textContent = "‹";
        btnPrev.disabled = pagina <= 1;
        btnPrev.addEventListener("click", () => {
            if (pagina > 1) cargarVentas(pagina - 1);
        });
        contenedorPaginacion.appendChild(btnPrev);

        for (let p = 1; p <= totalPaginas; p++) {
            const btnNum = document.createElement("button");
            btnNum.type = "button";
            btnNum.className = p === pagina ? "btn-pag activa" : "btn-pag";
            btnNum.textContent = String(p);
            btnNum.addEventListener("click", () => {
                if (p !== pagina) cargarVentas(p);
            });
            contenedorPaginacion.appendChild(btnNum);
        }

        const btnNext = document.createElement("button");
        btnNext.type = "button";
        btnNext.className = "btn-pag";
        btnNext.textContent = "›";
        btnNext.disabled = pagina >= totalPaginas;
        btnNext.addEventListener("click", () => {
            if (pagina < totalPaginas) cargarVentas(pagina + 1);
        });
        contenedorPaginacion.appendChild(btnNext);
    }

    function renderizarTablaVentas(ventas) {
        tbodyVentas.innerHTML = "";

        if (!ventas || ventas.length === 0) {
            tbodyVentas.innerHTML = `
                <tr>
                    <td colspan="5" style="text-align: center; padding: 1.25rem;">
                        No se encontraron ventas de hoy con productos disponibles por devolver
                    </td>
                </tr>
            `;
            return;
        }

        ventas.forEach((v) => {
            const tr = document.createElement("tr");
            tr.innerHTML = `
                <td>${escaparHTML(v.folioFormateado)}</td>
                <td>${escaparHTML(v.fecha_hora)}</td>
                <td>${escaparHTML(v.cajero)}</td>
                <td>$${formatoMoneda.format(v.total)}</td>
                <td>
                    <button type="button" class="btn-seleccionar" data-folio="${v.folio}">Seleccionar</button>
                </td>
            `;
            tbodyVentas.appendChild(tr);
        });
    }

    async function cargarVentas(pagina = 1) {
        paginaActual = pagina;
        const hoy = fechaHoyLocal();
        if (inputFecha) {
            inputFecha.min = hoy;
            inputFecha.max = hoy;
        }

        const params = new URLSearchParams();
        const folio = inputFolio.value.trim();
        const fecha = inputFecha ? inputFecha.value : hoy;

        if (folio) params.set("folio", folio);
        params.set("fecha", fecha || hoy);
        params.set("pagina", String(pagina));
        params.set("limite", String(LIMITE_POR_PAGINA));

        try {
            const resp = await fetch(`/api/devoluciones/ventas?${params.toString()}`, { cache: "no-store" });
            const datos = await resp.json();

            if (!resp.ok || !datos.ok) {
                throw new Error(datos.mensaje || "Error al buscar ventas");
            }

            const ventas = datos.ventas || [];
            renderizarTablaVentas(ventas);
            renderizarPaginacion(
                datos.paginacion || { pagina: 1, totalPaginas: 1, totalRegistros: ventas.length },
                ventas.length
            );
        } catch (error) {
            console.error("Error al consultar ventas:", error);
            tbodyVentas.innerHTML = `
                <tr>
                    <td colspan="5" style="text-align: center; padding: 1.25rem; color: #b42318;">
                        No se pudieron cargar las ventas desde la base de datos
                    </td>
                </tr>
            `;
            renderizarPaginacion({ pagina: 1, totalPaginas: 1, totalRegistros: 0 }, 0);
        }
    }

    function actualizarTotalesPaso2() {
        let totalUnidades = 0;
        let totalImporte = 0;

        renglonesDevolucion.forEach((r) => {
            totalUnidades += r.cantidadDevolver;
            totalImporte = Number((totalImporte + r.cantidadDevolver * r.precio_unitario).toFixed(2));
        });

        elUnidadesDev.textContent = String(totalUnidades);
        elImporteDev.textContent = formatoMoneda.format(totalImporte);
        btnConfirmarDev.disabled = totalUnidades <= 0;
        btnConfirmarDev.style.opacity = totalUnidades <= 0 ? "0.55" : "1";
    }

    function renderizarDetallePaso2() {
        elFolioVenta.textContent = ventaSeleccionada.folioFormateado;
        elFechaVenta.textContent = ventaSeleccionada.fecha_hora;
        elCajeroVenta.textContent = ventaSeleccionada.cajero;
        elTotalVenta.textContent = `$${formatoMoneda.format(ventaSeleccionada.total)}`;

        tbodyDetalle.innerHTML = "";

        renglonesDevolucion.forEach((item, idx) => {
            const tr = document.createElement("tr");
            const importeFila = Number((item.cantidadDevolver * item.precio_unitario).toFixed(2));
            const sinDisponibles = item.disponible <= 0;

            tr.innerHTML = `
                <td class="col_codigo">${escaparHTML(item.codigo_consulta)}</td>
                <td class="col_producto">${escaparHTML(item.nombre)}</td>
                <td class="col_cantidad">${item.vendido}</td>
                <td class="col_cantidad">${item.ya_devuelto}</td>
                <td class="col_cantidad">${item.disponible}</td>
                <td class="col_cantidad">
                    <div class="control_cantidad">
                        <button type="button" class="btn-dev-menos" data-idx="${idx}" ${sinDisponibles ? "disabled" : ""} aria-label="Reducir cantidad">−</button>
                        <input
                            type="text"
                            class="inp-cant-dev"
                            data-idx="${idx}"
                            inputmode="numeric"
                            pattern="[0-9]*"
                            value="${item.cantidadDevolver}"
                            aria-label="Cantidad a devolver de ${escaparHTML(item.nombre)}"
                            autocomplete="off"
                            ${sinDisponibles ? "disabled" : ""}
                            style="width: 2.5rem; height: 28px; text-align: center; font: inherit; font-weight: 600; border: 1px solid #e2c2be; border-radius: 6px; background: #fff; color: #3a1f1d; padding: 0 2px;"
                        />
                        <button type="button" class="btn-dev-mas" data-idx="${idx}" ${sinDisponibles ? "disabled" : ""} aria-label="Aumentar cantidad">+</button>
                    </div>
                </td>
                <td class="col_total al_derecha importe-ajustado-fila" data-idx="${idx}">$${formatoMoneda.format(importeFila)}</td>
                <td class="col_motivo" style="min-width: 195px;">
                    <select class="campo_texto sel-motivo-dev" data-idx="${idx}" style="width: 100%;" ${sinDisponibles ? "disabled" : ""}>
                        <option value="producto_danado" ${item.motivo === "producto_danado" ? "selected" : ""}>Producto dañado</option>
                        <option value="error_cobro" ${item.motivo === "error_cobro" ? "selected" : ""}>Error de cobro</option>
                        <option value="producto_equivocado" ${item.motivo === "producto_equivocado" ? "selected" : ""}>Producto equivocado</option>
                        <option value="otro" ${item.motivo === "otro" ? "selected" : ""}>Otro</option>
                    </select>
                    <input
                        class="campo_texto motivo_otro inp-motivo-otro"
                        data-idx="${idx}"
                        type="text"
                        placeholder="Escribe el motivo"
                        maxlength="${MAX_MOTIVO_OTRO}"
                        value="${escaparHTML(item.motivoOtro)}"
                        style="display: ${item.motivo === "otro" ? "block" : "none"}; width: 100%; margin-top: 0.4rem;"
                        ${sinDisponibles ? "disabled" : ""}
                    />
                </td>
            `;
            tbodyDetalle.appendChild(tr);
        });

        actualizarTotalesPaso2();
    }

    async function seleccionarVenta(folio) {
        ocultarMensaje(bannerPaso1);
        try {
            const resp = await fetch(`/api/devoluciones/venta/${encodeURIComponent(folio)}`);
            const datos = await resp.json();

            if (!resp.ok || !datos.ok) {
                mostrarMensajeEnPantalla(
                    bannerPaso1,
                    datos.mensaje || "No se pudo cargar el detalle de la venta",
                    "error"
                );
                return;
            }

            ventaSeleccionada = datos.venta;
            renglonesDevolucion = (datos.venta.items || []).map((item) => ({
                ...item,
                cantidadDevolver: 0,
                motivo: "producto_danado",
                motivoOtro: ""
            }));

            ocultarMensaje(msjErrorDev);
            mostrarPaso(2);
            renderizarDetallePaso2();
        } catch (error) {
            console.error("Error al seleccionar venta:", error);
            mostrarMensajeEnPantalla(
                bannerPaso1,
                "Error de conexión al cargar los productos de la venta",
                "error"
            );
        }
    }

    // Validación en tiempo real si se intenta cambiar la fecha manualmente
    inputFecha?.addEventListener("change", () => {
        const hoy = fechaHoyLocal();
        if (inputFecha.value && inputFecha.value !== hoy) {
            mostrarMensajeEnPantalla(
                bannerPaso1,
                "Solo se permiten devoluciones de compras realizadas el mismo día",
                "error"
            );
        } else {
            ocultarMensaje(bannerPaso1);
        }
    });

    // Eventos Paso 1
    formBuscar.addEventListener("submit", (e) => {
        e.preventDefault();
        ocultarMensaje(bannerPaso1);

        const hoy = fechaHoyLocal();
        if (inputFecha && inputFecha.value && inputFecha.value !== hoy) {
            mostrarMensajeEnPantalla(
                bannerPaso1,
                "Solo se permiten devoluciones de compras realizadas el mismo día",
                "error"
            );
            inputFecha.focus();
            return;
        }

        const valorFolio = inputFolio.value.trim();
        if (!valorFolio) {
            mostrarMensajeEnPantalla(
                bannerPaso1,
                "Ingresa un folio de venta para buscar, por ejemplo V-0042",
                "error"
            );
            inputFolio.focus();
            return;
        }

        const soloDigitos = valorFolio.replace(/\D/g, "");
        if (soloDigitos.length === 0 || soloDigitos.length > MAX_DIGITOS_FOLIO) {
            mostrarMensajeEnPantalla(
                bannerPaso1,
                "Escribe un folio válido de hasta 9 dígitos, por ejemplo V-0042",
                "error"
            );
            inputFolio.focus();
            return;
        }

        cargarVentas(1);
    });

    btnLimpiarBusqueda.addEventListener("click", () => {
        inputFolio.value = "";
        fijarFechaHoyEnFiltro();
        ocultarMensaje(bannerPaso1);
        cargarVentas(1);
        inputFolio.focus();
    });

    tbodyVentas.addEventListener("click", (e) => {
        const btnSel = e.target.closest(".btn-seleccionar");
        if (!btnSel) return;
        seleccionarVenta(btnSel.dataset.folio);
    });

    tbodyDetalle.addEventListener("click", (e) => {
        const btnMenos = e.target.closest(".btn-dev-menos");
        if (btnMenos) {
            const idx = Number(btnMenos.dataset.idx);
            const item = renglonesDevolucion[idx];
            if (item && item.cantidadDevolver > 0) {
                item.cantidadDevolver--;
                ocultarMensaje(msjErrorDev);
                renderizarDetallePaso2();
            }
            return;
        }

        const btnMas = e.target.closest(".btn-dev-mas");
        if (btnMas) {
            const idx = Number(btnMas.dataset.idx);
            const item = renglonesDevolucion[idx];
            if (!item) return;

            if (item.cantidadDevolver >= item.disponible) {
                mostrarMensajeEnPantalla(
                    msjErrorDev,
                    "La cantidad supera lo vendido menos las devoluciones anteriores",
                    "error"
                );
                return;
            }
            item.cantidadDevolver++;
            ocultarMensaje(msjErrorDev);
            renderizarDetallePaso2();
        }
    });

    tbodyDetalle.addEventListener("focusin", (e) => {
        const inpCant = e.target.closest(".inp-cant-dev");
        if (!inpCant) return;
        if (inpCant.value === "0") {
            inpCant.value = "";
        } else {
            inpCant.select();
        }
    });

    tbodyDetalle.addEventListener("keydown", (e) => {
        const inpCant = e.target.closest(".inp-cant-dev");
        if (inpCant) {
            bloquearTeclasNoEnteras(e, inpCant);
            return;
        }

        const inpOtro = e.target.closest(".inp-motivo-otro");
        if (!inpOtro) return;

        const teclasPermitidas = [
            "Backspace",
            "Delete",
            "Tab",
            "Escape",
            "Enter",
            "ArrowLeft",
            "ArrowRight",
            "ArrowUp",
            "ArrowDown",
            "Home",
            "End"
        ];
        if (e.ctrlKey || e.metaKey || e.altKey || teclasPermitidas.includes(e.key)) return;

        REGEX_MOTIVO_INVALIDO.lastIndex = 0;
        if (e.key.length === 1 && REGEX_MOTIVO_INVALIDO.test(e.key)) {
            REGEX_MOTIVO_INVALIDO.lastIndex = 0;
            e.preventDefault();
            mostrarMensajeEnPantalla(
                msjErrorDev,
                "El motivo no admite símbolos especiales",
                "error"
            );
            return;
        }
        REGEX_MOTIVO_INVALIDO.lastIndex = 0;

        const haySeleccion = inpOtro.selectionStart !== inpOtro.selectionEnd;
        if (e.key.length === 1 && !haySeleccion && inpOtro.value.length >= MAX_MOTIVO_OTRO) {
            e.preventDefault();
            mostrarMensajeEnPantalla(
                msjErrorDev,
                `El motivo no puede tener más de ${MAX_MOTIVO_OTRO} caracteres`,
                "error"
            );
        }
    });

    tbodyDetalle.addEventListener("focusout", (e) => {
        const inpCant = e.target.closest(".inp-cant-dev");
        if (!inpCant) return;
        const idx = Number(inpCant.dataset.idx);
        const item = renglonesDevolucion[idx];
        if (item) {
            inpCant.value = String(item.cantidadDevolver);
        }
    });

    tbodyDetalle.addEventListener("change", (e) => {
        const sel = e.target.closest(".sel-motivo-dev");
        if (!sel) return;
        const idx = Number(sel.dataset.idx);
        const item = renglonesDevolucion[idx];
        if (!item) return;

        item.motivo = sel.value;
        ocultarMensaje(msjErrorDev);
        renderizarDetallePaso2();

        if (sel.value === "otro") {
            const inputOtro = tbodyDetalle.querySelector(`.inp-motivo-otro[data-idx="${idx}"]`);
            if (inputOtro) inputOtro.focus();
        }
    });

    tbodyDetalle.addEventListener("input", (e) => {
        const inpCant = e.target.closest(".inp-cant-dev");
        if (inpCant) {
            const idx = Number(inpCant.dataset.idx);
            const item = renglonesDevolucion[idx];
            if (!item) return;

            let limpio = limpiarEnteroPositivo(inpCant.value);

            if (limpio !== "") {
                let numero = Number(limpio);
                if (numero > item.disponible) {
                    numero = item.disponible;
                    limpio = String(item.disponible);
                    mostrarMensajeEnPantalla(
                        msjErrorDev,
                        "La cantidad supera lo vendido menos las devoluciones anteriores",
                        "error"
                    );
                } else {
                    ocultarMensaje(msjErrorDev);
                }
                item.cantidadDevolver = numero;
            } else {
                item.cantidadDevolver = 0;
                ocultarMensaje(msjErrorDev);
            }

            inpCant.value = limpio;

            const celdaImporte = tbodyDetalle.querySelector(
                `.importe-ajustado-fila[data-idx="${idx}"]`
            );
            if (celdaImporte) {
                const importeFila = Number((item.cantidadDevolver * item.precio_unitario).toFixed(2));
                celdaImporte.textContent = `$${formatoMoneda.format(importeFila)}`;
            }

            actualizarTotalesPaso2();
            return;
        }

        const inp = e.target.closest(".inp-motivo-otro");
        if (!inp) return;
        const idx = Number(inp.dataset.idx);
        const item = renglonesDevolucion[idx];
        if (!item) return;

        const sinSimbolos = inp.value.replace(REGEX_MOTIVO_INVALIDO, "");
        if (sinSimbolos !== inp.value) {
            inp.value = sinSimbolos.slice(0, MAX_MOTIVO_OTRO);
            item.motivoOtro = inp.value;
            mostrarMensajeEnPantalla(
                msjErrorDev,
                "El motivo no admite símbolos especiales",
                "error"
            );
            return;
        }

        if (inp.value.length > MAX_MOTIVO_OTRO) {
            inp.value = inp.value.slice(0, MAX_MOTIVO_OTRO);
            item.motivoOtro = inp.value;
            mostrarMensajeEnPantalla(
                msjErrorDev,
                `El motivo no puede tener más de ${MAX_MOTIVO_OTRO} caracteres`,
                "error"
            );
            return;
        }

        item.motivoOtro = inp.value;
        ocultarMensaje(msjErrorDev);
    });

    btnCancelarDev.addEventListener("click", () => {
        mostrarPaso(1);
    });

    btnConfirmarDev.addEventListener("click", async () => {
        if (!ventaSeleccionada) return;

        const usuarioSesion = obtenerUsuarioSesion();
        if (!usuarioSesion || !usuarioSesion.id) {
            mostrarMensajeEnPantalla(
                msjErrorDev,
                "No se detectó la sesión del operador, inicia sesión nuevamente",
                "error"
            );
            setTimeout(() => window.location.replace("index.html"), 1200);
            return;
        }

        for (let i = 0; i < renglonesDevolucion.length; i++) {
            const r = renglonesDevolucion[i];
            if (r.cantidadDevolver > 0 && r.motivo === "otro") {
                const motivoLimpio = r.motivoOtro.trim();
                const inputOtro = tbodyDetalle.querySelector(`.inp-motivo-otro[data-idx="${i}"]`);

                if (!motivoLimpio) {
                    mostrarMensajeEnPantalla(
                        msjErrorDev,
                        `Escribe el motivo específico en el campo de texto para "${r.nombre}"`,
                        "error"
                    );
                    if (inputOtro) inputOtro.focus();
                    return;
                }

                if (motivoLimpio.length < MIN_MOTIVO_OTRO) {
                    mostrarMensajeEnPantalla(
                        msjErrorDev,
                        `El motivo para "${r.nombre}" debe tener al menos ${MIN_MOTIVO_OTRO} caracteres`,
                        "error"
                    );
                    if (inputOtro) inputOtro.focus();
                    return;
                }

                if (motivoLimpio.length > MAX_MOTIVO_OTRO) {
                    mostrarMensajeEnPantalla(
                        msjErrorDev,
                        `El motivo para "${r.nombre}" no puede tener más de ${MAX_MOTIVO_OTRO} caracteres`,
                        "error"
                    );
                    if (inputOtro) inputOtro.focus();
                    return;
                }

                if (!/[a-zA-ZáéíóúÁÉÍÓÚüÜñÑ]/.test(motivoLimpio)) {
                    mostrarMensajeEnPantalla(
                        msjErrorDev,
                        `El motivo para "${r.nombre}" debe incluir al menos una letra`,
                        "error"
                    );
                    if (inputOtro) inputOtro.focus();
                    return;
                }
            }
        }

        const itemsAEnviar = renglonesDevolucion
            .filter((r) => r.cantidadDevolver > 0)
            .map((r) => ({
                productoId: r.producto_id,
                nombre: r.nombre,
                cantidad: r.cantidadDevolver,
                motivo: r.motivo,
                motivoOtro: r.motivo === "otro" ? r.motivoOtro.trim() : ""
            }));

        if (itemsAEnviar.length === 0) {
            mostrarMensajeEnPantalla(
                msjErrorDev,
                "Aumenta la cantidad a devolver de al menos un producto",
                "error"
            );
            return;
        }

        try {
            btnConfirmarDev.disabled = true;
            btnConfirmarDev.textContent = "Registrando...";
            ocultarMensaje(msjErrorDev);

            const resp = await fetch("/api/devoluciones", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    ventaFolio: ventaSeleccionada.folio,
                    usuarioId: usuarioSesion.id,
                    items: itemsAEnviar
                })
            });
            const datos = await resp.json();

            if (!resp.ok || !datos.ok) {
                mostrarMensajeEnPantalla(
                    msjErrorDev,
                    datos.mensaje || "No se pudo registrar la devolución",
                    "error"
                );
                btnConfirmarDev.disabled = false;
                btnConfirmarDev.textContent = "Confirmar devolución";
                return;
            }

            window.ultimaDevolucionDolcetto = datos.devolucion;
            window.dispatchEvent(
                new CustomEvent("dolcetto:devolucion-completada", { detail: datos.devolucion })
            );

            btnConfirmarDev.textContent = "Confirmar devolución";
            mostrarPaso(1);
            await cargarVentas(1);

            mostrarMensajeEnPantalla(
                bannerPaso1,
                `Devolución ${datos.devolucion.folioFormateado} registrada (venta ${
                    datos.devolucion.ventaFolioFormateado
                }) por $${formatoMoneda.format(
                    datos.devolucion.total_devuelto
                )}. El stock fue reingresado al inventario`,
                "ok"
            );
        } catch (error) {
            console.error("Error al confirmar devolución:", error);
            mostrarMensajeEnPantalla(
                msjErrorDev,
                "Error de conexión al registrar la devolución",
                "error"
            );
            btnConfirmarDev.disabled = false;
            btnConfirmarDev.textContent = "Confirmar devolución";
        }
    });

    // Cargar listado inicial de ventas del día con productos disponibles
    mostrarPaso(1);
    cargarVentas(1);

    window.addEventListener("focus", () => {
        if (contenedorPaso2.style.display === "none") cargarVentas(paginaActual);
    });
});