const db = require('./db/conexion');

/**
 * Lista todos los usuarios activos en SQLite para mostrarlos en usuario.html.
 */
function listarUsuarios() {
  return db
    .prepare(
      `SELECT id, usuario, nombre_completo, rol, activo
       FROM USUARIOS
       WHERE activo = 1
       ORDER BY id ASC`
    )
    .all();
}

module.exports = {
  listarUsuarios
};