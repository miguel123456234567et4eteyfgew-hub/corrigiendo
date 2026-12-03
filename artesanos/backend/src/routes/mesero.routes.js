const express = require('express');
const { isPostgresMock } = require('../config/postgres');
const { authenticate, authorizeRoles } = require('../middlewares/auth.middleware');
const {
  queryConRespaldo,
  leerCatalogo,
  resolverIdDeCatalogo,
  inspeccionarSP,
} = require('../utils/pgCatalogs');

const router = express.Router();
router.use(authenticate);

const CATALOGO_ESTADO_ORDEN = {
  fkConstraints: ['fk_orden_estado', 'fk_orden_estadoorden', 'orden_idestadoorden_fkey'],
  sourceSchema: 'operacion',
  sourceTable: 'orden',
  colKeywords: ['estado'],
  candidateTables: ['operacion.EstadoOrden', 'operacion.estadoorden'],
  preferredIdCols: ['idestadoorden', 'id_estado_orden', 'idestado', 'id'],
  preferredNameCols: ['estado_orden', 'nombre_estadoorden', 'nombre_estado', 'estado', 'nombre'],
};

const CATALOGO_ESTADO_PLATO = {
  fkConstraints: [
    'fk_ordenplato_estado',
    'fk_ordenplato_estadoordenplato',
    'ordenplato_idestadoordenplato_fkey',
  ],
  sourceSchema: 'operacion',
  sourceTable: 'ordenplato',
  colKeywords: ['estado'],
  candidateTables: [
    'operacion.EstadoOrdenPlato',
    'operacion.EstadoPlato',
    'operacion.estadoordenplato',
    'operacion.estadoplato',
  ],
  preferredIdCols: [
    'idestadoordenplato',
    'idestadoordenplat',
    'idestadoplato',
    'id_estado_orden_plato',
    'idestado',
    'id',
  ],
  preferredNameCols: [
    'estado_ordenplato',
    'estado_ordenplat',
    'estado_plato',
    'nombre_estado',
    'estado',
    'nombre',
  ],
};

async function obtenerMiSedeActiva(req) {
  const { rows } = await queryConRespaldo(
    req.db,
    `SELECT * FROM operacion.vw_asignaciones_sede
     WHERE idcedula = $1 AND LOWER(TRIM(situacion_asignacion)) = 'vigente'`,
    [req.user.idcedula]
  );
  return rows;
}

async function enriquecerOrdenes(reqDb, rows) {
  if (!Array.isArray(rows) || rows.length === 0) {
    return rows;
  }

  const necesitaSedeOCedula =
    !isPostgresMock() && rows.some((r) => !r.idsede || !r.cedula_mesero || !r.idsedetrab);

  const ordenMap = new Map();
  const asigMap = new Map();

  if (necesitaSedeOCedula) {
    try {
      const [ordRes, asigRes] = await Promise.allSettled([
        queryConRespaldo(reqDb, 'SELECT idorden, idsedetrab FROM operacion.Orden'),
        queryConRespaldo(reqDb, 'SELECT * FROM operacion.vw_asignaciones_sede'),
      ]);
      if (ordRes.status === 'fulfilled') {
        (ordRes.value.rows || []).forEach((o) => ordenMap.set(Number(o.idorden), Number(o.idsedetrab)));
      }
      if (asigRes.status === 'fulfilled') {
        (asigRes.value.rows || []).forEach((a) => asigMap.set(Number(a.idsedetrab), a));
      }
    } catch {
      // Ignorar si no hay tablas adicionales
    }
  }

  const platosPorOrden = new Map();
  try {
    const { rows: cocinaRows } = await queryConRespaldo(
      reqDb,
      'SELECT * FROM operacion.vw_cocina_orden_platos'
    );
    (cocinaRows || []).forEach((c) => {
      const key = Number(c.idorden);
      if (!platosPorOrden.has(key)) platosPorOrden.set(key, []);
      platosPorOrden.get(key).push({
        idmenuplato: c.idmenuplato,
        cantidad: Number(c.cantidad_ordenplat ?? c.cantidad ?? 1),
        descripcion: c.descripcion_ordenplat ?? c.descripcion ?? '',
        estado_plato: c.estado_ordenplato ?? c.estado_plato ?? '',
      });
    });
  } catch {
    // Opcional
  }

  return rows.map((r) => {
    const idsedetrab = r.idsedetrab ?? ordenMap.get(Number(r.idorden)) ?? null;
    const asig = idsedetrab ? asigMap.get(Number(idsedetrab)) : null;
    return {
      ...r,
      idsedetrab,
      idsede: r.idsede ?? asig?.idsede ?? null,
      nombre_sede: r.nombre_sede ?? asig?.nombre_sede ?? 'Sede',
      cedula_mesero: r.cedula_mesero ?? r.idcedula ?? asig?.idcedula ?? '',
      platos: platosPorOrden.get(Number(r.idorden)) || r.platos || [],
    };
  });
}

