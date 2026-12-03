const db = require('./db/conexion');

/**
 * Lista todos los usuarios registrados en SQLite (activos e inactivos) para usuario.html.
 */
function listarUsuarios() {
  return db
    .prepare(
      `SELECT id, usuario, nombre_completo, rol, activo
      FROM USUARIOS
      ORDER BY id ASC`
    )
    .all();
}

module.exports = {
  listarUsuarios
};