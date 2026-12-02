const db = require('./db/conexion');

const ETIQUETAS_MOTIVO = {
  producto_danado: 'Producto dañado',
  error_cobro: 'Error de cobro',
  producto_equivocado: 'Producto equivocado',
  otro: 'Otro:'
};

function agregarFiltroFolio(folioInput, condiciones, parametros) {

  const texto = String(folioInput || '').trim();

  if (!texto) return;

  const conPrefijo = texto.match(/^([DV])\s*-?\s*(\d+)$/i);

  if (conPrefijo) {

    const numero = Number(conPrefijo[2]);

    if (conPrefijo[1].toUpperCase() === 'D') {

      condiciones.push('d.folio = ?');
      parametros.push(numero);

    } else {

      condiciones.push('d.venta_folio = ?');
      parametros.push(numero);

    }

    return;
  }

  // Si solamente escriben números, busca en ambos folios.
  if (/^\d+$/.test(texto)) {

    const numero = Number(texto);

    condiciones.push('(d.folio = ? OR d.venta_folio = ?)');

    parametros.push(numero, numero);

    return;
  }

  const patron = `%${texto.toUpperCase()}%`;

  condiciones.push("(UPPER(printf('D-%04d', d.folio)) LIKE ? OR UPPER(printf('V-%04d', d.venta_folio)) LIKE ?)");
  parametros.push(patron, patron);
}

function validarFecha(fecha) {
  if (!fecha) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    return false;
  }
  const [anio, mes, dia] = fecha.split('-').map(Number);
  const date = new Date(Date.UTC(anio, mes - 1, dia));
  return (
    date.getUTCFullYear() === anio &&
    date.getUTCMonth() === mes - 1 &&
    date.getUTCDate() === dia
  );
}

function listarDevoluciones({
  folio = '',
  fechaInicial = '',
  fechaFinal = '',
  motivo = '',
  pagina = 1,
  limite = 10
} = {}) {

  const condiciones = [];
  const parametros = [];

  // filtro por folio
  agregarFiltroFolio(
    folio,
    condiciones,
    parametros
  );

  //filtros por fecha
  const inicio = String(fechaInicial || '').trim();
  const fin = String(fechaFinal || '').trim();
  if (!validarFecha(inicio) || !validarFecha(fin)) {
    return {
      ok: false,
      mensaje: 'Una de las fechas no tiene un formato válido'
    };
  }
  if (inicio && fin && inicio > fin) {
    return {
      ok: false,
      mensaje: 'La fecha inicial no puede ser posterior a la fecha final'
    };
  }
  if (inicio) {
    condiciones.push('substr(d.fecha_hora, 1, 10) >= ?');
    parametros.push(inicio);
  }
  if (fin) {
    condiciones.push('substr(d.fecha_hora, 1, 10) <= ?');
    parametros.push(fin);
  }
  // Filtro por motivo.
  const claveMotivo = String(motivo || '').trim();
  if (claveMotivo) {
    const etiqueta = ETIQUETAS_MOTIVO[claveMotivo];
    if (!etiqueta) {
      return {
        ok: false,
        mensaje: 'El motivo seleccionado no es válido'
      };
    }
    condiciones.push('d.motivo LIKE ?');
    parametros.push(`%${etiqueta}%`);
  }
  const whereSQL = condiciones.length
    ? `WHERE ${condiciones.join(' AND ')}`
    : '';
  // Resumen de devoluciones.
  const resumen = db.prepare(
    `SELECT
       COUNT(*) AS devoluciones_registradas,
       COALESCE(SUM(d.total_devuelto), 0) AS importe_devuelto
     FROM DEVOLUCIONES d
     ${whereSQL}`
  ).get(...parametros);
  const totalRegistros = Number(
    resumen?.devoluciones_registradas || 0
  );
  //configuración de paginación
  const tamPagina = Math.min(
    100,
    Math.max(1, Number.parseInt(limite, 10) || 10)
  );
  const totalPaginas = Math.max(1,Math.ceil(totalRegistros / tamPagina));
  const paginaActual = Math.min( Math.max(1, Number.parseInt(pagina, 10) || 1), totalPaginas );
  const offset = (paginaActual - 1) * tamPagina;
  // Consultar devoluciones
  const filas = db.prepare(
    `SELECT
       d.folio,
       d.fecha_hora,
       d.venta_folio,
       u.usuario AS usuario,
       COALESCE(SUM(dd.cantidad), 0) AS unidades,
       d.total_devuelto AS importe_ajustado,
       d.motivo
     FROM DEVOLUCIONES d
     JOIN USUARIOS u ON u.id = d.usuario_id
     LEFT JOIN DETALLE_DEVOLUCIONES dd
       ON dd.devolucion_folio = d.folio
     ${whereSQL}
     GROUP BY
       d.folio,
       d.fecha_hora,
       d.venta_folio,
       u.usuario,
       d.total_devuelto,
       d.motivo
     ORDER BY d.folio DESC
     LIMIT ? OFFSET ?`
  ).all(...parametros, tamPagina, offset);

  // Dar formato a los registros
  const devoluciones = filas.map((fila) => ({
    folio: Number(fila.folio),
    folioFormateado:
      `D-${String(fila.folio).padStart(4, '0')}`,
    fecha_hora: fila.fecha_hora,
    venta_folio: Number(fila.venta_folio),
    ventaFolioFormateado:
      `V-${String(fila.venta_folio).padStart(4, '0')}`,
    usuario: fila.usuario,
    unidades: Number(fila.unidades || 0),
    importe_ajustado: Number(
      fila.importe_ajustado || 0
    ),
    motivo: fila.motivo || ''
  }));
  const desde = totalRegistros === 0
    ? 0
    : offset + 1;
  const hasta = Math.min(
    offset + devoluciones.length,
    totalRegistros
  );
  return {
    ok: true,
    devoluciones,
    resumen: {
      devolucionesRegistradas: totalRegistros,
      importeDevuelto: Number(resumen?.importe_devuelto || 0) },
    paginacion: {
      pagina: paginaActual,
      limite: tamPagina,
      totalPaginas,
      totalRegistros,
      desde,
      hasta
    }
  };
}


