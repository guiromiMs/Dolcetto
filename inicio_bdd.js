//importa la conexión activa a la base de datos SQLite
const db = require('./db/conexion');

/**
 * Obtiene los indicadores principales, movimientos recientes (ventas, compras y devoluciones)
 * y productos activos con stock bajo para inicio_admin.html.
 */

//función principal que arma el resumen del panel; si no recibe parámetro, usa 10 por defecto
function obtenerResumenInicio(umbralStockBajo = 10) {
  // Valida que el umbral sea un número real (y no texto o NaN); si no lo es, fuerza el valor 10
  const umbral = Number.isFinite(Number(umbralStockBajo)) ? Number(umbralStockBajo) : 10;

  // 1. Indicadores de ventas netas de hoy (Ventas de hoy - Devoluciones de hoy)
  //Prepara y ejecuta consulta sobre las ventas de hoy
  const filaVentasHoy = db
    .prepare(
      `SELECT
         COALESCE(SUM(total), 0) AS total_hoy,
         COUNT(*) AS tickets_hoy
       FROM VENTAS
       WHERE DATE(fecha_hora) = DATE('now', 'localtime')`
    )
    .get();//devuelve una sola fila/objeto

  //Consulta cuánto dinero se reembolsó en devoluciones durante el día de hoy
  const filaDevolucionesHoy = db
    .prepare(
      `SELECT
         COALESCE(SUM(total_devuelto), 0) AS total_devuelto_hoy
       FROM DEVOLUCIONES
       WHERE DATE(fecha_hora) = DATE('now', 'localtime')`
    )
    .get();

  //Resta las devoluciones a las ventas para obtener el ingreso neto real; Math.max(0, ...) evita saldos negativos
  const ventasNetasHoy = Math.max(
    0,
    Number(filaVentasHoy.total_hoy || 0) - Number(filaDevolucionesHoy.total_devuelto_hoy || 0)
  );

  // 2. Indicadores de productos activos y alertas de stock bajo
  const filaProductos = db
    .prepare(
      `SELECT
        COUNT(CASE WHEN LOWER(TRIM(estado)) = 'activo' THEN 1 END) AS activos,
        COUNT(CASE WHEN LOWER(TRIM(estado)) = 'activo' AND cantidad <= ? THEN 1 END) AS stock_bajo
        FROM PRODUCTOS`
    )
    .get(umbral);

  // 3. Lista de productos activos con stock bajo (<= umbral)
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

  // 4. Movimientos recientes unificados (Ventas, Compras y Devoluciones)
  // Combina 3 tablas distintas (VENTAS, COMPRAS, DEVOLUCIONES)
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

      ORDER BY fecha_hora DESC, folio DESC
      LIMIT 30`
    )
    .all();

  //// Empaqueta todo en un objeto JSON limpio que server.js enviara al navegador
  return {
    ok: true,
    indicadores: {
      ventasHoy: Number(ventasNetasHoy.toFixed(2)),
      ticketsEmitidos: Number(filaVentasHoy.tickets_hoy || 0),
      productosActivos: Number(filaProductos.activos || 0),
      alertasStock: Number(filaProductos.stock_bajo || 0)
    },
    movimientos, // Arreglo con movimientos
    inventarioBajo // Arreglo con los productos en alerta de stock
  };
}

//Exporta la función para que server.js pueda importarla con require('./inicio_bdd') y usarla en la ruta /api/inicio
module.exports = {
  obtenerResumenInicio
};