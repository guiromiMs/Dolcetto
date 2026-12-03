(() => {
    const CONFIG_NEGOCIO = {
        nombre: "DOLCETTO",
        logo: "imagenes/logo-dolcetto-md.svg",
        domicilio: "Av. Principal #120, Col. Centro",
        telefono: "669 123 4567",
        rfc: "XAXX010101000",
        mensajePie: "¡Gracias por su preferencia!"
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

        return items.map((item) => `
            <tr>
                <td class="col-cant">${Number(item.cantidad || 0)}</td>
                <td class="col-desc">${escaparHTML(item.nombre)}</td>
                <td class="col-num">${formatearDinero(item.precio_unitario)}</td>
                <td class="col-num">${formatearDinero(item.importe)}</td>
            </tr>
        `).join("");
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
        const filaDevuelto = Number(venta.total_devuelto || 0) > 0
            ? `<div><span>Devuelto:</span><span>-${formatearDinero(venta.total_devuelto)}</span></div>`
            : "";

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
                ${filaDevuelto}
                <div class="total-final"><span>TOTAL:</span><span>${formatearDinero(venta.total)}</span></div>
            </div>
            <div class="linea"></div>
            <div class="centro pie">${escaparHTML(CONFIG_NEGOCIO.mensajePie)}</div>
        `;

        imprimirHTML(html);
    }

    function imprimirDevolucion(devolucion, opciones = {}) {
        if (!devolucion) return;
        const folio = devolucion.folioFormateado || `D-${String(devolucion.folio || "").padStart(4, "0")}`;

        const html = `
            ${construirEncabezado("COMPROBANTE DE DEVOLUCIÓN", Boolean(opciones.esReimpresion))}
            <div class="datos">
                <div><span>Folio dev.:</span><strong>${escaparHTML(folio)}</strong></div>
                <div><span>Venta orig.:</span><span>${escaparHTML(devolucion.ventaFolioFormateado || "—")}</span></div>
                <div><span>Fecha:</span><span>${escaparHTML(formatearFecha(devolucion.fecha_hora))}</span></div>
                <div><span>Atendió:</span><span>${escaparHTML(devolucion.usuario || "—")}</span></div>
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
                    ${construirFilasProductos(devolucion.items)}
                </tbody>
            </table>
            <div class="linea"></div>
            <div class="totales">
                <div><span>Unidades devueltas:</span><span>${Number(devolucion.unidades || 0)}</span></div>
                <div class="total-final"><span>TOTAL DEVUELTO:</span><span>${formatearDinero(devolucion.total_devuelto)}</span></div>
            </div>
            <div class="linea"></div>
            <div class="centro pie">Conserve este comprobante para cualquier aclaración.</div>
        `;

        imprimirHTML(html);
    }

    function imprimirCompra(compra, opciones = {}) {
        if (!compra) return;

        const folio = compra.folioFormateado || `C-${String(compra.folio || "").padStart(4, "0")}`;
        const proveedor = compra.proveedor || compra.proveedor_nombre || "—";
        const fecha = formatearFecha(compra.fecha || compra.fecha_hora);
        const factura = compra.factura || compra.folio_factura || "";
        const notas = compra.notas || "";

        const itemsNormalizados = (compra.items || compra.productos || compra.detalles || []).map((item) => {
            const cantidad = Number(item.cantidad || 0);
            const precioUnitario = Number(item.costo_unitario ?? item.costo ?? item.precio_unitario ?? 0);
            const importe = Number(item.subtotal ?? item.importe ?? (cantidad * precioUnitario));
            return {
                cantidad,
                nombre: item.nombre || item.producto || "Producto",
                precio_unitario: precioUnitario,
                importe
            };
        });

        const filaFactura = factura
            ? `<div><span>Factura:</span><span>${escaparHTML(factura)}</span></div>`
            : "";

        const bloqueNotas = notas
            ? `<div class="motivo"><strong>Notas:</strong> ${escaparHTML(notas)}</div>`
            : "";

        const html = `
            ${construirEncabezado("COMPROBANTE DE COMPRA", Boolean(opciones.esReimpresion))}
            <div class="datos">
                <div><span>Folio:</span><strong>${escaparHTML(folio)}</strong></div>
                <div><span>Proveedor:</span><span>${escaparHTML(proveedor)}</span></div>
                <div><span>Fecha:</span><span>${escaparHTML(fecha)}</span></div>
                ${filaFactura}
            </div>
            ${bloqueNotas}
            <div class="linea"></div>
            <table>
                <thead>
                    <tr>
                        <th class="col-cant">Cant</th>
                        <th class="col-desc">Producto</th>
                        <th class="col-num">Costo</th>
                        <th class="col-num">Subt.</th>
                    </tr>
                </thead>
                <tbody>
                    ${construirFilasProductos(itemsNormalizados)}
                </tbody>
            </table>
            <div class="linea"></div>
            <div class="totales">
                <div class="total-final"><span>TOTAL COMPRA:</span><span>${formatearDinero(compra.total)}</span></div>
            </div>
            <div class="linea"></div>
            <div class="centro pie">Entrada registrada en inventario.</div>
        `;

        imprimirHTML(html);
    }

    window.addEventListener("dolcetto:venta-completada", (e) => {
        imprimirVenta(e.detail, { esReimpresion: false });
    });

    window.addEventListener("dolcetto:devolucion-completada", (e) => {
        imprimirDevolucion(e.detail, { esReimpresion: false });
    });

    window.addEventListener("dolcetto:compra-completada", (e) => {
        imprimirCompra(e.detail, { esReimpresion: false });
    });

    window.TicketDolcetto = {
        imprimirVenta,
        imprimirDevolucion,
        imprimirCompra
    };
})();