// Catálogos operativos reales (estados de orden y de plato)
router.get('/catalogos', authorizeRoles('Mesero', 'Administrador'), async (req, res) => {
  try {
    const [estOrden, estPlato] = await Promise.all([
      leerCatalogo(req.db, CATALOGO_ESTADO_ORDEN),
      leerCatalogo(req.db, CATALOGO_ESTADO_PLATO),
    ]);
    res.json({
      estadosOrden: estOrden.items,
      estadosPlato: estPlato.items,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Mi asignación de sede vigente (para obtener idsedetrab al registrar orden)
router.get('/mi-sede', authorizeRoles('Mesero', 'Administrador'), async (req, res) => {
  try {
    const rows = await obtenerMiSedeActiva(req);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Listar clientes
router.get('/clientes', authorizeRoles('Mesero', 'Administrador'), async (req, res) => {
  try {
    const { rows } = await queryConRespaldo(req.db, 'SELECT * FROM operacion.vw_clientes_ordenes');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Registrar cliente (solo Mesero)
router.post('/clientes', authorizeRoles('Mesero'), async (req, res) => {
  try {
    const { primer_nombre, segundo_nombre, primer_apellido, segundo_apellido, telefono } = req.body;
    if (!primer_nombre || !primer_apellido || !telefono) {
      return res.status(400).json({ error: 'primer_nombre, primer_apellido y telefono son obligatorios' });
    }
    const params = [
      String(primer_nombre).trim(),
      String(segundo_nombre || '').trim(),
      String(primer_apellido).trim(),
      String(segundo_apellido || '').trim(),
      String(telefono).trim(),
    ];
    try {
      const { rows } = await queryConRespaldo(
        req.db,
        'CALL operacion.sp_registrar_cliente($1, $2, $3, $4, $5, NULL)',
        params
      );
      return res.status(201).json({ idcliente: rows[0]?.p_idcliente_generado ?? null });
    } catch (spErr) {
      if (spErr.code === '42883') {
        await queryConRespaldo(
          req.db,
          'CALL operacion.sp_registrar_cliente($1, $2, $3, $4, $5)',
          params
        );
        return res.status(201).json({ idcliente: null });
      }
      throw spErr;
    }
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Borrar cliente sin órdenes (solo Mesero)
router.delete('/clientes/:id', authorizeRoles('Mesero'), async (req, res) => {
  try {
    await queryConRespaldo(req.db, 'CALL operacion.sp_borrar_cliente($1)', [Number(req.params.id)]);
    res.json({ mensaje: 'Cliente eliminado correctamente' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Ver órdenes detalle (meseros ven su sede; admin ve todas en solo lectura)
router.get('/ordenes', authorizeRoles('Mesero', 'Administrador'), async (req, res) => {
  try {
    const { rows } = await queryConRespaldo(
      req.db,
      'SELECT * FROM operacion.vw_ordenes_detalle ORDER BY fecha_orden DESC, hora_orden DESC'
    );
    const enriquecidas = await enriquecerOrdenes(req.db, rows);

    const rolLower = String(req.user?.rol_usuario || '').trim().toLowerCase();
    const esAdmin = rolLower === 'administrador' || rolLower === 'admin';
    if (!esAdmin) {
      try {
        const misSedes = await obtenerMiSedeActiva(req);
        const miSede = misSedes[0];
        if (miSede?.idsede) {
          const filtradas = enriquecidas.filter((o) => {
            if (o.idsede !== null && o.idsede !== undefined) {
              return Number(o.idsede) === Number(miSede.idsede);
            }
            if (o.nombre_sede && miSede.nombre_sede) {
              return String(o.nombre_sede).trim().toLowerCase() === String(miSede.nombre_sede).trim().toLowerCase();
            }
            return true;
          });
          return res.json(filtradas);
        }
      } catch {
        // Si no pudo consultar sede activa, devolver listado completo enriquecido
      }
    }

    res.json(enriquecidas);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Registrar orden con sus platos (solo Mesero)
router.post('/ordenes', authorizeRoles('Mesero'), async (req, res) => {
  try {
    let { idcliente, idsedetrab, idestadoorden, estado_orden_nombre, estado_plato_nombre, platos } = req.body;
    if (!idsedetrab) {
      const misSedes = await obtenerMiSedeActiva(req).catch(() => []);
      idsedetrab = misSedes[0]?.idsedetrab;
    }

    if (!idcliente || !idsedetrab || !Array.isArray(platos) || platos.length === 0) {
      return res.status(400).json({ error: 'idcliente, idsedetrab y al menos un plato son obligatorios' });
    }

    const [estadoOrdenFinal, estadoPlatoDefault, spInfo] = await Promise.all([
      resolverIdDeCatalogo(req.db, CATALOGO_ESTADO_ORDEN, {
        idRecibido: idestadoorden,
        nombreRecibido: estado_orden_nombre,
        palabrasClave: ['pend', 'inic', 'abiert'],
        fallbackId: 200400001,
      }),
      resolverIdDeCatalogo(req.db, CATALOGO_ESTADO_PLATO, {
        idRecibido: platos[0]?.idestadoordenplato,
        nombreRecibido: platos[0]?.estado_nombre || estado_plato_nombre,
        palabrasClave: ['pend', 'esper', 'prep'],
        fallbackId: 200600001,
      }),
      inspeccionarSP(req.db, 'operacion', 'sp_registrar_orden'),
    ]);

    const prosrc = String(spInfo?.prosrc || '');
    const platosNormalizados = await Promise.all(
      platos.map(async (p) => {
        const estadoPlatoItem =
          p.idestadoordenplato || p.estado_nombre
            ? await resolverIdDeCatalogo(req.db, CATALOGO_ESTADO_PLATO, {
                idRecibido: p.idestadoordenplato,
                nombreRecibido: p.estado_nombre || estado_plato_nombre,
                palabrasClave: ['pend', 'esper', 'prep'],
                fallbackId: estadoPlatoDefault,
              })
            : estadoPlatoDefault;

        const item = {
          idmenuplato: Number(p.idmenuplato),
          cantidad: Number(p.cantidad || 1),
          preciounitario: Number(p.preciounitario || 0),
          descripcion: String(p.descripcion || '').trim(),
          idestadoordenplato: estadoPlatoItem,
        };

        // Si el procedimiento en PostgreSQL usa variantes de nombre de campo en JSONB, incluirlas automáticamente
        if (/\bidestadoordenplat\b/i.test(prosrc)) item.idestadoordenplat = estadoPlatoItem;
        if (/\bidestadoplato\b/i.test(prosrc)) item.idestadoplato = estadoPlatoItem;
        if (/\bid_estado_orden_plato\b/i.test(prosrc)) item.id_estado_orden_plato = estadoPlatoItem;
        if (/\bidestado\b/i.test(prosrc)) item.idestado = estadoPlatoItem;
        if (/\bcantidad_ordenplat\b/i.test(prosrc)) item.cantidad_ordenplat = item.cantidad;
        if (/\bpreciounitario_ordenplat\b/i.test(prosrc)) item.preciounitario_ordenplat = item.preciounitario;
        if (/\bdescripcion_ordenplat\b/i.test(prosrc)) item.descripcion_ordenplat = item.descripcion;

        return item;
      })
    );

    const usaCuatroParams = spInfo && Number(spInfo.pronargs) === 4;
    if (usaCuatroParams) {
      await queryConRespaldo(
        req.db,
        'CALL operacion.sp_registrar_orden($1, $2, $3, $4::jsonb)',
        [Number(idcliente), Number(idsedetrab), estadoOrdenFinal, JSON.stringify(platosNormalizados)]
      );
      return res.status(201).json({ idorden: null });
    }

    try {
      const { rows } = await queryConRespaldo(
        req.db,
        'CALL operacion.sp_registrar_orden($1, $2, $3, $4::jsonb, NULL)',
        [Number(idcliente), Number(idsedetrab), estadoOrdenFinal, JSON.stringify(platosNormalizados)]
      );
      return res.status(201).json({ idorden: rows[0]?.p_idorden_generada ?? null });
    } catch (spErr) {
      if (spErr.code === '42883') {
        await queryConRespaldo(
          req.db,
          'CALL operacion.sp_registrar_orden($1, $2, $3, $4::jsonb)',
          [Number(idcliente), Number(idsedetrab), estadoOrdenFinal, JSON.stringify(platosNormalizados)]
        );
        return res.status(201).json({ idorden: null });
      }
      throw spErr;
    }
  } catch (err) {
    if (err.code === '23503') {
      return res.status(400).json({
        error: `${err.message}. Verifica que los catálogos de estado en PostgreSQL tengan registros válidos y que sp_registrar_orden use el idestadoordenplato enviado en p_platos.`,
      });
    }
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;