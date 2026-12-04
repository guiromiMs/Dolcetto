const db = require('./db/conexion');
const POR_PAGINA = 10;
const MAX_FILAS_IMPRESION = 5000;
function error(mensaje, campo) {
  return { ok: false, mensaje, campo: campo || null };
}
function redondear2(numero) {
  return Math.round((numero + Number.EPSILON) * 100) / 100;
}
const folioVenta = (folio) => `V-${String(folio).padStart(4, '0')}`;
function esFechaValida(texto) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const [anio, mes, dia] = texto.split('-').map(Number);
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  return (
    fecha.getUTCFullYear() === anio &&
    fecha.getUTCMonth() === mes - 1 &&
    fecha.getUTCDate() === dia
  );
}
function ahora() {
  const d = new Date();
  const dos = (n) => String(n).padStart(2, '0');
  const fecha = `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
  const hora = `${dos(d.getHours())}:${dos(d.getMinutes())}`;
  return {
    texto: `${fecha} ${hora}`,
    archivo: `${d.getFullYear()}${dos(d.getMonth() + 1)}${dos(d.getDate())}_${dos(d.getHours())}${dos(d.getMinutes())}`
  };
}

function armarFiltros(filtros = {}) {
  const condiciones = [];
  const parametros = [];

  const inicial = String(filtros.fecha_inicial || '').trim();
  const final = String(filtros.fecha_final || '').trim();

  if (inicial && !esFechaValida(inicial)) {
    return error('La fecha inicial no es válida.', 'fecha_inicial');
  }
  if (final && !esFechaValida(final)) {
    return error('La fecha final no es válida.', 'fecha_final');
  }
  if (inicial && final && inicial > final) {
    return error('La fecha inicial no puede ser posterior a la fecha final.', 'fecha_inicial');
  }

  if (inicial) {
    condiciones.push('v.fecha_hora >= ?');
    parametros.push(`${inicial} 00:00`);
  }
  if (final) {
    condiciones.push('v.fecha_hora <= ?');
    parametros.push(`${final} 23:59:59`);
  }

  let cajeroId = null;
  const cajeroTexto = String(filtros.cajero || '').trim();
  if (cajeroTexto) {
    if (!/^\d{1,9}$/.test(cajeroTexto)) {
      return error('Cajero no válido.', 'cajero');
    }
    cajeroId = Number(cajeroTexto);
    condiciones.push('v.usuario_id = ?');
    parametros.push(cajeroId);
  }

  return {
    ok: true,
    where: condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '',
    parametros,
    inicial,
    final,
    cajeroId
  };
}

const SELECT_VENTAS = `
  SELECT v.folio, v.fecha_hora, COALESCE(u.usuario, '-') AS cajero, v.subtotal, v.iva, v.total
  FROM VENTAS v
  LEFT JOIN USUARIOS u ON u.id = v.usuario_id`;
const ORDEN_VENTAS = 'ORDER BY v.fecha_hora ASC, v.folio ASC';

function armarVenta(fila) {
  return {
    folio: fila.folio,
    folioFormateado: folioVenta(fila.folio),
    fecha_hora: fila.fecha_hora,
    cajero: fila.cajero,
    subtotal: Number(fila.subtotal || 0),
    iva: Number(fila.iva || 0),
    total: Number(fila.total || 0)
  };
}

function reporteVentas(filtros = {}) {
  const f = armarFiltros(filtros);
  if (!f.ok) return f;

  const resumen = db
    .prepare(
      `SELECT COUNT(*) AS tickets, COALESCE(ROUND(SUM(v.total), 2), 0) AS facturado
       FROM VENTAS v ${f.where}`
    )
    .get(...f.parametros);

  const tickets = Number(resumen.tickets || 0);
  const facturado = Number(resumen.facturado || 0);

  const todas = ['1', 'true'].includes(String(filtros.todas));
  if (todas && tickets > MAX_FILAS_IMPRESION) {
    return error(
      `El reporte tiene ${tickets} ventas y para imprimir el máximo es ${MAX_FILAS_IMPRESION}. Acota el rango de fechas`
    );
  }

  const totalPaginas = todas ? 1 : Math.max(1, Math.ceil(tickets / POR_PAGINA));
  let pagina = parseInt(filtros.pagina, 10);
  if (!Number.isInteger(pagina) || pagina < 1 || todas) pagina = 1;
  if (pagina > totalPaginas) pagina = totalPaginas;
  const limite = todas ? Math.max(1, tickets) : POR_PAGINA;

  const filas = db
    .prepare(`${SELECT_VENTAS} ${f.where} ${ORDEN_VENTAS} LIMIT ? OFFSET ?`)
    .all(...f.parametros, limite, (pagina - 1) * limite);

  const cajero =
    f.cajeroId === null
      ? null
      : db.prepare('SELECT usuario FROM USUARIOS WHERE id = ?').get(f.cajeroId);
  const negocio = db
    .prepare('SELECT nombre_comercial FROM CONFIGURACION_NEGOCIO WHERE id = 1')
    .get();

  return {
    ok: true,
    ventas: filas.map(armarVenta),
    resumen: {
      total_facturado: facturado,
      num_tickets: tickets,
      ticket_promedio: tickets > 0 ? redondear2(facturado / tickets) : 0
    },
    filtros: {
      fecha_inicial: f.inicial,
      fecha_final: f.final,
      cajero_id: f.cajeroId,
      cajero_nombre: cajero ? cajero.usuario : null
    },
    total: tickets,
    pagina,
    porPagina: todas ? tickets : POR_PAGINA,
    totalPaginas,
    generado: ahora().texto,
    negocio: negocio ? { nombre_comercial: negocio.nombre_comercial } : null
  };
}

function listarCajerosReporte() {
  const filas = db
    .prepare(
      `SELECT DISTINCT u.id, u.usuario
       FROM VENTAS v
       JOIN USUARIOS u ON u.id = v.usuario_id
       ORDER BY u.usuario COLLATE NOCASE`
    )
    .all();

  return {
    ok: true,
    cajeros: filas.map((c) => ({ id: c.id, usuario: c.usuario }))
  };
}

function celdaCsv(valor) {
  let texto = String(valor ?? '');
  if (/^[=+\-@\t\r]/.test(texto)) texto = "'" + texto;
  if (/[",\r\n]/.test(texto)) texto = '"' + texto.replace(/"/g, '""') + '"';
  return texto;
}

const importeCsv = (n) => Number(n || 0).toFixed(2);

function csvVentas(filtros = {}) {
  const f = armarFiltros(filtros);
  if (!f.ok) return f;

  const filas = db
    .prepare(`${SELECT_VENTAS} ${f.where} ${ORDEN_VENTAS}`)
    .all(...f.parametros);

  const lineas = [['Folio', 'Fecha/hora', 'Cajero', 'Subtotal', 'IVA', 'Total'].join(',')];
  for (const fila of filas) {
    const v = armarVenta(fila);
    lineas.push(
      [
        celdaCsv(v.folioFormateado),
        celdaCsv(v.fecha_hora),
        celdaCsv(v.cajero),
        importeCsv(v.subtotal),
        importeCsv(v.iva),
        importeCsv(v.total)
      ].join(',')
    );
  }

  return {
    ok: true,
    nombreArchivo: `reporte_ventas_${ahora().archivo}.csv`,
    contenido: '\uFEFF' + lineas.join('\r\n') + '\r\n'
  };
}

// inventario reporte
function armarFiltrosInventario(filtros = {}) {
  const condiciones = [];
  const parametros = [];

  const busqueda = String(filtros.busqueda || '').trim();
  const estado = String(filtros.estado ?? '').trim();

  if (busqueda) {
    condiciones.push('(p.codigo_consulta LIKE ? OR p.nombre LIKE ?)');
    parametros.push(`%${busqueda}%`, `%${busqueda}%`);
  }

  if (estado === 'activos') {
    condiciones.push("LOWER(TRIM(p.estado)) = 'activo'");
  } else if (estado === 'inactivos') {
    condiciones.push("LOWER(TRIM(p.estado)) = 'inactivo'");
  }

  return {
    ok: true,
    where: condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '',
    parametros,
    busqueda,
    estado
  };
}

function reporteInventario(filtros = {}) {
  const f = armarFiltrosInventario(filtros);

  const resumenFiltrado = db
    .prepare(
      `SELECT
         COUNT(*) AS total_listados,
         COALESCE(SUM(p.cantidad), 0) AS existencias_totales,
         COALESCE(SUM(CASE WHEN COALESCE(p.cantidad, 0) <= 0 THEN 1 ELSE 0 END), 0) AS agotados
       FROM PRODUCTOS p ${f.where}`
    )
    .get(...f.parametros);

  const resumenCatalogo = db
    .prepare(
      `SELECT
         COUNT(*) AS total_catalogo,
         COALESCE(SUM(CASE WHEN LOWER(TRIM(p.estado)) = 'activo' THEN 1 ELSE 0 END), 0) AS activos_catalogo
       FROM PRODUCTOS p`
    )
    .get();

  const totalListados = Number(resumenFiltrado.total_listados || 0);
  const todas = ['1', 'true'].includes(String(filtros.todas));

  if (todas && totalListados > MAX_FILAS_IMPRESION) {
    return error(
      `El reporte tiene ${totalListados} productos y para imprimir el máximo es ${MAX_FILAS_IMPRESION}. Acota los filtros.`
    );
  }

  const totalPaginas = todas ? 1 : Math.max(1, Math.ceil(totalListados / POR_PAGINA));
  let pagina = parseInt(filtros.pagina, 10);
  if (!Number.isInteger(pagina) || pagina < 1 || todas) pagina = 1;
  if (pagina > totalPaginas) pagina = totalPaginas;
  const limite = todas ? Math.max(1, totalListados) : POR_PAGINA;

  const filas = db
    .prepare(
      `SELECT
         p.id,
         p.codigo_consulta,
         p.nombre,
         p.precio,
         p.cantidad AS existencia,
         p.estado
       FROM PRODUCTOS p
       ${f.where}
       ORDER BY p.nombre COLLATE NOCASE ASC, p.id ASC
       LIMIT ? OFFSET ?`
    )
    .all(...f.parametros, limite, (pagina - 1) * limite);

  const negocio = db
    .prepare('SELECT nombre_comercial FROM CONFIGURACION_NEGOCIO WHERE id = 1')
    .get();

  const productos = filas.map((p) => {
    const esActivo = String(p.estado || '').trim().toLowerCase() === 'activo';
    return {
      id: p.id,
      codigo: p.codigo_consulta,
      nombre: p.nombre,
      precio: Number(p.precio || 0),
      existencia: Number(p.existencia || 0),
      activo: esActivo,
      estado: esActivo ? 'Activo' : 'Inactivo'
    };
  });

  return {
    ok: true,
    productos,
    resumen: {
      productos_activos: Number(resumenCatalogo.activos_catalogo || 0),
      total_catalogo: Number(resumenCatalogo.total_catalogo || 0),
      productos_listados: totalListados,
      existencias_totales: Number(resumenFiltrado.existencias_totales || 0),
      productos_agotados: Number(resumenFiltrado.agotados || 0)
    },
    filtros: {
      busqueda: f.busqueda,
      estado: f.estado
    },
    total: totalListados,
    pagina,
    porPagina: todas ? totalListados : POR_PAGINA,
    totalPaginas,
    generado: ahora().texto,
    negocio: negocio ? { nombre_comercial: negocio.nombre_comercial } : null
  };
}

function csvInventario(filtros = {}) {
  const f = armarFiltrosInventario(filtros);

  const filas = db
    .prepare(
      `SELECT
         p.codigo_consulta,
         p.nombre,
         p.precio,
         p.cantidad AS existencia,
         p.estado
       FROM PRODUCTOS p
       ${f.where}
       ORDER BY p.nombre COLLATE NOCASE ASC, p.id ASC`
    )
    .all(...f.parametros);

  const lineas = [['Código', 'Nombre', 'Precio', 'Existencia', 'Estado'].join(',')];
  for (const p of filas) {
    const estadoTexto =
      String(p.estado || '').trim().toLowerCase() === 'activo' ? 'Activo' : 'Inactivo';
    lineas.push(
      [
        celdaCsv(p.codigo_consulta),
        celdaCsv(p.nombre),
        importeCsv(p.precio),
        Number(p.existencia || 0),
        celdaCsv(estadoTexto)
      ].join(',')
    );
  }

  return {
    ok: true,
    nombreArchivo: `reporte_inventario_${ahora().archivo}.csv`,
    contenido: '\uFEFF' + lineas.join('\r\n') + '\r\n'
  };
}


// COMPRAS POR RANGO
const folioCompra = (folio) => `C-${String(folio).padStart(4, '0')}`;

function armarFiltrosCompras(filtros = {}) {
  const condiciones = [];
  const parametros = [];

  const inicial = String(filtros.fecha_inicial || '').trim();
  const final = String(filtros.fecha_final || '').trim();

  if (inicial && !esFechaValida(inicial)) {
    return error('La fecha inicial no es válida ', 'fecha_inicial');
  }
  if (final && !esFechaValida(final)) {
    return error('La fecha final no es válida ', 'fecha_final');
  }
  if (inicial && final && inicial > final) {
    return error('La fecha inicial no puede ser posterior a la fecha final ', 'fecha_inicial');
  }

  if (inicial) {
    condiciones.push('c.fecha_hora >= ?');
    parametros.push(`${inicial} 00:00`);
  }
  if (final) {
    condiciones.push('c.fecha_hora <= ?');
    parametros.push(`${final} 23:59:59`);
  }

  return {
    ok: true,
    where: condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '',
    parametros,
    inicial,
    final
  };
}

const SELECT_COMPRAS = `
  SELECT c.folio, c.fecha_hora, COALESCE(c.proveedor, '-') AS proveedor, c.total
  FROM COMPRAS c`;
const ORDEN_COMPRAS = 'ORDER BY c.fecha_hora ASC, c.folio ASC';

function armarCompra(fila) {
  return {
    folio: fila.folio,
    folioFormateado: folioCompra(fila.folio),
    fecha: fila.fecha_hora,
    proveedor: fila.proveedor,
    total: Number(fila.total || 0)
  };
}

function reporteCompras(filtros = {}) {
  const f = armarFiltrosCompras(filtros);
  if (!f.ok) return f;

  const resumen = db
    .prepare(
      `SELECT COUNT(*) AS compras_reg, COALESCE(ROUND(SUM(c.total), 2), 0) AS total_compras
       FROM COMPRAS c ${f.where}`
    )
    .get(...f.parametros);

  const comprasReg = Number(resumen.compras_reg || 0);
  const totalCompras = Number(resumen.total_compras || 0);

  const todas = ['1', 'true'].includes(String(filtros.todas));
  if (todas && comprasReg > MAX_FILAS_IMPRESION) {
    return error(
      `El reporte tiene ${comprasReg} compras y para imprimir el máximo es ${MAX_FILAS_IMPRESION}. Acota el rango de fechas.`
    );
  }

  const totalPaginas = todas ? 1 : Math.max(1, Math.ceil(comprasReg / POR_PAGINA));
  let pagina = parseInt(filtros.pagina, 10);
  if (!Number.isInteger(pagina) || pagina < 1 || todas) pagina = 1;
  if (pagina > totalPaginas) pagina = totalPaginas;
  const limite = todas ? Math.max(1, comprasReg) : POR_PAGINA;

  const filas = db
    .prepare(`${SELECT_COMPRAS} ${f.where} ${ORDEN_COMPRAS} LIMIT ? OFFSET ?`)
    .all(...f.parametros, limite, (pagina - 1) * limite);

  const negocio = db
    .prepare('SELECT nombre_comercial FROM CONFIGURACION_NEGOCIO WHERE id = 1')
    .get();

  return {
    ok: true,
    compras: filas.map(armarCompra),
    resumen: {
      total_compras: totalCompras,
      compras_reg: comprasReg
    },
    filtros: {
      fecha_inicial: f.inicial,
      fecha_final: f.final
    },
    total: comprasReg,
    pagina,
    porPagina: todas ? comprasReg : POR_PAGINA,
    totalPaginas,
    generado: ahora().texto,
    negocio: negocio ? { nombre_comercial: negocio.nombre_comercial } : null
  };
}

function csvCompras(filtros = {}) {
  const f = armarFiltrosCompras(filtros);
  if (!f.ok) return f;

  const filas = db
    .prepare(`${SELECT_COMPRAS} ${f.where} ${ORDEN_COMPRAS}`)
    .all(...f.parametros);

  const lineas = [['Folio', 'Fecha', 'Proveedor', 'Total'].join(',')];
  for (const fila of filas) {
    const c = armarCompra(fila);
    lineas.push(
      [
        celdaCsv(c.folioFormateado),
        celdaCsv(c.fecha),
        celdaCsv(c.proveedor),
        importeCsv(c.total)
      ].join(',')
    );
  }

  return {
    ok: true,
    nombreArchivo: `reporte_compras_${ahora().archivo}.csv`,
    contenido: '\uFEFF' + lineas.join('\r\n') + '\r\n'
  };
}

// DEVOLUCIONES POR RANGO
function armarFiltrosDevoluciones(filtros = {}) {
  const condiciones = [];
  const parametros = [];

  const inicial = String(filtros.fecha_inicial || '').trim();
  const final = String(filtros.fecha_final || '').trim();

  if (inicial && !esFechaValida(inicial)) {
    return error('La fecha inicial no es válida.', 'fecha_inicial');
  }
  if (final && !esFechaValida(final)) {
    return error('La fecha final no es válida.', 'fecha_final');
  }
  if (inicial && final && inicial > final) {
    return error('La fecha inicial no puede ser posterior a la fecha final.', 'fecha_inicial');
  }

  if (inicial) {
    condiciones.push('d.fecha_hora >= ?');
    parametros.push(`${inicial} 00:00`);
  }
  if (final) {
    condiciones.push('d.fecha_hora <= ?');
    parametros.push(`${final} 23:59:59`);
  }

  return {
    ok: true,
    where: condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '',
    parametros,
    inicial,
    final
  };
}

const SELECT_DEVOLUCIONES = `
  SELECT
    d.folio,
    d.fecha_hora,
    d.venta_folio,
    COALESCE(p.codigo_consulta, '-') AS codigo,
    COALESCE(p.nombre, '-') AS nombre,
    dd.cantidad,
    ROUND(dd.cantidad * dd.precio_unitario, 2) AS importe_ajustado,
    COALESCE(d.motivo, '-') AS motivo
  FROM DEVOLUCIONES d
  JOIN DETALLE_DEVOLUCIONES dd ON dd.devolucion_folio = d.folio
  LEFT JOIN PRODUCTOS p ON p.id = dd.producto_id`;

const ORDEN_DEVOLUCIONES = 'ORDER BY d.fecha_hora ASC, d.folio ASC, dd.id ASC';

function armarDevolucion(fila) {
  return {
    folio: fila.folio,
    fecha: fila.fecha_hora,
    folioVenta: fila.venta_folio ? folioVenta(fila.venta_folio) : '-',
    codigo: fila.codigo,
    nombre: fila.nombre,
    cantidad: Number(fila.cantidad || 0),
    importe_ajustado: Number(fila.importe_ajustado || 0),
    motivo: fila.motivo
  };
}

function reporteDevoluciones(filtros = {}) {
  const f = armarFiltrosDevoluciones(filtros);
  if (!f.ok) return f;

  const resumen = db
    .prepare(
      `SELECT
         COUNT(*) AS total_lineas,
         COUNT(DISTINCT d.folio) AS num_devs,
         COALESCE(SUM(dd.cantidad), 0) AS unidades_dev,
         COALESCE(ROUND(SUM(dd.cantidad * dd.precio_unitario), 2), 0) AS importe_ajustado
       FROM DEVOLUCIONES d
       JOIN DETALLE_DEVOLUCIONES dd ON dd.devolucion_folio = d.folio
       ${f.where}`
    )
    .get(...f.parametros);

  const totalLineas = Number(resumen.total_lineas || 0);
  const numDevs = Number(resumen.num_devs || 0);
  const unidadesDev = Number(resumen.unidades_dev || 0);
  const importeAjustado = Number(resumen.importe_ajustado || 0);

  const todas = ['1', 'true'].includes(String(filtros.todas));
  if (todas && totalLineas > MAX_FILAS_IMPRESION) {
    return error(
      `El reporte tiene ${totalLineas} registros y para imprimir el máximo es ${MAX_FILAS_IMPRESION}. Acota el rango de fechas.`
    );
  }

  const totalPaginas = todas ? 1 : Math.max(1, Math.ceil(totalLineas / POR_PAGINA));
  let pagina = parseInt(filtros.pagina, 10);
  if (!Number.isInteger(pagina) || pagina < 1 || todas) pagina = 1;
  if (pagina > totalPaginas) pagina = totalPaginas;
  const limite = todas ? Math.max(1, totalLineas) : POR_PAGINA;

  const filas = db
    .prepare(`${SELECT_DEVOLUCIONES} ${f.where} ${ORDEN_DEVOLUCIONES} LIMIT ? OFFSET ?`)
    .all(...f.parametros, limite, (pagina - 1) * limite);

  const negocio = db
    .prepare('SELECT nombre_comercial FROM CONFIGURACION_NEGOCIO WHERE id = 1')
    .get();

  return {
    ok: true,
    devoluciones: filas.map(armarDevolucion),
    resumen: {
      importe_ajustado: importeAjustado,
      num_devs: numDevs,
      unidades_dev: unidadesDev
    },
    filtros: {
      fecha_inicial: f.inicial,
      fecha_final: f.final
    },
    total: totalLineas,
    pagina,
    porPagina: todas ? totalLineas : POR_PAGINA,
    totalPaginas,
    generado: ahora().texto,
    negocio: negocio ? { nombre_comercial: negocio.nombre_comercial } : null
  };
}

function csvDevoluciones(filtros = {}) {
  const f = armarFiltrosDevoluciones(filtros);
  if (!f.ok) return f;

  const filas = db
    .prepare(`${SELECT_DEVOLUCIONES} ${f.where} ${ORDEN_DEVOLUCIONES}`)
    .all(...f.parametros);

  const lineas = [
    ['Fecha', 'Folio de venta', 'Código', 'Nombre', 'Cantidad devuelta', 'Importe ajustado', 'Motivo'].join(',')
  ];

  for (const fila of filas) {
    const d = armarDevolucion(fila);
    lineas.push(
      [
        celdaCsv(d.fecha),
        celdaCsv(d.folioVenta),
        celdaCsv(d.codigo),
        celdaCsv(d.nombre),
        d.cantidad,
        importeCsv(d.importe_ajustado),
        celdaCsv(d.motivo)
      ].join(',')
    );
  }

  return {
    ok: true,
    nombreArchivo: `reporte_devoluciones_${ahora().archivo}.csv`,
    contenido: '\uFEFF' + lineas.join('\r\n') + '\r\n'
  };
}

// CIERRE DE CAJA
function validarFiltroCierre(filtros = {}) {
  const fecha = String(filtros.fecha_cierre || '').trim();
  if (fecha && !esFechaValida(fecha)) {
    return error('La fecha del cierre no es válida.', 'fecha_cierre');
  }
  return { ok: true, fecha };
}

function obtenerDatosCierre(fecha) {
  const filtroVentas = fecha ? 'WHERE v.fecha_hora >= ? AND v.fecha_hora <= ?' : '';
  const filtroDevs = fecha ? 'WHERE d.fecha_hora >= ? AND d.fecha_hora <= ?' : '';
  const paramsFecha = fecha ? [`${fecha} 00:00`, `${fecha} 23:59:59`] : [];

  const ventasPorUsuario = db
    .prepare(
      `SELECT
         v.usuario_id AS id,
         COUNT(*) AS tickets,
         COALESCE(ROUND(SUM(v.total), 2), 0) AS ventas
       FROM VENTAS v
       ${filtroVentas}
       GROUP BY v.usuario_id`
    )
    .all(...paramsFecha);

  const devsPorUsuario = db
    .prepare(
      `SELECT
         d.usuario_id AS id,
         COUNT(*) AS num_devs,
         COALESCE(ROUND(SUM(d.total_devuelto), 2), 0) AS devoluciones
       FROM DEVOLUCIONES d
       ${filtroDevs}
       GROUP BY d.usuario_id`
    )
    .all(...paramsFecha);

  const usuarios = db
    .prepare('SELECT id, usuario, nombre_completo FROM USUARIOS')
    .all();

  const mapaUsuarios = new Map(usuarios.map((u) => [u.id, u]));
  const mapaActividad = new Map();

  for (const v of ventasPorUsuario) {
    mapaActividad.set(v.id, {
      id: v.id,
      tickets: Number(v.tickets || 0),
      ventas: Number(v.ventas || 0),
      num_devs: 0,
      devoluciones: 0
    });
  }

  for (const d of devsPorUsuario) {
    const actual = mapaActividad.get(d.id) || {
      id: d.id,
      tickets: 0,
      ventas: 0,
      num_devs: 0,
      devoluciones: 0
    };
    actual.num_devs = Number(d.num_devs || 0);
    actual.devoluciones = Number(d.devoluciones || 0);
    mapaActividad.set(d.id, actual);
  }

  const desglose = Array.from(mapaActividad.values())
    .map((item) => {
      const info = mapaUsuarios.get(item.id);
      const etiqueta = info
        ? info.nombre_completo
          ? `${info.usuario} · ${info.nombre_completo}`
          : info.usuario
        : `Usuario #${item.id ?? '-'}`;

      return {
        usuario_id: item.id,
        usuario: etiqueta,
        tickets: item.tickets,
        ventas: redondear2(item.ventas),
        num_devs: item.num_devs,
        devoluciones: redondear2(item.devoluciones),
        total_neto: redondear2(item.ventas - item.devoluciones)
      };
    })
    .sort((a, b) => a.usuario.localeCompare(b.usuario, 'es', { sensitivity: 'base' }));

  const resumen = desglose.reduce(
    (acc, fila) => {
      acc.ventas = redondear2(acc.ventas + fila.ventas);
      acc.tickets += fila.tickets;
      acc.devoluciones = redondear2(acc.devoluciones + fila.devoluciones);
      acc.num_devs += fila.num_devs;
      acc.total_neto = redondear2(acc.total_neto + fila.total_neto);
      return acc;
    },
    { ventas: 0, tickets: 0, devoluciones: 0, num_devs: 0, total_neto: 0 }
  );
  return { desglose, resumen };
}
function reporteCierre(filtros = {}) {
  const f = validarFiltroCierre(filtros);
  if (!f.ok) return f;
  const { desglose, resumen } = obtenerDatosCierre(f.fecha);
  const totalUsuarios = desglose.length;
  const todas = ['1', 'true'].includes(String(filtros.todas));
  if (todas && totalUsuarios > MAX_FILAS_IMPRESION) {
    return error(`El reporte supera el máximo de ${MAX_FILAS_IMPRESION} registros.`);
  }
  const totalPaginas = todas ? 1 : Math.max(1, Math.ceil(totalUsuarios / POR_PAGINA));
  let pagina = parseInt(filtros.pagina, 10);
  if (!Number.isInteger(pagina) || pagina < 1 || todas) pagina = 1;
  if (pagina > totalPaginas) pagina = totalPaginas;
  const limite = todas ? Math.max(1, totalUsuarios) : POR_PAGINA;

  const filasPaginadas = desglose.slice((pagina - 1) * limite, pagina * limite);

  const negocio = db
    .prepare('SELECT nombre_comercial FROM CONFIGURACION_NEGOCIO WHERE id = 1')
    .get();

  return {
    ok: true,
    usuarios: filasPaginadas,
    resumen,
    filtros: {
      fecha_cierre: f.fecha
    },
    total: totalUsuarios,
    pagina,
    porPagina: todas ? totalUsuarios : POR_PAGINA,
    totalPaginas,
    generado: ahora().texto,
    negocio: negocio ? { nombre_comercial: negocio.nombre_comercial } : null
  };
}
function csvCierre(filtros = {}) {
  const f = validarFiltroCierre(filtros);
  if (!f.ok) return f;
  const { desglose } = obtenerDatosCierre(f.fecha);
  const lineas = [
    ['Usuario', 'Tickets venta', 'Tickets devolución', 'Ventas', 'Devoluciones', 'Total neto'].join(',')
  ];
  for (const u of desglose) {
    lineas.push(
      [
        celdaCsv(u.usuario),
        u.tickets,
        u.num_devs,
        importeCsv(u.ventas),
        importeCsv(u.devoluciones),
        importeCsv(u.total_neto)
      ].join(',')
    );
  }

  return {
    ok: true,
    nombreArchivo: `reporte_cierre_${ahora().archivo}.csv`,
    contenido: '\uFEFF' + lineas.join('\r\n') + '\r\n'
  };
}
module.exports = {reporteVentas, listarCajerosReporte, csvVentas, armarFiltrosInventario, reporteInventario, csvInventario,reporteCompras,csvCompras,reporteDevoluciones,csvDevoluciones,reporteCierre,csvCierre};