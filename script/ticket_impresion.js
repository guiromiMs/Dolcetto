(() => {
    const CONFIG_NEGOCIO = {
        nombre: "DOLCETTO",
        logo: "imagenes/logo-dolcetto-md.svg",
        domicilio: "Av. Principal #120, Col. Centro",
        telefono: "669 123 4567",
        rfc: "DOL260101ABC",
        mensajePie: "¡Gracias por su preferencia!",
        politicaDevolucion: "Solo se permiten devoluciones de compras realizadas el mismo día."
    };

    const formatoMoneda = new Intl.NumberFormat("es-MX", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

    function escaparHTML(valor) {
        return String(valor ?? "").replace(/[&<>"']/g, (c) => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        }[c]));
    }

    function formatearDinero(valor) {
        return `$${formatoMoneda.format(Number(valor || 0))}`;
    }

    function formatearFecha(valor) {
        return String(valor || "").replace("T", " ").slice(0, 16);
    }

    function obtenerNombreSesion() {
        try {
            const u = JSON.parse(sessionStorage.getItem("usuario"));
            return u?.nombre || u?.nombre_completo || u?.usuario || "";
        } catch (e) {
            return "";
        }
    }

    function construirEncabezado(tituloDocumento, esReimpresion) {
        const rutaLogo = CONFIG_NEGOCIO.logo
            ? new URL(CONFIG_NEGOCIO.logo, window.location.href).href
            : "";

        const bloqueLogo = rutaLogo
            ? `<img class="logo-ticket" src="${escaparHTML(rutaLogo)}" alt="${escaparHTML(CONFIG_NEGOCIO.nombre)}" />`
            : "";

        const lineaRfc = CONFIG_NEGOCIO.rfc
            ? `<div>RFC: ${escaparHTML(CONFIG_NEGOCIO.rfc)}</div>`
            : "";

        const etiquetaReimpresion = esReimpresion
            ? `<div class="reimpresion">*** REIMPRESIÓN ***</div>`
            : "";

        return `
            <div class="centro encabezado">
                ${bloqueLogo}
                <div class="marca">${escaparHTML(CONFIG_NEGOCIO.nombre)}</div>
                <div>${escaparHTML(CONFIG_NEGOCIO.domicilio)}</div>
                <div>Tel: ${escaparHTML(CONFIG_NEGOCIO.telefono)}</div>
                ${lineaRfc}
                <div class="titulo-doc">${escaparHTML(tituloDocumento)}</div>
                ${etiquetaReimpresion}
            </div>
            <div class="linea"></div>
        `;
    }

    function construirFilasProductos(items = []) {
        if (!items.length) {
            return `<tr><td colspan="4" class="centro">Sin productos registrados</td></tr>`;
        }

        return items.map((item) => {
            const cantidad = Number(item.cantidad ?? item.cantidad_devuelta ?? 0);
            const precioUnitario = Number(item.precio_unitario ?? item.precio ?? 0);
            const importe = Number(item.importe ?? item.subtotal ?? (cantidad * precioUnitario));

            return `
                <tr>
                    <td class="col-cant">${cantidad}</td>
                    <td class="col-desc">${escaparHTML(item.nombre || item.producto || "Producto")}</td>
                    <td class="col-num">${formatearDinero(precioUnitario)}</td>
                    <td class="col-num">${formatearDinero(importe)}</td>
                </tr>
            `;
        }).join("");
    }

    function imprimirHTML(cuerpoHTML) {
        const iframe = document.createElement("iframe");
        iframe.style.position = "fixed";
        iframe.style.right = "0";
        iframe.style.bottom = "0";
        iframe.style.width = "0";
        iframe.style.height = "0";
        iframe.style.border = "0";
        document.body.appendChild(iframe);

        const doc = iframe.contentWindow.document;
        doc.open();
        doc.write(`
            <!DOCTYPE html>
            <html lang="es">
            <head>
                <meta charset="UTF-8">
                <title>Ticket Dolcetto</title>
                <style>
                    @page {
                        size: 80mm auto;
                        margin: 3mm;
                    }
                    * {
                        box-sizing: border-box;
                    }
                    body {
                        font-family: "Courier New", Courier, monospace;
                        font-size: 12px;
                        color: #000;
                        width: 74mm;
                        margin: 0 auto;
                        padding: 2mm 0;
                    }
                    .centro { text-align: center; }
                    .encabezado div { margin-bottom: 2px; }
                    .logo-ticket {
                        display: block;
                        max-width: 38mm;
                        max-height: 18mm;
                        margin: 0 auto 4px auto;
                        object-fit: contain;
                        filter: grayscale(100%);
                    }
                    .marca {
                        font-size: 16px;
                        font-weight: 700;
                        letter-spacing: 1px;
                    }
                    .titulo-doc {
                        margin-top: 6px;
                        font-weight: 700;
                        font-size: 13px;
                    }
                    .reimpresion {
                        font-weight: 700;
                        margin-top: 4px;
                    }
                    .linea {
                        border-top: 1px dashed #000;
                        margin: 7px 0;
                    }
                    .datos div {
                        display: flex;
                        justify-content: space-between;
                        gap: 8px;
                        margin-bottom: 2px;
                    }
                    table {
                        width: 100%;
                        border-collapse: collapse;
                        font-size: 11px;
                    }
                    th {
                        text-align: left;
                        border-bottom: 1px dashed #000;
                        padding-bottom: 3px;
                    }
                    td {
                        padding: 3px 0;
                        vertical-align: top;
                    }
                    .col-cant { width: 12%; }
                    .col-desc { width: 44%; padding-right: 4px; }
                    .col-num { width: 22%; text-align: right; white-space: nowrap; }
                    th.col-num { text-align: right; }
                    .totales div {
                        display: flex;
                        justify-content: space-between;
                        margin-bottom: 3px;
                    }
                    .totales .total-final {
                        font-size: 14px;
                        font-weight: 700;
                        margin-top: 4px;
                        padding-top: 4px;
                        border-top: 1px dashed #000;
                    }
                    .motivo {
                        margin-top: 4px;
                        font-size: 11px;
                    }
                    .pie {
                        margin-top: 10px;
                        font-size: 11px;
                    }
                    .politica {
                        margin-top: 5px;
                        font-size: 10px;
                        font-weight: 700;
                    }
                </style>
            </head>
            <body>
                ${cuerpoHTML}
            </body>
            </html>
        `);
        doc.close();

        iframe.contentWindow.focus();
        setTimeout(() => {
            iframe.contentWindow.print();
            setTimeout(() => iframe.remove(), 1000);
        }, 150);
    }

    function imprimirVenta(venta, opciones = {}) {
        if (!venta) return;
        const folio = venta.folioFormateado || `V-${String(venta.folio || "").padStart(4, "0")}`;

        const html = `
            ${construirEncabezado("TICKET DE VENTA", Boolean(opciones.esReimpresion))}
            <div class="datos">
                <div><span>Folio:</span><strong>${escaparHTML(folio)}</strong></div>
                <div><span>Fecha:</span><span>${escaparHTML(formatearFecha(venta.fecha_hora))}</span></div>
                <div><span>Cajero:</span><span>${escaparHTML(venta.cajero || "—")}</span></div>
            </div>
            <div class="linea"></div>
            <table>
                <thead>
                    <tr>
                        <th class="col-cant">Cant</th>
                        <th class="col-desc">Producto</th>
                        <th class="col-num">P.U.</th>
                        <th class="col-num">Imp.</th>
                    </tr>
                </thead>
                <tbody>
                    ${construirFilasProductos(venta.items)}
                </tbody>
            </table>
            <div class="linea"></div>
            <div class="totales">
                <div><span>Subtotal:</span><span>${formatearDinero(venta.subtotal)}</span></div>
                <div><span>IVA (16%):</span><span>${formatearDinero(venta.iva)}</span></div>
                <div class="total-final"><span>TOTAL:</span><span>${formatearDinero(venta.total)}</span></div>
            </div>
            <div class="linea"></div>
            <div class="centro pie">
                <div>${escaparHTML(CONFIG_NEGOCIO.mensajePie)}</div>
                <div class="politica">${escaparHTML(CONFIG_NEGOCIO.politicaDevolucion)}</div>
            </div>
        `;

        imprimirHTML(html);
    }

    function imprimirDevolucion(devolucion, opciones = {}) {
        if (!devolucion) return;
        const folio = devolucion.folioFormateado || `D-${String(devolucion.folio || "").padStart(4, "0")}`;
        const listaItems = devolucion.items || devolucion.detalles || devolucion.productos || [];

        const atendio =
            devolucion.atendio ||
            devolucion.usuario ||
            devolucion.cajero ||
            devolucion.operador ||
            devolucion.empleado ||
            obtenerNombreSesion() ||
            "—";

        const unidadesExplicitas = Number(
            devolucion.unidades ??
            devolucion.unidades_devueltas ??
            devolucion.unidadesDevueltas ??
            devolucion.total_unidades ??
            0
        );
        const unidadesCalculadas = listaItems.reduce(
            (acc, item) => acc + Number(item.cantidad ?? item.cantidad_devuelta ?? 0),
            0
        );
        const totalUnidades = unidadesExplicitas > 0 ? unidadesExplicitas : unidadesCalculadas;

        const html = `
            ${construirEncabezado("COMPROBANTE DE DEVOLUCIÓN", Boolean(opciones.esReimpresion))}
            <div class="datos">
                <div><span>Folio dev.:</span><strong>${escaparHTML(folio)}</strong></div>
                <div><span>Venta orig.:</span><span>${escaparHTML(devolucion.ventaFolioFormateado || "—")}</span></div>
                <div><span>Fecha:</span><span>${escaparHTML(formatearFecha(devolucion.fecha_hora || devolucion.fecha))}</span></div>
                <div><span>Atendió:</span><span>${escaparHTML(atendio)}</span></div>
            </div>
            <div class="motivo"><strong>Motivo:</strong> ${escaparHTML(devolucion.motivo || "—")}</div>
            <div class="linea"></div>
            <table>
                <thead>
                    <tr>
                        <th class="col-cant">Cant</th>
                        <th class="col-desc">Producto</th>
                        <th class="col-num">P.U.</th>
                        <th class="col-num">Imp.</th>
                    </tr>
                </thead>
                <tbody>
                    ${construirFilasProductos(listaItems)}
                </tbody>
            </table>
            <div class="linea"></div>
            <div class="totales">
                <div><span>Unidades devueltas:</span><span>${totalUnidades}</span></div>
                <div class="total-final"><span>TOTAL DEVUELTO:</span><span>${formatearDinero(devolucion.total_devuelto ?? devolucion.total)}</span></div>
            </div>
            <div class="linea"></div>
            <div class="centro pie">
                <div>Conserve este comprobante para cualquier aclaración.</div>
                <div class="politica">${escaparHTML(CONFIG_NEGOCIO.politicaDevolucion)}</div>
            </div>
        `;

        imprimirHTML(html);
    }

    window.addEventListener("dolcetto:venta-completada", (e) => {
        imprimirVenta(e.detail, { esReimpresion: false });
    });

    window.addEventListener("dolcetto:devolucion-completada", (e) => {
        imprimirDevolucion(e.detail, { esReimpresion: false });
    });

    window.TicketDolcetto = {
        imprimirVenta,
        imprimirDevolucion
    };
})();