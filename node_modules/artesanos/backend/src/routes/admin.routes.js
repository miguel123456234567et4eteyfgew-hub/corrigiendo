const express = require('express');
const { authPool, isPostgresMock } = require('../config/postgres');
const { authenticate, authorizeRoles } = require('../middlewares/auth.middleware');
const { derivePgPassword, hashAppPassword } = require('../utils/pgCredentials');

const router = express.Router();
router.use(authenticate, authorizeRoles('Administrador'));

function normalizarTextoClave(valor = '') {
  return String(valor || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

function toNullableInt(val) {
  if (val === undefined || val === null || val === '') return null;
  const num = Number(val);
  return Number.isInteger(num) && num > 0 ? num : null;
}

async function queryConRespaldoAdmin(reqDb, sql, params = []) {
  try {
    return await reqDb.query(sql, params);
  } catch (err) {
    if (err.code === '42501' || err.code === '28P01' || err.code === '28000') {
      return await authPool.query(sql, params);
    }
    throw err;
  }
}

async function consultarCatalogosSeguridad(reqDb) {
  const [rolesRes, cargosRes, estadosRes] = await Promise.allSettled([
    queryConRespaldoAdmin(reqDb, 'SELECT * FROM seguridad.RolUsuario'),
    queryConRespaldoAdmin(reqDb, 'SELECT * FROM seguridad.CargoTrabajador'),
    queryConRespaldoAdmin(reqDb, 'SELECT * FROM seguridad.EstadoTrabajador'),
  ]);

  const mapRows = (res, idKeys, nameKeys) => {
    if (res.status !== 'fulfilled') return [];
    return (res.value.rows || [])
      .map((r) => {
        const idKey = idKeys.find((k) => r[k] !== undefined && r[k] !== null);
        const nameKey = nameKeys.find((k) => r[k] !== undefined && r[k] !== null);
        return {
          id: idKey ? Number(r[idKey]) : null,
          nombre: nameKey ? String(r[nameKey]).trim() : '',
        };
      })
      .filter((item) => Number.isInteger(item.id) && item.id > 0 && item.nombre);
  };

  return {
    roles: mapRows(rolesRes, ['idrolusuario', 'id_rol_usuario', 'id'], ['rol_usuario', 'nombre_rolusuario', 'nombre_rol', 'nombre']),
    cargos: mapRows(cargosRes, ['idcargotrab', 'id_cargo_trab', 'id'], ['cargo_trabajador', 'nombre_cargotrab', 'nombre_cargo', 'nombre']),
    estadosTrabajador: mapRows(estadosRes, ['idestadotrab', 'id_estado_trab', 'id'], ['estado_trabajador', 'nombre_estadotrab', 'nombre_estado', 'nombre']),
  };
}

function resolverIdCatalogo(lista, idRecibido, nombreRecibido) {
  const idNum = toNullableInt(idRecibido);
  if (lista.length === 0) return idNum;
  if (nombreRecibido) {
    const claveBuscada = normalizarTextoClave(nombreRecibido);
    const aliases = [claveBuscada];
    if (claveBuscada === 'cocinero' || claveBuscada === 'cocina') {
      aliases.push('cocinero', 'cocina');
    }
    if (claveBuscada === 'administrador' || claveBuscada === 'admin') {
      aliases.push('administrador', 'admin');
    }
    const porNombre = lista.find((item) => aliases.includes(normalizarTextoClave(item.nombre)));
    if (porNombre) return porNombre.id;
  }
  if (idNum && lista.some((item) => item.id === idNum)) {
    return idNum;
  }
  return null;
}

async function enriquecerUsuariosDesdeTablas(reqDb, rows) {
  if (isPostgresMock() || !Array.isArray(rows) || rows.length === 0) {
    return rows;
  }
  const necesitaDetalle = rows.some(
    (r) =>
      r.primer_nombre_trab === undefined ||
      r.primer_apellido_trab === undefined ||
      r.idrolusuario === undefined ||
      r.idcargotrab === undefined ||
      r.idestadotrab === undefined
  );
  if (!necesitaDetalle) return rows;

  try {
    const [trabRes, usuRes, telRes] = await Promise.allSettled([
      queryConRespaldoAdmin(
        reqDb,
        `SELECT idcedula, idcargotrab, correo_trabajador, idestadotrab,
                primer_nombre_trab, segundo_nombre_trab, primer_apellido_trab, segundo_apellido_trab
         FROM seguridad.Trabajador`
      ),
      queryConRespaldoAdmin(
        reqDb,
        `SELECT idusuario, idcedula, nombre_usuario, idrolusuario, estado_usuario
         FROM seguridad.Usuario`
      ),
      queryConRespaldoAdmin(
        reqDb,
        `SELECT idcedula, telefono_trabajador, estado_telefonotrab
         FROM seguridad.TelefonoTrabajador
         WHERE LOWER(COALESCE(estado_telefonotrab, 'activo')) = 'activo'`
      ),
    ]);

    const trabByCedula = new Map();
    if (trabRes.status === 'fulfilled') {
      (trabRes.value.rows || []).forEach((t) => trabByCedula.set(String(t.idcedula).trim(), t));
    }
    const usuById = new Map();
    if (usuRes.status === 'fulfilled') {
      (usuRes.value.rows || []).forEach((u) => usuById.set(Number(u.idusuario), u));
    }
    const telByCedula = new Map();
    if (telRes.status === 'fulfilled') {
      (telRes.value.rows || []).forEach((t) => {
        const key = String(t.idcedula).trim();
        if (!telByCedula.has(key) && t.telefono_trabajador) {
          telByCedula.set(key, String(t.telefono_trabajador).trim());
        }
      });
    }

    return rows.map((r) => {
      const cedulaKey = String(r.idcedula || '').trim();
      const trab = trabByCedula.get(cedulaKey);
      const usu = usuById.get(Number(r.idusuario));
      const tel = telByCedula.get(cedulaKey);
      return {
        ...r,
        primer_nombre_trab: r.primer_nombre_trab ?? trab?.primer_nombre_trab ?? '',
        segundo_nombre_trab: r.segundo_nombre_trab ?? trab?.segundo_nombre_trab ?? '',
        primer_apellido_trab: r.primer_apellido_trab ?? trab?.primer_apellido_trab ?? '',
        segundo_apellido_trab: r.segundo_apellido_trab ?? trab?.segundo_apellido_trab ?? '',
        correo_trabajador: r.correo_trabajador ?? trab?.correo_trabajador ?? '',
        telefono_trabajador: r.telefono_trabajador ?? tel ?? '',
        idcargotrab: r.idcargotrab ?? trab?.idcargotrab ?? null,
        idestadotrab: r.idestadotrab ?? trab?.idestadotrab ?? null,
        idrolusuario: r.idrolusuario ?? usu?.idrolusuario ?? null,
        estado_usuario: r.estado_usuario ?? usu?.estado_usuario ?? 'Activo',
      };
    });
  } catch {
    return rows;
  }
}

// Catálogos de seguridad (roles, cargos, estados)
router.get('/catalogos', async (req, res) => {
  try {
    const catalogos = await consultarCatalogosSeguridad(req.db);
    res.json(catalogos);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Listar trabajadores/usuarios
router.get('/usuarios', async (req, res) => {
  try {
    const { rows } = await queryConRespaldoAdmin(req.db, 'SELECT * FROM seguridad.vw_usuarios_trabajadores');
    const enriquecidos = await enriquecerUsuariosDesdeTablas(req.db, rows);
    res.json(enriquecidos);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Crear Trabajador + Usuario App + Usuario propio en PostgreSQL (para cocinero, mesero, cajero, admin)
router.post('/usuarios', async (req, res) => {
  try {
    const {
      idcedula, idcargotrab, correo, idestadotrab,
      primer_nombre, segundo_nombre, primer_apellido, segundo_apellido,
      telefono, nombre_usuario, contrasenia, idrolusuario,
      rol_nombre, cargo_nombre, estado_nombre,
    } = req.body;

    if (!idcedula || !correo || !primer_nombre || !primer_apellido || !nombre_usuario || !contrasenia) {
      return res.status(400).json({ error: 'Cédula, nombres, apellidos, correo, usuario y contraseña son obligatorios' });
    }

    const catalogos = await consultarCatalogosSeguridad(req.db);
    const cargoId = resolverIdCatalogo(catalogos.cargos, idcargotrab, cargo_nombre || rol_nombre) ?? toNullableInt(idcargotrab);
    const estadoId = resolverIdCatalogo(catalogos.estadosTrabajador, idestadotrab, estado_nombre || 'Activo') ?? toNullableInt(idestadotrab);
    const rolId = resolverIdCatalogo(catalogos.roles, idrolusuario, rol_nombre || cargo_nombre) ?? toNullableInt(idrolusuario);

    const appPassHash = hashAppPassword(contrasenia);
    const pgPass = derivePgPassword(idcedula);

    const spParams = [
      idcedula, cargoId, correo, estadoId,
      primer_nombre, segundo_nombre || '', primer_apellido, segundo_apellido || '',
      String(telefono || '').replace(/\D/g, ''), nombre_usuario, appPassHash, rolId, pgPass,
    ];

    try {
      const { rows } = await queryConRespaldoAdmin(
        req.db,
        `CALL seguridad.sp_registrar_trabajador_y_usuario(
          $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13, NULL, NULL
        )`,
        spParams
      );
      return res.status(201).json({
        idusuario: rows[0]?.p_idusuario_generado ?? null,
        pg_username: rows[0]?.p_pg_username ?? null,
      });
    } catch (spErr) {
      if (spErr.code === '42883') {
        await queryConRespaldoAdmin(
          req.db,
          `CALL seguridad.sp_registrar_trabajador_y_usuario(
            $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13
          )`,
          spParams
        );
        return res.status(201).json({ idusuario: null, pg_username: null });
      }
      throw spErr;
    }
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Actualizar información de trabajador y usuario
router.put('/usuarios/:idusuario', async (req, res) => {
  try {
    const idusuario = Number(req.params.idusuario);
    if (!Number.isInteger(idusuario) || idusuario <= 0) {
      return res.status(400).json({ error: 'ID de usuario inválido' });
    }

    const {
      idcargotrab,
      correo,
      idestadotrab,
      primer_nombre,
      segundo_nombre,
      primer_apellido,
      segundo_apellido,
      telefono,
      nombre_usuario,
      idrolusuario,
      rol_nombre,
      cargo_nombre,
      estado_nombre,
    } = req.body || {};

    if (!String(primer_nombre || '').trim() || !String(primer_apellido || '').trim() || !String(correo || '').trim()) {
      return res.status(400).json({
        error: 'Primer nombre, primer apellido y correo electrónico son obligatorios',
      });
    }

    const telefonoLimpio = telefono !== undefined && telefono !== null
      ? String(telefono).replace(/\D/g, '').trim()
      : '';
    if (telefonoLimpio && !/^[0-9]{10}$/.test(telefonoLimpio)) {
      return res.status(400).json({
        error: `El teléfono debe tener exactamente 10 dígitos numéricos (recibido: ${telefonoLimpio}).`,
      });
    }

    const catalogos = await consultarCatalogosSeguridad(req.db);
    const cargoId = resolverIdCatalogo(catalogos.cargos, idcargotrab, cargo_nombre || rol_nombre);
    const estadoId = resolverIdCatalogo(catalogos.estadosTrabajador, idestadotrab, estado_nombre);
    const rolId = resolverIdCatalogo(catalogos.roles, idrolusuario, rol_nombre || cargo_nombre);

    const pSegundoNombre = segundo_nombre === undefined || segundo_nombre === null ? null : String(segundo_nombre).trim();
    const pSegundoApellido = segundo_apellido === undefined || segundo_apellido === null ? null : String(segundo_apellido).trim();
    const pUsuario = nombre_usuario ? String(nombre_usuario).trim() : null;

    await queryConRespaldoAdmin(
      req.db,
      `CALL seguridad.sp_actualizar_trabajador_y_usuario(
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11
      )`,
      [
        idusuario,
        cargoId,
        String(correo).trim().toLowerCase(),
        estadoId,
        String(primer_nombre).trim(),
        pSegundoNombre,
        String(primer_apellido).trim(),
        pSegundoApellido,
        telefonoLimpio || null,
        pUsuario,
        rolId,
      ]
    );

    let usuarioActualizado = null;
    try {
      const { rows } = await queryConRespaldoAdmin(
        req.db,
        'SELECT * FROM seguridad.vw_usuarios_trabajadores WHERE idusuario = $1',
        [idusuario]
      );
      const enriquecidos = await enriquecerUsuariosDesdeTablas(req.db, rows);
      usuarioActualizado = enriquecidos[0] || null;
    } catch {
      // No bloquear respuesta si la relectura falla
    }

    res.json({
      mensaje: 'Información del trabajador actualizada correctamente',
      usuario: usuarioActualizado,
    });
  } catch (err) {
    if (err.code === '42883') {
      return res.status(400).json({
        error: 'Falta crear el procedimiento seguridad.sp_actualizar_trabajador_y_usuario en PostgreSQL',
      });
    }
    res.status(400).json({ error: err.message });
  }
});

// Inhabilitar usuario
router.put('/usuarios/:idusuario/inhabilitar', async (req, res) => {
  try {
    const idusuario = Number(req.params.idusuario);
    if (!Number.isInteger(idusuario) || idusuario <= 0) {
      return res.status(400).json({ error: 'ID de usuario inválido' });
    }
    await req.db.query('CALL seguridad.sp_inhabilitar_usuario($1)', [idusuario]);
    res.json({ mensaje: 'Usuario inhabilitado correctamente' });
  } catch (err) {
    if (err.code === '42883') {
      return res.status(400).json({
        error: 'Falta el procedimiento seguridad.sp_inhabilitar_usuario(int) en PostgreSQL',
      });
    }
    res.status(400).json({ error: err.message });
  }
});

function normalizarEstadoSede(valor) {
  if (typeof valor === 'boolean') return valor ? 'Activo' : 'Inactivo';
  if (typeof valor === 'number') {
    if (valor === 0 || valor === 2 || String(valor).endsWith('2')) return 'Inactivo';
    return 'Activo';
  }
  const str = String(valor ?? 'Activo').trim().toLowerCase();
  if (str === 'inactivo' || str === 'inactiva' || str === 'false' || str === '0') {
    return 'Inactivo';
  }
  return 'Activo';
}

function normalizarFilaSede(r) {
  const idsede = Number(r.idsede ?? r.id_sede ?? r.id);
  const nombre_sede = String(
    r.nombre_sede ?? r.nombresede ?? r.nombre ?? r.nombre_sucursal ?? `Sede #${idsede}`
  ).trim();
  const rawEstado = r.estado_sede ?? r.estadosede ?? r.estado ?? r.nombre_estado ?? r.idestadosede;
  return {
    idsede,
    nombre_sede,
    estado_sede: normalizarEstadoSede(rawEstado),
  };
}

async function consultarCatalogoSedes(reqDb) {
  const consultas = [
    { pool: reqDb, sql: 'SELECT * FROM operacion.vw_sedes' },
    { pool: reqDb, sql: 'SELECT * FROM operacion.sede' },
    { pool: authPool, sql: 'SELECT * FROM operacion.vw_sedes' },
    { pool: authPool, sql: 'SELECT * FROM operacion.sede' },
    { pool: reqDb, sql: 'SELECT * FROM operacion.sedes' },
    { pool: authPool, sql: 'SELECT * FROM operacion.sedes' },
  ];

  let ultimoError = null;
  for (const { pool, sql } of consultas) {
    try {
      const { rows } = await pool.query(sql);
      return rows
        .map(normalizarFilaSede)
        .filter((s) => Number.isFinite(s.idsede) && s.idsede > 0)
        .sort((a, b) => a.idsede - b.idsede);
    } catch (err) {
      ultimoError = err;
    }
  }

  // Último respaldo: derivar desde vw_asignaciones_sede si aún no existe vista/tabla directa legible
  const { rows: asigs } = await reqDb.query('SELECT * FROM operacion.vw_asignaciones_sede');
  console.warn(
    '[admin/sedes] No se pudo consultar operacion.vw_sedes ni operacion.sede:',
    ultimoError?.message || 'sin detalle'
  );
  const mapa = new Map();
  asigs.forEach((a) => {
    const id = Number(a.idsede);
    if (Number.isFinite(id) && id > 0 && !mapa.has(id)) {
      mapa.set(id, {
        idsede: id,
        nombre_sede: a.nombre_sede,
        estado_sede: normalizarEstadoSede(a.estado_sede),
      });
    }
  });
  return Array.from(mapa.values()).sort((a, b) => a.idsede - b.idsede);
}

// Sedes (catálogo)
router.get('/sedes', async (req, res) => {
  try {
    const sedes = await consultarCatalogoSedes(req.db);
    res.json(sedes);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/sedes', async (req, res) => {
  try {
    const nombre_sede = String(req.body?.nombre_sede || '').trim();
    const estadoRaw = String(req.body?.estado_sede || 'Activo').trim();
    const estado_sede = estadoRaw.toLowerCase() === 'inactivo' ? 'Inactivo' : 'Activo';

    if (!nombre_sede || nombre_sede.length < 2) {
      return res.status(400).json({ error: 'El nombre de la sede es obligatorio (mínimo 2 caracteres)' });
    }
    if (nombre_sede.length > 100) {
      return res.status(400).json({ error: 'El nombre de la sede no puede superar los 100 caracteres' });
    }

    const { rows } = await req.db.query(
      'CALL operacion.sp_crear_sede($1, $2, NULL)',
      [nombre_sede, estado_sede]
    );

    res.status(201).json({
      idsede: rows[0]?.p_idsede_generada ?? null,
      nombre_sede,
      estado_sede,
    });
  } catch (err) {
    if (err.code === '42883') {
      return res.status(400).json({
        error: 'Falta crear el procedimiento operacion.sp_crear_sede(varchar, varchar, out int) en PostgreSQL',
      });
    }
    res.status(400).json({ error: err.message });
  }
});

// Asignaciones de sede
router.get('/sedes/asignaciones', async (req, res) => {
  try {
    const { rows } = await req.db.query('SELECT * FROM operacion.vw_asignaciones_sede');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/sedes/asignaciones', async (req, res) => {
  try {
    const idcedula = String(req.body?.idcedula || '').trim();
    const idsede = Number(req.body?.idsede);
    const fechainicio = req.body?.fechainicio ? String(req.body.fechainicio).slice(0, 10) : new Date().toISOString().slice(0, 10);

    if (!idcedula || !Number.isInteger(idsede) || idsede <= 0) {
      return res.status(400).json({ error: 'idcedula e idsede válidos son obligatorios' });
    }

    try {
      const { rows } = await req.db.query(
        'CALL operacion.sp_asignar_sede_trabajador($1, $2, $3, NULL)',
        [idcedula, idsede, fechainicio]
      );
      return res.status(201).json({
        idsedetrab: rows[0]?.p_idsedetrab_generado ?? null,
        mensaje: 'Sede asignada correctamente',
      });
    } catch (spErr) {
      // Respaldo si el procedimiento en PostgreSQL fue definido sin parámetro OUT (3 parámetros)
      if (spErr.code === '42883') {
        await req.db.query(
          'CALL operacion.sp_asignar_sede_trabajador($1, $2, $3)',
          [idcedula, idsede, fechainicio]
        );
        return res.status(201).json({
          idsedetrab: null,
          mensaje: 'Sede asignada correctamente',
        });
      }
      throw spErr;
    }
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.put('/sedes/asignaciones/:idsedetrab/finalizar', async (req, res) => {
  try {
    await req.db.query('CALL operacion.sp_finalizar_asignacion_sede($1, $2)', [
      Number(req.params.idsedetrab),
      req.body.fechafin,
    ]);
    res.json({ mensaje: 'Asignación finalizada' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.put('/sedes/:idsede', async (req, res) => {
  try {
    const idsede = Number(req.params.idsede);
    if (!Number.isInteger(idsede) || idsede <= 0) {
      return res.status(400).json({ error: 'ID de sede inválido' });
    }

    let nombre_sede = req.body?.nombre_sede !== undefined ? String(req.body.nombre_sede).trim() : null;
    let estado_sede = req.body?.estado_sede !== undefined ? String(req.body.estado_sede).trim() : null;

    if (nombre_sede === null || estado_sede === null) {
      try {
        const catalogo = await consultarCatalogoSedes(req.db);
        const actual = catalogo.find((s) => s.idsede === idsede);
        if (actual) {
          if (nombre_sede === null) nombre_sede = actual.nombre_sede;
          if (estado_sede === null) estado_sede = actual.estado_sede;
        }
      } catch {
        // Si no pudo consultar catálogo, continuará con lo recibido en body
      }
    }

    if (!nombre_sede || nombre_sede.length < 2) {
      return res.status(400).json({ error: 'El nombre de la sede es obligatorio (mínimo 2 caracteres)' });
    }
    if (nombre_sede.length > 100) {
      return res.status(400).json({ error: 'El nombre de la sede no puede superar los 100 caracteres' });
    }

    const estadoNormalizado =
      String(estado_sede || 'Activo').toLowerCase() === 'inactivo' ? 'Inactivo' : 'Activo';

    await req.db.query('CALL operacion.sp_actualizar_sede($1, $2, $3)', [
      idsede,
      nombre_sede,
      estadoNormalizado,
    ]);

    res.json({
      idsede,
      nombre_sede,
      estado_sede: estadoNormalizado,
      mensaje: 'Sede actualizada correctamente',
    });
  } catch (err) {
    if (err.code === '42883') {
      return res.status(400).json({
        error: 'Falta crear el procedimiento operacion.sp_actualizar_sede(int, varchar, varchar) en PostgreSQL',
      });
    }
    res.status(400).json({ error: err.message });
  }
});

router.delete('/sedes/:idsede', async (req, res) => {
  try {
    const idsede = Number(req.params.idsede);
    if (!Number.isInteger(idsede) || idsede <= 0) {
      return res.status(400).json({ error: 'ID de sede inválido' });
    }
    await req.db.query('CALL operacion.sp_borrar_sede($1)', [idsede]);
    res.json({ mensaje: 'Sede eliminada correctamente' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Reportes gerenciales (funciones SQL)
router.get('/reportes/ventas-mes', async (req, res) => {
  try {
    const { anio, mes, idsede } = req.query;
    const { rows } = await queryConRespaldoAdmin(
      req.db,
      'SELECT * FROM operacion.fn_reporte_ventas_mes($1, $2, $3)',
      [Number(anio), Number(mes), idsede ? Number(idsede) : null]
    );
    res.json(rows);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/reportes/ranking-platos', async (req, res) => {
  try {
    const { inicio, fin, idsede } = req.query;
    const { rows } = await queryConRespaldoAdmin(
      req.db,
      'SELECT * FROM operacion.fn_ranking_platos_vendidos($1, $2, $3)',
      [inicio, fin, idsede ? Number(idsede) : null]
    );
    res.json(rows);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/reportes/ranking-clientes', async (req, res) => {
  try {
    const { inicio, fin, limite } = req.query;
    const { rows } = await queryConRespaldoAdmin(
      req.db,
      'SELECT * FROM operacion.fn_ranking_clientes_frecuentes($1, $2, $3)',
      [inicio, fin, limite ? Number(limite) : 10]
    );
    res.json(rows);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Vistas de auditoría
router.get('/auditoria/ventas', async (req, res) => {
  try {
    const { rows } = await queryConRespaldoAdmin(req.db, 'SELECT * FROM auditoria.vw_log_venta');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/auditoria/inventario', async (req, res) => {
  try {
    const { rows } = await queryConRespaldoAdmin(req.db, 'SELECT * FROM auditoria.vw_log_inventario_producto');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;