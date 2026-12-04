const db = require('./db/conexion');

function obtenerResumenInicio(umbralStockBajo = 10) {
  const umbral = Number.isFinite(Number(umbralStockBajo)) ? Number(umbralStockBajo) : 10;

  const filaVentasHoy = db
    .prepare(
      `SELECT
        COALESCE(SUM(total), 0) AS total_hoy,
        COUNT(*) AS tickets_hoy
      FROM VENTAS
      WHERE DATE(fecha_hora) = DATE('now', 'localtime')`
    )
    .get();

  const filaDevolucionesHoy = db
    .prepare(
      `SELECT
        COALESCE(SUM(total_devuelto), 0) AS total_devuelto_hoy
      FROM DEVOLUCIONES
      WHERE DATE(fecha_hora) = DATE('now', 'localtime')`
    )
    .get();

  const ventasNetasHoy = Math.max(
    0,
    Number(filaVentasHoy.total_hoy || 0) - Number(filaDevolucionesHoy.total_devuelto_hoy || 0)
  );

  const filaProductos = db
    .prepare(
      `SELECT
        COUNT(CASE WHEN LOWER(TRIM(estado)) = 'activo' THEN 1 END) AS activos,
        COUNT(CASE WHEN LOWER(TRIM(estado)) = 'activo' AND cantidad <= ? THEN 1 END) AS stock_bajo
        FROM PRODUCTOS`
    )
    .get(umbral);

  const inventarioBajo = db
    .prepare(
      `SELECT
        id,
        codigo_consulta,
        nombre,
        precio,
        cantidad,
        LOWER(TRIM(estado)) AS estado
        FROM PRODUCTOS
        WHERE LOWER(TRIM(estado)) = 'activo' AND cantidad <= ?
        ORDER BY cantidad ASC, nombre ASC`
    )
    .all(umbral);

  const movimientos = db
    .prepare(
      `SELECT
        v.folio AS folio,
        'V' AS prefijo,
        'Venta' AS tipo,
        u.nombre_completo AS usuario,
        v.fecha_hora AS fecha_hora,
        v.total AS total
      FROM VENTAS v
      INNER JOIN USUARIOS u ON u.id = v.usuario_id
      WHERE DATE(v.fecha_hora) = DATE('now', 'localtime')

      UNION ALL

      SELECT
        c.folio AS folio,
        'C' AS prefijo,
        'Compra' AS tipo,
        u.nombre_completo AS usuario,
        c.fecha_hora AS fecha_hora,
        c.total AS total
      FROM COMPRAS c
      INNER JOIN USUARIOS u ON u.id = c.usuario_id
      WHERE DATE(c.fecha_hora) = DATE('now', 'localtime')

      UNION ALL

      SELECT
        d.folio AS folio,
        'D' AS prefijo,
        'Devolución' AS tipo,
        u.nombre_completo AS usuario,
        d.fecha_hora AS fecha_hora,
        d.total_devuelto AS total
      FROM DEVOLUCIONES d
      INNER JOIN USUARIOS u ON u.id = d.usuario_id
      WHERE DATE(d.fecha_hora) = DATE('now', 'localtime')

      ORDER BY fecha_hora DESC, folio DESC`
    )
    .all();

  return {
    ok: true,
    indicadores: {
      ventasHoy: Number(ventasNetasHoy.toFixed(2)),
      ticketsEmitidos: Number(filaVentasHoy.tickets_hoy || 0),
      productosActivos: Number(filaProductos.activos || 0),
      alertasStock: Number(filaProductos.stock_bajo || 0)
    },
    movimientos,
    inventarioBajo
  };
}

module.exports = {
  obtenerResumenInicio
};