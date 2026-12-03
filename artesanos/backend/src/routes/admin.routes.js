const express = require('express');
const { authPool, isPostgresMock } = require('../config/postgres');
const { authenticate, authorizeRoles } = require('../middlewares/auth.middleware');
const { derivePgPassword, hashAppPassword } = require('../utils/pgCredentials');
const { inspeccionarSP } = require('../utils/pgCatalogs');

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

function fechaISO(val) {
  if (!val) return '';
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val.toISOString().slice(0, 10);
  }
  const str = String(val).trim();
  const match = str.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : str.slice(0, 10);
}

async function obtenerMapaAsignaciones(reqDb) {
  const { rows } = await queryConRespaldoAdmin(reqDb, 'SELECT * FROM operacion.vw_asignaciones_sede').catch(() => ({
    rows: [],
  }));
  const mapa = new Map();
  (rows || []).forEach((a) => {
    if (a.idsedetrab !== undefined && a.idsedetrab !== null) {
      mapa.set(Number(a.idsedetrab), a);
    }
  });
  return mapa;
}

async function obtenerMapaOrdenSede(reqDb) {
  const [ordRes, asigMap] = await Promise.all([
    queryConRespaldoAdmin(reqDb, 'SELECT idorden, idsedetrab FROM operacion.Orden').catch(() => ({ rows: [] })),
    obtenerMapaAsignaciones(reqDb),
  ]);
  const mapa = new Map();
  (ordRes.rows || []).forEach((o) => {
    const asig = asigMap.get(Number(o.idsedetrab));
    mapa.set(Number(o.idorden), {
      idsedetrab: Number(o.idsedetrab),
      idsede: asig?.idsede ? Number(asig.idsede) : null,
      nombre_sede: asig?.nombre_sede || null,
    });
  });
  return { mapa, asigMap };
}

function normalizarFilaReporteVentas(r) {
  return {
    estado_venta: r.estado_venta ?? r.estado ?? r.nombre_estado ?? 'Pagada',
    idmetodopagoventa: Number(r.idmetodopagoventa ?? r.id_metodo_pago ?? r.idmetodopago ?? 0) || null,
    metodopago_venta: r.metodopago_venta ?? r.metodo_pago ?? r.metodo ?? 'Efectivo',
    cantidad_ventas: Number(r.cantidad_ventas ?? r.cantidad ?? r.total_transacciones ?? 0),
    total_vendido: Number(r.total_vendido ?? r.total_ventas ?? r.total ?? 0),
  };
}

function normalizarFilaRankingPlatos(r) {
  return {
    idmenuplato: Number(r.idmenuplato ?? r.id_menu_plato ?? r.idplato),
    nombre_plato: r.nombre_plato ?? r.nombre ?? null,
    tipo_plato: r.tipo_plato ?? r.tipo ?? null,
    total_cantidad_vendida: Number(r.total_cantidad_vendida ?? r.cantidad_vendida ?? r.unidades ?? 0),
    numero_ordenes: Number(r.numero_ordenes ?? r.ordenes ?? r.total_ordenes ?? 0),
    total_ingresos: Number(r.total_ingresos ?? r.ingresos ?? r.total_vendido ?? 0),
  };
}

function normalizarFilaRankingClientes(r) {
  return {
    idcliente: Number(r.idcliente ?? r.id_cliente),
    nombre_cliente: r.nombre_cliente ?? r.nombre_completo_cli ?? r.cliente ?? `Cliente #${r.idcliente ?? ''}`,
    telefono_cliente: r.telefono_cliente ?? r.telefono ?? '',
    total_ordenes: Number(r.total_ordenes ?? r.cantidad_ordenes ?? r.pedidos ?? 0),
    ultima_orden: fechaISO(r.ultima_orden ?? r.ultima_orden_fecha),
  };
}