function obtenerDetalleDevolucion(folioInput) {
  const limpio = String(folioInput || '')
    .trim()
    .replace(/^d\s*-?\s*/i, '');
  const folio = Number(limpio);
  if (!Number.isInteger(folio) || folio <= 0) {
    return {
      ok: false,
      mensaje: 'Folio de devolución no válido'
    };
  }

  //consultar encabezado de devolucion
  const devolucion = db.prepare(
    `SELECT
       d.folio,
       d.fecha_hora,
       d.venta_folio,
       u.usuario AS usuario,
       u.nombre_completo AS nombre_usuario,
       d.motivo,
       d.total_devuelto
     FROM DEVOLUCIONES d
     JOIN USUARIOS u ON u.id = d.usuario_id
     WHERE d.folio = ?`
  ).get(folio);

  if (!devolucion) {
    return {
      ok: false,
      mensaje: 'No se encontró la devolución solicitada'
    };
  }

  //consultar productos devueltos
  const items = db.prepare(
    `SELECT
       dd.producto_id,
       p.codigo_consulta,
       p.nombre,
       dd.cantidad,
       dd.precio_unitario,
       dd.importe
     FROM DETALLE_DEVOLUCIONES dd
     JOIN PRODUCTOS p ON p.id = dd.producto_id
     WHERE dd.devolucion_folio = ?
     ORDER BY dd.rowid ASC`
  ).all(folio).map((item) => ({
    producto_id: Number(item.producto_id),
    codigo_consulta: item.codigo_consulta,
    nombre: item.nombre,
    cantidad: Number(item.cantidad || 0),
    precio_unitario: Number(
      item.precio_unitario || 0
    ),
    importe: Number(item.importe || 0)
  }));
  return {
    ok: true,
    devolucion: {
      folio: Number(devolucion.folio),
      folioFormateado:
        `D-${String(devolucion.folio).padStart(4, '0')}`,
      fecha_hora: devolucion.fecha_hora,
      venta_folio: Number(devolucion.venta_folio),
      ventaFolioFormateado:
        `V-${String(devolucion.venta_folio).padStart(4, '0')}`,
      usuario: devolucion.usuario,
      nombre_usuario: devolucion.nombre_usuario,
      motivo: devolucion.motivo || '',
      total_devuelto: Number(
        devolucion.total_devuelto || 0
      ),
      unidades: items.reduce(
        (total, item) => total + item.cantidad,
        0
      ),
      items
    }
  };
}

module.exports = { listarDevoluciones,obtenerDetalleDevolucion};