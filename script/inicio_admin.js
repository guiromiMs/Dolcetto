document.addEventListener("DOMContentLoaded", () => { //Garantiza que el codigo jale solo cuando toda la estructura HTML ya existe en memoria
    //<span> de las tarjetas superiores de las lineas 49, 56, 63, 70 de inicio_admin.html  
    const spanVentasHoy = document.getElementById("ventas_hoy");
    const spanTicketsEmitidos = document.getElementById("tickets_emitidos");
    const spanProductosActivos = document.getElementById("productos_activos");
    const spanAlertasStock = document.getElementById("alertas_stock");

    //<tbody> de las tablas (cuerpo_movimientos y cuerpo_inv_bajo) en lineas 97 y 130 del inicio_admin.html 
    const tbodyMovimientos = document.getElementById("cuerpo_movimientos");
    const tbodyInvBajo = document.getElementById("cuerpo_inv_bajo");

    // Crea el pie de tabla de Inventario bajo igual que en Reportes: "Mostrando 1–10 de X" y paginación a la derecha
    const contenedorTablaInv = tbodyInvBajo
        ? (tbodyInvBajo.closest(".tabla_scroll") || tbodyInvBajo.closest("table"))
        : null;

    let spanConteoInvBajo = null;
    let navPaginacionInvBajo = null;

    if (contenedorTablaInv && contenedorTablaInv.parentNode) {
        const pieTablaInv = document.createElement("div");
        pieTablaInv.className = "pie_tabla";

        spanConteoInvBajo = document.createElement("span");
        spanConteoInvBajo.textContent = "Mostrando 0–0 de 0";

        navPaginacionInvBajo = document.createElement("nav");
        navPaginacionInvBajo.className = "paginacion";
        navPaginacionInvBajo.id = "paginacion_inv_bajo";
        navPaginacionInvBajo.setAttribute("aria-label", "Paginación de inventario bajo");

        pieTablaInv.appendChild(spanConteoInvBajo);
        pieTablaInv.appendChild(navPaginacionInvBajo);
        contenedorTablaInv.insertAdjacentElement("afterend", pieTablaInv);
    }

    // Banner global arriba de las tarjetas para avisar si falla la conexión con SQLite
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

    //cuantas filas mostrar al inicio y a partir de cuantas piezas se considera stock bajo
    const LIMITE_MOVIMIENTOS_INICIAL = 5;
    const UMBRAL_STOCK_BAJO = 10;
    const POR_PAGINA_INV_BAJO = 10;
    
    //Guardan en memoria la lista completa que llega del servidor y controlan paginación/expansión
    let todosLosMovimientos = [];
    let mostrandoTodosMovimientos = false;
    let todoInventarioBajo = [];
    let paginaInvBajoActual = 1;

    //Intl.NumberFormat("es-MX") para convertir numeros como 8000 en formato 8,000.00
    const formatoMoneda = new Intl.NumberFormat("es-MX", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

    //toma un texto (prefijo) y un numero,los une con un - asegurandose de que el numero siempre tenga al menos 4 digitos V-0004
    function formatearFolio(prefijo, numero) {
        return `${prefijo}-${String(numero).padStart(4, "0")}`;//4 es la cantidad de digitos que debe tener si no lo tiene rellena con 0
    }

    /*pone el color CSS, chip_ok verde para Venta,
    chip_info azul para Compra, chip_bajo rojo para Devolución */
    function obtenerClaseChipTipo(tipo) {
        if (tipo === "Venta") return "chip_ok";
        if (tipo === "Compra") return "chip_info";
        return "chip_bajo";
    }

    //construyen la URL a donde lleva la flecha › de cada fila ya sea compra, venta o devolucion
    function obtenerEnlaceMovimiento(mov, folioTexto) {
        if (mov.tipo === "Venta") {
            return `historial_ventas.html?folio=${encodeURIComponent(folioTexto)}`;
        }
        if (mov.tipo === "Compra") {
            return `compra_historial.html?folio=${encodeURIComponent(folioTexto)}`;
        }
        return `devolucion_historial.html?folio=${encodeURIComponent(folioTexto)}`;
    }

    //Sobrescribe el .textContent de los 4 <span> superiores con los totales reales
    function renderizarIndicadores(indicadores) {
        spanVentasHoy.textContent = formatoMoneda.format(Number(indicadores.ventasHoy || 0));
        spanTicketsEmitidos.textContent = Number(indicadores.ticketsEmitidos || 0);
        spanProductosActivos.textContent = Number(indicadores.productosActivos || 0);
        spanAlertasStock.textContent = Number(indicadores.alertasStock || 0);
    }

    function renderizarPaginacionInvBajo(totalRegistros, totalPaginas, desde, hasta) {
        if (spanConteoInvBajo) {
            spanConteoInvBajo.textContent = `Mostrando ${desde}–${hasta} de ${totalRegistros}`;
        }

        if (!navPaginacionInvBajo) return;
        navPaginacionInvBajo.innerHTML = "";

        const btnAnterior = document.createElement("a");
        btnAnterior.className = "pag_boton";
        btnAnterior.href = "#";
        btnAnterior.setAttribute("aria-label", "Página anterior");
        btnAnterior.textContent = "‹";
        if (paginaInvBajoActual <= 1) {
            btnAnterior.setAttribute("aria-disabled", "true");
            btnAnterior.tabIndex = -1;
            btnAnterior.style.opacity = "0.45";
            btnAnterior.style.pointerEvents = "none";
        }
        btnAnterior.addEventListener("click", (e) => {
            e.preventDefault();
            if (paginaInvBajoActual > 1) {
                paginaInvBajoActual -= 1;
                renderizarInventarioBajo();
            }
        });
        navPaginacionInvBajo.appendChild(btnAnterior);

        let paginas = [];
        if (totalPaginas <= 7) {
            paginas = Array.from({ length: totalPaginas }, (_, idx) => idx + 1);
        } else {
            const inicio = Math.max(1, Math.min(paginaInvBajoActual - 2, totalPaginas - 4));
            paginas = Array.from({ length: 5 }, (_, idx) => inicio + idx);
        }

        paginas.forEach((numero) => {
            if (numero === paginaInvBajoActual) {
                const spanActual = document.createElement("span");
                spanActual.className = "pag_actual";
                spanActual.setAttribute("aria-current", "page");
                spanActual.textContent = String(numero);
                navPaginacionInvBajo.appendChild(spanActual);
            } else {
                const enlacePagina = document.createElement("a");
                enlacePagina.className = "pag_boton";
                enlacePagina.href = "#";
                enlacePagina.textContent = String(numero);
                enlacePagina.addEventListener("click", (e) => {
                    e.preventDefault();
                    paginaInvBajoActual = numero;
                    renderizarInventarioBajo();
                });
                navPaginacionInvBajo.appendChild(enlacePagina);
            }
        });

        const btnSiguiente = document.createElement("a");
        btnSiguiente.className = "pag_boton";
        btnSiguiente.href = "#";
        btnSiguiente.setAttribute("aria-label", "Página siguiente");
        btnSiguiente.textContent = "›";
        if (paginaInvBajoActual >= totalPaginas) {
            btnSiguiente.setAttribute("aria-disabled", "true");
            btnSiguiente.tabIndex = -1;
            btnSiguiente.style.opacity = "0.45";
            btnSiguiente.style.pointerEvents = "none";
        }
        btnSiguiente.addEventListener("click", (e) => {
            e.preventDefault();
            if (paginaInvBajoActual < totalPaginas) {
                paginaInvBajoActual += 1;
                renderizarInventarioBajo();
            }
        });
        navPaginacionInvBajo.appendChild(btnSiguiente);
    }

    function renderizarInventarioBajo() {
        tbodyInvBajo.innerHTML = "";//Limpia el <tbody> 
        const totalRegistros = todoInventarioBajo.length;

        if (totalRegistros === 0) { //Si el arreglo esta vacio, pinta una fila avisando que no hay stock bajo;
            paginaInvBajoActual = 1;
            tbodyInvBajo.innerHTML = `
                <tr>
                    <td colspan="4" style="text-align: center; padding: 1.25rem;">
                        No hay productos con stock bajo en este momento.
                    </td>
                </tr>
            `;
            renderizarPaginacionInvBajo(0, 1, 0, 0);
            return;
        }

        const totalPaginas = Math.max(1, Math.ceil(totalRegistros / POR_PAGINA_INV_BAJO));
        if (paginaInvBajoActual > totalPaginas) {
            paginaInvBajoActual = totalPaginas;
        }
        if (paginaInvBajoActual < 1) {
            paginaInvBajoActual = 1;
        }

        const inicio = (paginaInvBajoActual - 1) * POR_PAGINA_INV_BAJO;
        const listaPagina = todoInventarioBajo.slice(inicio, inicio + POR_PAGINA_INV_BAJO);
        const desde = inicio + 1;
        const hasta = inicio + listaPagina.length;

        //si hay productos, recorre la página actual, crea un <tr> por cada uno y arma el enlace compra.html?codigo=...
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

        renderizarPaginacionInvBajo(totalRegistros, totalPaginas, desde, hasta);
    }


    function renderizarMovimientos() {
        tbodyMovimientos.innerHTML = "";//limpia la tabla

        /*Valida si hay datos Si la base de datos devuelve un arreglo vacío, inserta una única fila centrada (colspan="6") 
        con el mensaje y detiene la función con return */
        if (todosLosMovimientos.length === 0) {
            tbodyMovimientos.innerHTML = `
                <tr>
                    <td colspan="6" style="text-align: center; padding: 1.25rem;">
                        Aún no hay movimientos registrados en la base de datos.
                    </td>
                </tr>
            `;
            return;
        }

        /*si no esta vacío el arreglo decide cuantos mostrar 
        Usa un operador ternario (? :): si mostrandoTodosMovimientos es true, toma todo el arreglo; 
        si es false, usa .slice(0, 5) para recortar solo los primeros 5*/
        const listaVisible = mostrandoTodosMovimientos
            ? todosLosMovimientos
            : todosLosMovimientos.slice(0, LIMITE_MOVIMIENTOS_INICIAL);

        /*activa el scroll
        Busca el contenedor padre .tabla_scroll con .closest() y, si está expandido, le aplica altura máxima (340px) 
        y overflowY = "auto" para que aparezca una barra de desplazamiento vertical*/
        const contenedorScroll = tbodyMovimientos.closest(".tabla_scroll");
        if (contenedorScroll) {
            contenedorScroll.style.maxHeight = mostrandoTodosMovimientos ? "340px" : "";
            contenedorScroll.style.overflowY = mostrandoTodosMovimientos ? "auto" : "";
        }

        /*Por cada movimiento (mov), crea una etiqueta <tr> en memoria (document.createElement("tr"))*/
        listaVisible.forEach((mov) => {
            const tr = document.createElement("tr");
            const folioTexto = formatearFolio(mov.prefijo, mov.folio);//regresa el folio ej V-0004
            const claseChip = obtenerClaseChipTipo(mov.tipo);//regresa  si es compra, venta o devolucion
            const urlDestino = obtenerEnlaceMovimiento(mov, folioTexto);//Decide a que página HTML debe mandar el enlace › de esa fila

            /*Rellena las 6 celdas <td> con innerHTML respetando las clases CSS exactas del HTML (col_folio, col_tipo, col_usuario, col_fecha, col_total, col_accion) y las pega dentro del <tbody> con appendChild(tr). */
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

        //Agrega el botón "Ver más / Mostrar menos"
        if (todosLosMovimientos.length > LIMITE_MOVIMIENTOS_INICIAL) {
            const trToggle = document.createElement("tr");
            const restantes = todosLosMovimientos.length - LIMITE_MOVIMIENTOS_INICIAL;

            trToggle.innerHTML = `
                <td colspan="6" style="text-align: center; padding: 0.75rem;">
                    <button type="button" id="btn_toggle_movimientos" class="enlace" style="background: none; border: none; cursor: pointer; font: inherit;">
                        ${mostrandoTodosMovimientos
                            ? "Mostrar solo los 5 más recientes ▲"
                            : `Deslizar / ver ${restantes} movimientos más ▼`}
                    </button>
                </td>
            `;
            tbodyMovimientos.appendChild(trToggle);

            document.getElementById("btn_toggle_movimientos").addEventListener("click", () => {
                mostrandoTodosMovimientos = !mostrandoTodosMovimientos;
                renderizarMovimientos();
            });
        }
    }

    //Función asíncrona permite usar "await" para esperar la respuesta del servidor sin congelar la pagina
    async function inicializarInicio() {
        try {
            //Envía una petición HTTP GET al servidor pasando el umbral (10) como parámetro en la URL
            const respuesta = await fetch(`/api/inicio?umbral=${UMBRAL_STOCK_BAJO}`, { cache: "no-store" }); /*peticion HTTP para el server */
            // Convierte el cuerpo de la respuesta (que viene en texto JSON) a un objeto usable en JavaScript
            const datos = await respuesta.json();

            if (!respuesta.ok || !datos.ok) {
                throw new Error(datos.mensaje || "Error al consultar el servidor.");
            }

            ocultarErrorInicio();
            //Dibuja los 4 números de las tarjetas superiores (ventas hoy, tickets, productos activos, alertas)
            renderizarIndicadores(datos.indicadores);
            //Guarda el arreglo de movimientos en la variable global (si viene vacío, usa [] para evitar errores)
            todosLosMovimientos = datos.movimientos || [];
            //Dibuja las filas de la tabla "Movimientos recientes" usando todosLosMovimientos
            renderizarMovimientos();
            //Guarda y pagina en tiempo real la tabla "Inventario bajo"
            todoInventarioBajo = datos.inventarioBajo || [];
            renderizarInventarioBajo();
        } catch (error) {
            console.error("Error al inicializar inicio_admin:", error);
            mostrarErrorInicio("No se pudieron cargar los indicadores desde la base de datos. Verifica la conexión con el servidor.");
            // Pinta una fila de error en rojo dentro de la tabla de movimientos
            tbodyMovimientos.innerHTML = `
                <tr>
                    <td colspan="6" style="text-align: center; padding: 1.25rem; color: #b42318;">
                        No se pudieron cargar los movimientos desde la base de datos.
                    </td>
                </tr>
            `;
            // Pinta una fila de error en rojo dentro de la tabla de inventario bajo
            tbodyInvBajo.innerHTML = `
                <tr>
                    <td colspan="4" style="text-align: center; padding: 1.25rem; color: #b42318;">
                        No se pudo cargar el inventario bajo.
                    </td>
                </tr>
            `;
            renderizarPaginacionInvBajo(0, 1, 0, 0);
        }
    }

    inicializarInicio();
    /* si el administrador estaba viendo la pestaña de Productos o Venta, registra algo nuevo y luego regresa a la pestaña de Inicio,
    En ese instante vuelve a llamar a inicializarInicio automaticamente para actualizar los totales y las tablas sin tener que presionar F5 */
    window.addEventListener("focus", inicializarInicio);
});