const bcrypt = require('bcryptjs');
const db = require('./db/conexion');

function validarInicioSesion(usuarioInput, passwordInput) {
  const usuarioLimpio = String(usuarioInput || '').trim();
  const passwordLimpio = String(passwordInput || '');

  if (!usuarioLimpio || !passwordLimpio) {
    return { ok: false, mensaje: 'Ingresa usuario y contraseña' };
  }

  const filaUsuario = db
    .prepare(
      `SELECT id, usuario, password, nombre_completo, rol, activo
       FROM USUARIOS
       WHERE usuario = ?`
    )
    .get(usuarioLimpio);

  if (!filaUsuario) {
    return { ok: false, mensaje: 'Usuario o contraseña incorrectos' };
  }

  // Revisar si está inactivo antes de comparar la contraseña
  if (Number(filaUsuario.activo) !== 1) {
    return { ok: false, mensaje: 'Este usuario se encuentra inactivo' };
  }

  const coincide = bcrypt.compareSync(passwordLimpio, filaUsuario.password);
  if (!coincide) {
    return { ok: false, mensaje: 'Usuario o contraseña incorrectos' };
  }

  return {
    ok: true,
    usuario: {
      id: filaUsuario.id,
      usuario: filaUsuario.usuario,
      nombre_completo: filaUsuario.nombre_completo,
      rol: filaUsuario.rol
    }
  };
}

module.exports = { validarInicioSesion };