// Reportes gerenciales (funciones SQL con respaldo automático sobre vistas operativas)
router.get('/reportes/ventas-mes', async (req, res) => {
  try {
    const anio = Number(req.query.anio) || new Date().getFullYear();
    const mes = Number(req.query.mes) || new Date().getMonth() + 1;
    const idsede = req.query.idsede ? Number(req.query.idsede) : null;

    if (!Number.isInteger(anio) || !Number.isInteger(mes) || mes < 1 || mes > 12) {
      return res.status(400).json({ error: 'Año y mes válidos son obligatorios' });
    }

    if (isPostgresMock()) {
      const { rows } = await queryConRespaldoAdmin(
        req.db,
        'SELECT * FROM operacion.fn_reporte_ventas_mes($1, $2, $3)',
        [anio, mes, idsede]
      );
      return res.json(rows.map(normalizarFilaReporteVentas));
    }

    try {
      const spInfo = await inspeccionarSP(req.db, 'operacion', 'fn_reporte_ventas_mes');
      if (spInfo && Number(spInfo.pronargs) === 2) {
        if (!idsede) {
          const { rows } = await queryConRespaldoAdmin(
            req.db,
            'SELECT * FROM operacion.fn_reporte_ventas_mes($1::int, $2::int)',
            [anio, mes]
          );
          return res.json(rows.map(normalizarFilaReporteVentas));
        }
      } else {
        const { rows } = await queryConRespaldoAdmin(
          req.db,
          'SELECT * FROM operacion.fn_reporte_ventas_mes($1::int, $2::int, $3::int)',
          [anio, mes, idsede]
        );
        return res.json(rows.map(normalizarFilaReporteVentas));
      }
    } catch (fnErr) {
      console.warn('[reportes/ventas-mes] Respaldo desde vw_ventas_resumen:', fnErr.message);
    }

    const prefix = `${anio}-${String(mes).padStart(2, '0')}`;
    const { rows: ventasRows } = await queryConRespaldoAdmin(
      req.db,
      'SELECT * FROM operacion.vw_ventas_resumen'
    );
    const { mapa: ordenSedeMap, asigMap } = idsede
      ? await obtenerMapaOrdenSede(req.db)
      : { mapa: new Map(), asigMap: new Map() };

    const grupos = new Map();
    (ventasRows || []).forEach((v) => {
      const fecha = fechaISO(v.fecha_venta);
      if (!fecha.startsWith(prefix)) return;

      if (idsede) {
        const asig = v.idsedetrab ? asigMap.get(Number(v.idsedetrab)) : null;
        const ordInfo = v.idorden ? ordenSedeMap.get(Number(v.idorden)) : null;
        const sedeVenta = Number(v.idsede ?? asig?.idsede ?? ordInfo?.idsede ?? 0);
        if (sedeVenta !== idsede) return;
      }

      const estado = String(v.estado_venta || 'Pagada').trim();
      const metodoId = Number(v.idmetodopagoventa || 0) || null;
      const metodo = String(v.metodopago_venta || 'Efectivo').trim();
      const key = `${estado.toLowerCase()}|${metodoId ?? metodo.toLowerCase()}`;

      if (!grupos.has(key)) {
        grupos.set(key, {
          estado_venta: estado,
          idmetodopagoventa: metodoId,
          metodopago_venta: metodo,
          cantidad_ventas: 0,
          total_vendido: 0,
        });
      }
      const g = grupos.get(key);
      g.cantidad_ventas += 1;
      g.total_vendido += Number(v.total_venta || 0);
    });

    res.json(Array.from(grupos.values()));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/reportes/ranking-platos', async (req, res) => {
  try {
    const inicio = fechaISO(req.query.inicio);
    const fin = fechaISO(req.query.fin);
    const idsede = req.query.idsede ? Number(req.query.idsede) : null;

    if (!inicio || !fin) {
      return res.status(400).json({ error: 'Las fechas inicio y fin son obligatorias' });
    }

    if (isPostgresMock()) {
      const { rows } = await queryConRespaldoAdmin(
        req.db,
        'SELECT * FROM operacion.fn_ranking_platos_vendidos($1, $2, $3)',
        [inicio, fin, idsede]
      );
      return res.json(rows.map(normalizarFilaRankingPlatos));
    }

    try {
      const spInfo = await inspeccionarSP(req.db, 'operacion', 'fn_ranking_platos_vendidos');
      if (spInfo && Number(spInfo.pronargs) === 2) {
        if (!idsede) {
          const { rows } = await queryConRespaldoAdmin(
            req.db,
            'SELECT * FROM operacion.fn_ranking_platos_vendidos($1::date, $2::date)',
            [inicio, fin]
          );
          return res.json(rows.map(normalizarFilaRankingPlatos));
        }
      } else {
        const { rows } = await queryConRespaldoAdmin(
          req.db,
          'SELECT * FROM operacion.fn_ranking_platos_vendidos($1::date, $2::date, $3::int)',
          [inicio, fin, idsede]
        );
        return res.json(rows.map(normalizarFilaRankingPlatos));
      }
    } catch (fnErr) {
      console.warn('[reportes/ranking-platos] Respaldo desde vw_cocina_orden_platos:', fnErr.message);
    }

    const [cocinaRes, ordenesRes, sedeAux] = await Promise.all([
      queryConRespaldoAdmin(req.db, 'SELECT * FROM operacion.vw_cocina_orden_platos'),
      queryConRespaldoAdmin(req.db, 'SELECT * FROM operacion.vw_ordenes_detalle').catch(() => ({ rows: [] })),
      idsede ? obtenerMapaOrdenSede(req.db) : Promise.resolve({ mapa: new Map(), asigMap: new Map() }),
    ]);

    const ordenMap = new Map();
    (ordenesRes.rows || []).forEach((o) => ordenMap.set(Number(o.idorden), o));

    const platosMap = new Map();
    const ordenesContadas = new Map();

    (cocinaRes.rows || []).forEach((p) => {
      const ord = ordenMap.get(Number(p.idorden));
      const estOrden = String(p.estado_orden || ord?.estado_orden || '').toLowerCase();
      const estPlato = String(p.estado_ordenplato || '').toLowerCase();
      if (estOrden.includes('cancel') || estOrden.includes('anul')) return;
      if (estPlato.includes('cancel') || estPlato.includes('anul')) return;

      const fecha = fechaISO(p.fecha_orden || ord?.fecha_orden);
      if (!fecha || fecha < inicio || fecha > fin) return;

      if (idsede) {
        const ordInfo = sedeAux.mapa.get(Number(p.idorden));
        const asig = p.idsedetrab ? sedeAux.asigMap.get(Number(p.idsedetrab)) : null;
        const sedeItem = Number(p.idsede ?? ord?.idsede ?? asig?.idsede ?? ordInfo?.idsede ?? 0);
        if (sedeItem !== idsede) return;
      }

      const idPlato = Number(p.idmenuplato);
      if (!Number.isFinite(idPlato)) return;
      if (!platosMap.has(idPlato)) {
        platosMap.set(idPlato, {
          idmenuplato: idPlato,
          total_cantidad_vendida: 0,
          numero_ordenes: 0,
          total_ingresos: 0,
        });
        ordenesContadas.set(idPlato, new Set());
      }
      const entry = platosMap.get(idPlato);
      const cant = Number(p.cantidad_ordenplat ?? p.cantidad ?? 1);
      const unit = Number(p.preciounitario_ordenplat ?? p.preciounitario ?? 0);
      entry.total_cantidad_vendida += cant;
      entry.total_ingresos += cant * unit;
      ordenesContadas.get(idPlato).add(Number(p.idorden));
      entry.numero_ordenes = ordenesContadas.get(idPlato).size;
    });

    const rows = Array.from(platosMap.values()).sort((a, b) => b.total_ingresos - a.total_ingresos);
    res.json(rows);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/reportes/ranking-clientes', async (req, res) => {
  try {
    const inicio = fechaISO(req.query.inicio);
    const fin = fechaISO(req.query.fin);
    const limite = Math.max(1, Math.min(100, Number(req.query.limite) || 10));
    const idsede = req.query.idsede ? Number(req.query.idsede) : null;

    if (!inicio || !fin) {
      return res.status(400).json({ error: 'Las fechas inicio y fin son obligatorias' });
    }

    if (isPostgresMock()) {
      const { rows } = await queryConRespaldoAdmin(
        req.db,
        'SELECT * FROM operacion.fn_ranking_clientes_frecuentes($1, $2, $3, $4)',
        [inicio, fin, limite, idsede]
      );
      return res.json(rows.map(normalizarFilaRankingClientes));
    }

    try {
      const spInfo = await inspeccionarSP(req.db, 'operacion', 'fn_ranking_clientes_frecuentes');
      const pronargs = Number(spInfo?.pronargs || 3);
      if (idsede && pronargs >= 4) {
        const { rows } = await queryConRespaldoAdmin(
          req.db,
          'SELECT * FROM operacion.fn_ranking_clientes_frecuentes($1::date, $2::date, $3::int, $4::int)',
          [inicio, fin, limite, idsede]
        );
        return res.json(rows.map(normalizarFilaRankingClientes));
      }
      if (!idsede) {
        const { rows } = await queryConRespaldoAdmin(
          req.db,
          'SELECT * FROM operacion.fn_ranking_clientes_frecuentes($1::date, $2::date, $3::int)',
          [inicio, fin, limite]
        );
        return res.json(rows.map(normalizarFilaRankingClientes));
      }
    } catch (fnErr) {
      console.warn('[reportes/ranking-clientes] Respaldo desde vw_ordenes_detalle:', fnErr.message);
    }

    const [ordRes, cliRes, sedeAux] = await Promise.all([
      queryConRespaldoAdmin(req.db, 'SELECT * FROM operacion.vw_ordenes_detalle'),
      queryConRespaldoAdmin(req.db, 'SELECT * FROM operacion.vw_clientes_ordenes').catch(() => ({ rows: [] })),
      idsede ? obtenerMapaOrdenSede(req.db) : Promise.resolve({ mapa: new Map(), asigMap: new Map() }),
    ]);

    const clientesById = new Map();
    const clientesByName = new Map();
    (cliRes.rows || []).forEach((c) => {
      if (c.idcliente) clientesById.set(Number(c.idcliente), c);
      if (c.nombre_completo_cli) {
        clientesByName.set(String(c.nombre_completo_cli).trim().toLowerCase(), c);
      }
    });

    const cliMap = new Map();
    (ordRes.rows || []).forEach((o) => {
      const est = String(o.estado_orden || '').toLowerCase();
      if (est.includes('cancel') || est.includes('anul')) return;

      const fecha = fechaISO(o.fecha_orden);
      if (!fecha || fecha < inicio || fecha > fin) return;

      if (idsede) {
        const ordInfo = sedeAux.mapa.get(Number(o.idorden));
        const asig = o.idsedetrab ? sedeAux.asigMap.get(Number(o.idsedetrab)) : null;
        const sedeOrd = Number(o.idsede ?? asig?.idsede ?? ordInfo?.idsede ?? 0);
        if (sedeOrd !== idsede) return;
      }

      const cliRef =
        (o.idcliente ? clientesById.get(Number(o.idcliente)) : null) ||
        (o.nombre_cliente ? clientesByName.get(String(o.nombre_cliente).trim().toLowerCase()) : null);

      const idcliente = Number(o.idcliente ?? cliRef?.idcliente ?? 0) || o.nombre_cliente;
      if (!idcliente) return;

      if (!cliMap.has(idcliente)) {
        cliMap.set(idcliente, {
          idcliente: Number(o.idcliente ?? cliRef?.idcliente ?? 0) || idcliente,
          nombre_cliente: o.nombre_cliente ?? cliRef?.nombre_completo_cli ?? `Cliente #${idcliente}`,
          telefono_cliente: o.telefono_cliente ?? cliRef?.telefono_cliente ?? '',
          total_ordenes: 0,
          ultima_orden: fecha,
        });
      }
      const entry = cliMap.get(idcliente);
      entry.total_ordenes += 1;
      if (fecha > entry.ultima_orden) entry.ultima_orden = fecha;
    });

    const rows = Array.from(cliMap.values())
      .sort((a, b) => b.total_ordenes - a.total_ordenes || String(b.ultima_orden).localeCompare(String(a.ultima_orden)))
      .slice(0, limite);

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