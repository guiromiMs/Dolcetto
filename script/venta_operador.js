document.addEventListener("DOMContentLoaded", () => {
    const inputCodigo = document.getElementById("codigo");
    const inputBuscarNombre = document.getElementById("buscar-nombre");
    const inputContador = document.getElementById("contador");
    const btnSumar = document.getElementById("sumar");
    const btnRestar = document.getElementById("restar");

    const rejillaProductos = document.querySelector(".rejilla-productos");
    const panelVenta = document.querySelector(".panel-venta");
    const estadoVacio = panelVenta.querySelector(".estado-vacio");
    const resumenMontos = panelVenta.querySelector(".resumen-montos");
    const notaVenta = panelVenta.querySelector(".nota-venta");

    const filasMonto = resumenMontos.querySelectorAll(".fila-monto");
    const spanSubtotal = filasMonto[0].querySelectorAll("span")[1];
    const spanIvaEtiqueta = filasMonto[1].querySelectorAll("span")[0];
    const spanIva = filasMonto[1].querySelectorAll("span")[1];
    const strongTotal = resumenMontos.querySelector(".total-grande");

    const btnPagar = panelVenta.querySelector(".btn-pagar");
    const btnVaciar = panelVenta.querySelector(".btn-vaciar");

    const LIMITE_CODIGO_BARRAS = 20;
    const LIMITE_BUSCAR_NOMBRE = 60;
    const MAX_CANTIDAD = 10000;

    // Límites nativos en los campos de entrada
    inputCodigo.maxLength = LIMITE_CODIGO_BARRAS;
    inputBuscarNombre.maxLength = LIMITE_BUSCAR_NOMBRE;
    inputContador.maxLength = String(MAX_CANTIDAD).length;

    // Estilo integrado para que el input #contador conserve exactamente la apariencia del selector
    inputContador.style.width = "3.4rem";
    inputContador.style.border = "none";
    inputContador.style.background = "transparent";
    inputContador.style.textAlign = "center";
    inputContador.style.font = "inherit";
    inputContador.style.fontWeight = "600";
    inputContador.style.color = "inherit";
    inputContador.style.outline = "none";
    inputContador.style.padding = "0";

    // Banner de mensajes integrado dentro de "Venta actual"
    const bannerVenta = document.createElement("p");
    bannerVenta.id = "msj_venta_operador";
    bannerVenta.setAttribute("role", "alert");
    bannerVenta.style.display = "none";
    bannerVenta.style.marginTop = "0.75rem";
    bannerVenta.style.padding = "0.65rem 0.85rem";
    bannerVenta.style.borderRadius = "10px";
    bannerVenta.style.fontSize = "0.88rem";
    bannerVenta.style.fontWeight = "500";
    panelVenta.appendChild(bannerVenta);

    // Contenedor dinámico para la lista de artículos del carrito dentro de "Venta actual"
    const listaCarrito = document.createElement("div");
    listaCarrito.id = "lista-carrito-venta";
    listaCarrito.style.display = "none";
    listaCarrito.style.flexDirection = "column";
    listaCarrito.style.gap = "0.65rem";
    listaCarrito.style.maxHeight = "300px";
    listaCarrito.style.overflowY = "auto";
    listaCarrito.style.margin = "0.75rem 0";
    panelVenta.insertBefore(listaCarrito, resumenMontos);

    let catalogoProductos = [];
    let carrito = [];
    let cantidadSelector = 0;
    let timerBusqueda = null;
    let timerBanner = null;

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

    function limpiarCodigoSinSignos(valor) {
        return String(valor ?? "")
            .replace(/[^A-Za-z0-9]/g, "")
            .slice(0, LIMITE_CODIGO_BARRAS);
    }

    // Permite letras, números, espacios, apóstrofe (') y paréntesis ()
    function limpiarNombrePermitido(valor) {
        return String(valor ?? "")
            .replace(/[^A-Za-zÁÉÍÓÚáéíóúÑñÜü0-9\s'()]/g, "")
            .slice(0, LIMITE_BUSCAR_NOMBRE);
    }

    function mostrarAvisoVenta(texto, tipo = "error") {
        clearTimeout(timerBanner);
        bannerVenta.textContent = texto;
        bannerVenta.style.display = "block";

        if (tipo === "ok") {
            bannerVenta.style.color = "#067647";
            bannerVenta.style.backgroundColor = "#ecfdf3";
            bannerVenta.style.border = "1px solid #abefc6";
        } else {
            bannerVenta.style.color = "#b42318";
            bannerVenta.style.backgroundColor = "#fef3f2";
            bannerVenta.style.border = "1px solid #fecdca";
        }

        timerBanner = setTimeout(() => {
            bannerVenta.style.display = "none";
            bannerVenta.textContent = "";
        }, 5000);
    }

    function ocultarAvisoVenta() {
        clearTimeout(timerBanner);
        bannerVenta.style.display = "none";
        bannerVenta.textContent = "";
    }

    function obtenerUsuarioSesion() {
        try {
            return JSON.parse(sessionStorage.getItem("usuario"));
        } catch (e) {
            return null;
        }
    }

    // Bloquea teclas no numéricas, cero inicial y cualquier dígito que exceda 10,000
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
            return;
        }

        const inicio = input.selectionStart ?? input.value.length;
        const fin = input.selectionEnd ?? input.value.length;
        const nuevoTexto =
            input.value.slice(0, inicio) + evento.key + input.value.slice(fin);
        if (Number(nuevoTexto) > MAX_CANTIDAD) {
            evento.preventDefault();
        }
    }

    function limpiarEnteroPositivo(valor) {
        const soloDigitos = String(valor ?? "").replace(/\D/g, "").replace(/^0+/, "");
        if (!soloDigitos) return "";
        return String(Math.min(MAX_CANTIDAD, Number(soloDigitos)));
    }

    function actualizarContadorVisual(valor) {
        cantidadSelector = Math.min(MAX_CANTIDAD, Math.max(0, Math.floor(Number(valor) || 0)));
        inputContador.value = String(cantidadSelector);
    }

    inputContador.addEventListener("focus", () => {
        if (inputContador.value === "0") {
            inputContador.value = "";
        } else {
            inputContador.select();
        }
    });

    inputContador.addEventListener("keydown", (e) => {
        bloquearTeclasNoEnteras(e, inputContador);
    });

    inputContador.addEventListener("input", () => {
        const limpio = limpiarEnteroPositivo(inputContador.value);
        inputContador.value = limpio;
        cantidadSelector = limpio ? Number(limpio) : 0;
    });

    inputContador.addEventListener("blur", () => {
        const limpio = limpiarEnteroPositivo(inputContador.value);
        actualizarContadorVisual(limpio ? Number(limpio) : 0);
    });

    btnSumar.addEventListener("click", () => {
        if (cantidadSelector < MAX_CANTIDAD) {
            actualizarContadorVisual(cantidadSelector + 1);
        }
    });

    btnRestar.addEventListener("click", () => {
        if (cantidadSelector > 0) {
            actualizarContadorVisual(cantidadSelector - 1);
        }
    });

    function obtenerCantidadParaAgregar() {
        return cantidadSelector > 0 ? cantidadSelector : 1;
    }

    function agregarProductoAlCarrito(producto, cantidadSolicitada) {
        if (!producto) return;

        if (producto.cantidad <= 0) {
            mostrarAvisoVenta(`El producto "${producto.nombre}" no tiene existencias disponibles`, "error");
            return;
        }

        const existente = carrito.find((item) => item.id === producto.id);
        const cantidadActualEnCarrito = existente ? existente.cantidad : 0;
        const nuevaCantidadTotal = cantidadActualEnCarrito + cantidadSolicitada;

        if (nuevaCantidadTotal > MAX_CANTIDAD) {
            mostrarAvisoVenta(
                `La cantidad máxima permitida por producto es ${MAX_CANTIDAD.toLocaleString("es-MX")} unidades`,
                "error"
            );
            return;
        }

        if (nuevaCantidadTotal > producto.cantidad) {
            mostrarAvisoVenta(
                `Stock insuficiente para "${producto.nombre}". Solo hay ${producto.cantidad} disponibles`,
                "error"
            );
            return;
        }

        ocultarAvisoVenta();

        if (existente) {
            existente.cantidad = nuevaCantidadTotal;
            existente.stockMax = producto.cantidad;
        } else {
            carrito.push({
                id: producto.id,
                codigo_consulta: producto.codigo_consulta,
                nombre: producto.nombre,
                precio: Number(producto.precio),
                stockMax: producto.cantidad,
                cantidad: cantidadSolicitada
            });
        }

        actualizarContadorVisual(0);
        renderizarCarrito();
    }

    function cambiarCantidadItemCarrito(productoId, delta) {
        const indice = carrito.findIndex((item) => item.id === productoId);
        if (indice === -1) return;

        const item = carrito[indice];
        const nuevaCantidad = item.cantidad + delta;

        if (nuevaCantidad <= 0) {
            carrito.splice(indice, 1);
            ocultarAvisoVenta();
        } else if (nuevaCantidad > MAX_CANTIDAD) {
            return;
        } else if (nuevaCantidad > item.stockMax) {
            mostrarAvisoVenta(`Solo hay ${item.stockMax} piezas disponibles de "${item.nombre}".`, "error");
            return;
        } else {
            item.cantidad = nuevaCantidad;
            ocultarAvisoVenta();
        }

        renderizarCarrito();
    }

    function actualizarTotalesCarrito() {
        let total = 0;

        carrito.forEach((item) => {
            const importe = Number((item.precio * item.cantidad).toFixed(2));
            total = Number((total + importe).toFixed(2));

            const spanImporteFila = listaCarrito.querySelector(
                `.importe-item-carrito[data-id="${item.id}"]`
            );
            if (spanImporteFila) {
                spanImporteFila.textContent = `$${formatoMoneda.format(importe)}`;
            }
        });

        const subtotal = Number((total / 1.16).toFixed(2));
        const iva = Number((total - subtotal).toFixed(2));
        const totalTexto = `$${formatoMoneda.format(total)}`;

        spanSubtotal.textContent = `$${formatoMoneda.format(subtotal)}`;
        spanIvaEtiqueta.textContent = "IVA (16%)";
        spanIva.textContent = `$${formatoMoneda.format(iva)}`;
        strongTotal.textContent = totalTexto;
        btnPagar.textContent = `Pagar ${totalTexto}`;
        btnPagar.disabled = false;
        btnVaciar.disabled = false;
    }

    function renderizarCarrito() {
        if (carrito.length === 0) {
            estadoVacio.style.display = "";
            listaCarrito.style.display = "none";
            listaCarrito.innerHTML = "";
            notaVenta.style.display = "";

            spanSubtotal.textContent = "$0.00";
            spanIvaEtiqueta.textContent = "IVA (16%)";
            spanIva.textContent = "$0.00";
            strongTotal.textContent = "$0.00";
            btnPagar.textContent = "Pagar $0.00";
            btnPagar.disabled = false;
            btnVaciar.disabled = false;
            return;
        }

        estadoVacio.style.display = "none";
        notaVenta.style.display = "none";
        listaCarrito.style.display = "flex";
        listaCarrito.innerHTML = "";

        carrito.forEach((item) => {
            const importe = Number((item.precio * item.cantidad).toFixed(2));

            const fila = document.createElement("div");
            fila.style.display = "flex";
            fila.style.justifyContent = "space-between";
            fila.style.alignItems = "center";
            fila.style.gap = "0.5rem";
            fila.style.padding = "0.55rem 0.65rem";
            fila.style.borderRadius = "10px";
            fila.style.background = "#fdf8f6";
            fila.style.border = "1px solid #eedad5";

            fila.innerHTML = `
                <div style="min-width: 0; flex: 1;">
                    <div style="font-weight: 600; font-size: 0.92rem; color: #3a1f1d; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                        ${escaparHTML(item.nombre)}
                    </div>
                    <div style="font-size: 0.8rem; color: #7b5e5b;">
                        $${formatoMoneda.format(item.precio)} c/u · <strong class="importe-item-carrito" data-id="${item.id}">$${formatoMoneda.format(importe)}</strong>
                    </div>
                </div>
                <div style="display: flex; align-items: center; gap: 0.35rem;">
                    <button type="button" class="btn-item-menos" data-id="${item.id}" style="width: 26px; height: 26px; border-radius: 6px; border: 1px solid #d9b8b2; background: #fff; cursor: pointer; font-weight: 700;">−</button>
                    <input
                        type="text"
                        class="input-item-cantidad"
                        data-id="${item.id}"
                        inputmode="numeric"
                        pattern="[0-9]*"
                        maxlength="5"
                        value="${item.cantidad}"
                        aria-label="Cantidad de ${escaparHTML(item.nombre)}"
                        autocomplete="off"
                        style="width: 44px; height: 26px; text-align: center; font-weight: 600; font-size: 0.9rem; border: 1px solid #d9b8b2; border-radius: 6px; background: #fff; color: #3a1f1d; padding: 0 2px;"
                    />
                    <button type="button" class="btn-item-mas" data-id="${item.id}" style="width: 26px; height: 26px; border-radius: 6px; border: 1px solid #d9b8b2; background: #fff; cursor: pointer; font-weight: 700;">+</button>
                </div>
            `;
            listaCarrito.appendChild(fila);
        });

        actualizarTotalesCarrito();
    }

    listaCarrito.addEventListener("click", (e) => {
        const btnMenos = e.target.closest(".btn-item-menos");
        if (btnMenos) {
            cambiarCantidadItemCarrito(Number(btnMenos.dataset.id), -1);
            return;
        }
        const btnMas = e.target.closest(".btn-item-mas");
        if (btnMas) {
            cambiarCantidadItemCarrito(Number(btnMas.dataset.id), 1);
        }
    });

    listaCarrito.addEventListener("focusin", (e) => {
        const inputCant = e.target.closest(".input-item-cantidad");
        if (inputCant) {
            inputCant.select();
        }
    });

    listaCarrito.addEventListener("keydown", (e) => {
        const inputCant = e.target.closest(".input-item-cantidad");
        if (!inputCant) return;
        bloquearTeclasNoEnteras(e, inputCant);
    });

    listaCarrito.addEventListener("input", (e) => {
        const inputCant = e.target.closest(".input-item-cantidad");
        if (!inputCant) return;

        const productoId = Number(inputCant.dataset.id);
        const item = carrito.find((prod) => prod.id === productoId);
        if (!item) return;

        let limpio = limpiarEnteroPositivo(inputCant.value);

        if (limpio !== "") {
            let numero = Number(limpio);
            const limitePermitido = Math.min(item.stockMax, MAX_CANTIDAD);
            if (numero > limitePermitido) {
                numero = limitePermitido;
                limpio = String(limitePermitido);
                if (item.stockMax < MAX_CANTIDAD) {
                    mostrarAvisoVenta(
                        `Solo hay ${item.stockMax} piezas disponibles de "${item.nombre}".`,
                        "error"
                    );
                }
            } else {
                ocultarAvisoVenta();
            }
            item.cantidad = numero;
            actualizarTotalesCarrito();
        }

        inputCant.value = limpio;
    });

    listaCarrito.addEventListener("focusout", (e) => {
        const inputCant = e.target.closest(".input-item-cantidad");
        if (!inputCant) return;
        renderizarCarrito();
    });

    function renderizarProductos(productos) {
        rejillaProductos.innerHTML = "";

        if (!productos || productos.length === 0) {
            rejillaProductos.innerHTML = `
                <p style="grid-column: 1 / -1; text-align: center; padding: 1.5rem; color: #7b5e5b;">
                    No se encontraron productos activos.
                </p>
            `;
            return;
        }

        productos.forEach((prod) => {
            const card = document.createElement("article");
            card.className = "tarjeta-producto";
            card.dataset.id = String(prod.id);
            card.style.cursor = prod.cantidad > 0 ? "pointer" : "not-allowed";
            if (prod.cantidad <= 0) {
                card.style.opacity = "0.55";
            }

            const srcImagen = prod.tieneImagen
                ? `/api/productos/${prod.id}/imagen`
                : "imagenes/logo-dolcetto-md.svg";

            card.innerHTML = `
                <div class="foto-producto">
                    <img src="${srcImagen}" alt="${escaparHTML(prod.nombre)}" onerror="this.src='imagenes/logo-dolcetto-md.svg'" />
                </div>
                <span class="codigo-prod">(${escaparHTML(prod.codigo_consulta)})</span>
                <h3>${escaparHTML(prod.nombre)}</h3>
                <p class="stock">${prod.cantidad} disponibles</p>
                <strong class="precio">$${formatoMoneda.format(Number(prod.precio || 0))}</strong>
            `;

            card.addEventListener("click", () => {
                const cant = obtenerCantidadParaAgregar();
                agregarProductoAlCarrito(prod, cant);
                inputCodigo.focus();
            });

            rejillaProductos.appendChild(card);
        });
    }

    async function cargarProductos(filtroNombre = "") {
        try {
            const url = filtroNombre
                ? `/api/venta-operador/productos?q=${encodeURIComponent(filtroNombre)}`
                : "/api/venta-operador/productos";

            const resp = await fetch(url);
            const datos = await resp.json();

            if (!resp.ok || !datos.ok) {
                throw new Error(datos.mensaje || "Error al cargar catálogo");
            }

            catalogoProductos = datos.productos || [];
            carrito.forEach((item) => {
                const prodActualizado = catalogoProductos.find((p) => p.id === item.id);
                if (prodActualizado) {
                    item.stockMax = prodActualizado.cantidad;
                }
            });
            renderizarProductos(catalogoProductos);
        } catch (error) {
            console.error("Error al cargar productos:", error);
            rejillaProductos.innerHTML = `
                <p style="grid-column: 1 / -1; text-align: center; padding: 1.5rem; color: #b42318;">
                    No se pudieron cargar los productos desde la base de datos
                </p>
            `;
        }
    }

    // Bloqueo de signos y límite de 20 caracteres en Código de barras
    inputCodigo.addEventListener("input", () => {
        const limpio = limpiarCodigoSinSignos(inputCodigo.value);
        if (inputCodigo.value !== limpio) {
            inputCodigo.value = limpio;
        }
    });

    // Lectura con escáner de código de barras / QR
    inputCodigo.addEventListener("keydown", async (e) => {
        if (e.key !== "Enter") return;
        e.preventDefault();

        const codigoEscaneado = limpiarCodigoSinSignos(inputCodigo.value);
        if (!codigoEscaneado) return;

        inputCodigo.value = "";
        const cant = obtenerCantidadParaAgregar();

        const enMemoria = catalogoProductos.find(
            (p) => p.codigo_consulta.toLowerCase() === codigoEscaneado.toLowerCase()
        );
        if (enMemoria) {
            agregarProductoAlCarrito(enMemoria, cant);
            inputCodigo.focus();
            return;
        }

        try {
            const resp = await fetch(
                `/api/venta-operador/codigo/${encodeURIComponent(codigoEscaneado)}`
            );
            const datos = await resp.json();

            if (!resp.ok || !datos.ok) {
                mostrarAvisoVenta(
                    datos.mensaje || `No se encontró el código "${codigoEscaneado}"`,
                    "error"
                );
                inputCodigo.focus();
                return;
            }

            agregarProductoAlCarrito(datos.producto, cant);
        } catch (error) {
            console.error("Error al escanear código:", error);
            mostrarAvisoVenta("No se pudo consultar el código escaneado", "error");
        } finally {
            inputCodigo.focus();
        }
    });

    // Bloqueo de signos (excepto ' y ()) y límite de 60 caracteres en Buscar por nombre
    inputBuscarNombre.addEventListener("input", () => {
        const limpio = limpiarNombrePermitido(inputBuscarNombre.value);
        if (inputBuscarNombre.value !== limpio) {
            inputBuscarNombre.value = limpio;
        }

        clearTimeout(timerBusqueda);
        timerBusqueda = setTimeout(() => {
            cargarProductos(limpio.trim());
        }, 180);
    });

    // Vaciar carrito
    btnVaciar.addEventListener("click", () => {
        if (carrito.length === 0) {
            mostrarAvisoVenta("No hay productos en la venta actual para vaciar.", "error");
            inputCodigo.focus();
            return;
        }
        carrito = [];
        actualizarContadorVisual(0);
        ocultarAvisoVenta();
        renderizarCarrito();
        inputCodigo.focus();
    });

    // Cobrar y guardar venta en SQLite
    btnPagar.addEventListener("click", async () => {
        if (carrito.length === 0) {
            mostrarAvisoVenta("Seleccione al menos un producto para realizar la venta.", "error");
            inputCodigo.focus();
            return;
        }

        const usuarioSesion = obtenerUsuarioSesion();
        if (!usuarioSesion || !usuarioSesion.id) {
            mostrarAvisoVenta(
                "No se detectó la sesión del operador. Inicia sesión nuevamente",
                "error"
            );
            setTimeout(() => window.location.replace("index.html"), 1200);
            return;
        }

        const payload = {
            usuarioId: usuarioSesion.id,
            items: carrito.map((item) => ({
                productoId: item.id,
                cantidad: item.cantidad
            }))
        };

        try {
            btnPagar.disabled = true;
            btnPagar.textContent = "Registrando venta...";
            ocultarAvisoVenta();

            const resp = await fetch("/api/venta-operador/cobrar", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });
            const datos = await resp.json();

            if (!resp.ok || !datos.ok) {
                mostrarAvisoVenta(datos.mensaje || "No se pudo registrar la venta", "error");
                renderizarCarrito();
                return;
            }

            window.ultimaVentaDolcetto = datos.venta;
            window.dispatchEvent(
                new CustomEvent("dolcetto:venta-completada", { detail: datos.venta })
            );

            carrito = [];
            actualizarContadorVisual(0);
            renderizarCarrito();
            await cargarProductos(limpiarNombrePermitido(inputBuscarNombre.value).trim());

            mostrarAvisoVenta(
                `Venta ${datos.venta.folioFormateado} registrada por $${formatoMoneda.format(
                    datos.venta.total
                )}`,
                "ok"
            );
            inputCodigo.focus();
        } catch (error) {
            console.error("Error al cobrar venta:", error);
            mostrarAvisoVenta("Error de conexión al intentar registrar la venta", "error");
            renderizarCarrito();
        }
    });

    // Inicializar vista
    renderizarCarrito();
    cargarProductos().then(() => {
        inputCodigo.focus();
    });

    window.addEventListener("focus", () =>
        cargarProductos(limpiarNombrePermitido(inputBuscarNombre.value).trim())
    );
});