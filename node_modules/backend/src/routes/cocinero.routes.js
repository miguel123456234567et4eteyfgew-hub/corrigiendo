const express = require('express');
const { authenticate, authorizeRoles } = require('../middlewares/auth.middleware');
const {
  queryConRespaldo,
  leerCatalogo,
  resolverIdDeCatalogo,
  inspeccionarSP,
} = require('../utils/pgCatalogs');

const router = express.Router();
router.use(authenticate);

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
  preferredIdCols: ['idestadoordenplato', 'idestadoordenplat', 'idestadoplato', 'id_estado_orden_plato', 'id'],
  preferredNameCols: ['estado_ordenplato', 'estado_ordenplat', 'estado_plato', 'nombre_estado', 'estado', 'nombre'],
};

const CATALOGO_TIPO_INV = {
  fkConstraints: ['fk_inventario_tipo', 'fk_inventario_tipoinventario', 'inventario_idtipoinventario_fkey'],
  sourceSchema: 'inventario',
  sourceTable: 'inventario',
  colKeywords: ['tipo'],
  candidateTables: ['inventario.TipoInventario', 'inventario.tipoinventario'],
  preferredIdCols: ['idtipoinventario', 'id_tipo_inventario', 'id'],
  preferredNameCols: ['tipo_inventario', 'nombre_tipoinventario', 'tipo', 'nombre'],
};

const CATALOGO_ESTADO_INV = {
  fkConstraints: ['fk_inventario_estado', 'fk_inventario_estadoinventario', 'inventario_idestadoinventario_fkey'],
  sourceSchema: 'inventario',
  sourceTable: 'inventario',
  colKeywords: ['estado'],
  candidateTables: ['inventario.EstadoInventario', 'inventario.estadoinventario'],
  preferredIdCols: ['idestadoinventario', 'id_estado_inventario', 'id'],
  preferredNameCols: ['estado_inventario', 'nombre_estadoinventario', 'estado', 'nombre'],
};

const CATALOGO_ESTADO_INV_PROD = {
  fkConstraints: ['fk_inventarioproducto_estado', 'fk_invpro_estado', 'inventarioproducto_idestadoinvpro_fkey'],
  sourceSchema: 'inventario',
  sourceTable: 'inventarioproducto',
  colKeywords: ['estado'],
  candidateTables: [
    'inventario.EstadoInventarioProducto',
    'inventario.EstadoInvProducto',
    'inventario.estadoinventarioproducto',
  ],
  preferredIdCols: ['idestadoinvpro', 'idestadoinventarioproducto', 'id_estado_inv_pro', 'id'],
  preferredNameCols: ['estado_inventariopro', 'estado_invpro', 'estado_producto', 'estado', 'nombre'],
};

// Catálogos operativos reales para cocina e inventario
router.get('/catalogos', authorizeRoles('Cocinero', 'Cocina', 'Administrador'), async (req, res) => {
  try {
    const [estPlato, tiposInv, estInv, estInvProd] = await Promise.all([
      leerCatalogo(req.db, CATALOGO_ESTADO_PLATO),
      leerCatalogo(req.db, CATALOGO_TIPO_INV),
      leerCatalogo(req.db, CATALOGO_ESTADO_INV),
      leerCatalogo(req.db, CATALOGO_ESTADO_INV_PROD),
    ]);
    res.json({
      estadosPlato: estPlato.items,
      tiposInventario: tiposInv.items,
      estadosInventario: estInv.items,
      estadosInvProducto: estInvProd.items,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Mi asignación de sede vigente (para obtener idsedetrab al registrar inventario)
router.get('/mi-sede', authorizeRoles('Cocinero', 'Cocina', 'Administrador'), async (req, res) => {
  try {
    const { rows } = await queryConRespaldo(
      req.db,
      `SELECT * FROM operacion.vw_asignaciones_sede
       WHERE idcedula = $1 AND LOWER(TRIM(situacion_asignacion)) = 'vigente'`,
      [req.user.idcedula]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Ver cola de platos para cocina (cocinero ve su sede; admin ve todas las sedes en solo lectura)
router.get('/cocina', authorizeRoles('Cocinero', 'Cocina', 'Administrador'), async (req, res) => {
  try {
    const { rows } = await queryConRespaldo(
      req.db,
      'SELECT * FROM operacion.vw_cocina_orden_platos ORDER BY fecha_orden ASC, hora_orden ASC'
    );

    let enriquecidas = Array.isArray(rows) ? rows : [];
    const faltaSedeId = enriquecidas.some((r) => !r.idsede || !r.idsedetrab);
    if (faltaSedeId && enriquecidas.length > 0) {
      try {
        const [ordRes, sedesRes] = await Promise.allSettled([
          queryConRespaldo(req.db, 'SELECT idorden, idsedetrab, idsede, nombre_sede FROM operacion.vw_ordenes_detalle'),
          queryConRespaldo(req.db, 'SELECT idsede, nombre_sede FROM operacion.vw_sedes'),
        ]);
        const ordMap = new Map();
        if (ordRes.status === 'fulfilled') {
          (ordRes.value.rows || []).forEach((o) => ordMap.set(Number(o.idorden), o));
        }
        const sedePorNombre = new Map();
        if (sedesRes.status === 'fulfilled') {
          (sedesRes.value.rows || []).forEach((s) => {
            if (s.nombre_sede) sedePorNombre.set(String(s.nombre_sede).trim().toLowerCase(), Number(s.idsede));
          });
        }
        enriquecidas = enriquecidas.map((r) => {
          const ord = ordMap.get(Number(r.idorden));
          const nombreSede = r.nombre_sede || ord?.nombre_sede || 'Sede';
          const idsede =
            r.idsede ??
            ord?.idsede ??
            sedePorNombre.get(String(nombreSede).trim().toLowerCase()) ??
            null;
          return {
            ...r,
            idsedetrab: r.idsedetrab ?? ord?.idsedetrab ?? null,
            idsede,
            nombre_sede: nombreSede,
          };
        });
      } catch {
        // Mantener filas originales si la vista auxiliar no está disponible
      }
    }

    const rolLower = String(req.user?.rol_usuario || '').trim().toLowerCase();
    const esAdmin = rolLower === 'administrador' || rolLower === 'admin';
    if (!esAdmin) {
      try {
        const { rows: sedes } = await queryConRespaldo(
          req.db,
          `SELECT * FROM operacion.vw_asignaciones_sede
           WHERE idcedula = $1 AND LOWER(TRIM(situacion_asignacion)) = 'vigente'`,
          [req.user.idcedula]
        );
        const miSede = sedes[0];
        if (miSede) {
          enriquecidas = enriquecidas.filter((r) => {
            if (miSede.idsede && r.idsede) {
              return Number(r.idsede) === Number(miSede.idsede);
            }
            if (miSede.nombre_sede && r.nombre_sede) {
              return (
                String(r.nombre_sede).trim().toLowerCase() ===
                String(miSede.nombre_sede).trim().toLowerCase()
              );
            }
            return true;
          });
        }
      } catch {
        // Si no se puede consultar la sede vigente, devolver la cola completa
      }
    }

    res.json(enriquecidas);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

function palabrasClaveEstadoPlato(estadoNombre = '') {
  const s = String(estadoNombre || '').trim().toLowerCase();
  if (s.includes('cancel') || s.includes('anul')) {
    return ['cancel', 'anul'];
  }
  if (s.includes('proc') || s.includes('horno') || s.includes('barra') || s.includes('en prep')) {
    return ['proc', 'horno', 'barra', 'en prep'];
  }
  if (s.includes('preparad') || s.includes('list') || s.includes('termin') || s.includes('entreg')) {
    return ['preparad', 'list', 'termin', 'entreg'];
  }
  return ['pend', 'esper'];
}

// Cambiar estado de plato en cocina (solo Cocinero/Cocina; Admin no puede editar comandas)
router.put('/cocina/plato', authorizeRoles('Cocinero', 'Cocina'), async (req, res) => {
  try {
    const { idorden, idmenuplato, idestadoordenplato, estado_nombre } = req.body;
    if (!idorden || !idmenuplato || (!idestadoordenplato && !estado_nombre)) {
      return res.status(400).json({ error: 'idorden, idmenuplato e idestadoordenplato son obligatorios' });
    }

    const estadoPlatoFinal = await resolverIdDeCatalogo(req.db, CATALOGO_ESTADO_PLATO, {
      idRecibido: idestadoordenplato,
      nombreRecibido: estado_nombre,
      palabrasClave: palabrasClaveEstadoPlato(estado_nombre),
      fallbackId: 200600001,
    });

    await queryConRespaldo(
      req.db,
      'CALL operacion.sp_actualizar_estado_orden_plato($1, $2, $3)',
      [Number(idorden), Number(idmenuplato), estadoPlatoFinal]
    );
    res.json({ mensaje: 'Estado del plato actualizado', idestadoordenplato: estadoPlatoFinal });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Catálogo de productos y último inventario por sede
router.get('/productos', authorizeRoles('Cocinero', 'Cocina', 'Administrador'), async (req, res) => {
  try {
    const { rows } = await queryConRespaldo(req.db, 'SELECT * FROM compras.vw_productos_catalogo');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/inventario/ultimo', authorizeRoles('Cocinero', 'Cocina', 'Administrador'), async (req, res) => {
  try {
    const { rows } = await queryConRespaldo(req.db, 'SELECT * FROM inventario.vw_ultimo_inventario_sede');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Registrar inventario diario (solo Cocinero/Cocina)
router.post('/inventario', authorizeRoles('Cocinero', 'Cocina'), async (req, res) => {
  try {
    const {
      idtipoinventario,
      tipo_nombre,
      fecha_inventario,
      idestadoinventario,
      estado_nombre,
      idsedetrab,
      detalles,
    } = req.body;
    if (!fecha_inventario || !idsedetrab || !Array.isArray(detalles) || detalles.length === 0) {
      return res.status(400).json({ error: 'Todos los campos del inventario y al menos un detalle son obligatorios' });
    }

    const [tipoFinal, estadoInvFinal, estadoInvProdDefault, spInfo] = await Promise.all([
      resolverIdDeCatalogo(req.db, CATALOGO_TIPO_INV, {
        idRecibido: idtipoinventario,
        nombreRecibido: tipo_nombre,
        palabrasClave: ['gener', 'pizz', 'carn'],
        fallbackId: 400300003,
      }),
      resolverIdDeCatalogo(req.db, CATALOGO_ESTADO_INV, {
        idRecibido: idestadoinventario,
        nombreRecibido: estado_nombre,
        palabrasClave: ['proc', 'pend', 'fin'],
        fallbackId: 400400002,
      }),
      resolverIdDeCatalogo(req.db, CATALOGO_ESTADO_INV_PROD, {
        idRecibido: detalles[0]?.idestadoinvpro,
        nombreRecibido: detalles[0]?.estado_nombre,
        palabrasClave: ['revis', 'pend'],
        fallbackId: 400100002,
      }),
      inspeccionarSP(req.db, 'inventario', 'sp_registrar_inventario_diario'),
    ]);

    const detallesNormalizados = await Promise.all(
      detalles.map(async (d) => {
        const estProd =
          d.idestadoinvpro || d.estado_nombre
            ? await resolverIdDeCatalogo(req.db, CATALOGO_ESTADO_INV_PROD, {
                idRecibido: d.idestadoinvpro,
                nombreRecibido: d.estado_nombre,
                palabrasClave: ['revis', 'pend'],
                fallbackId: estadoInvProdDefault,
              })
            : estadoInvProdDefault;
        return {
          idproducto: Number(d.idproducto),
          cantidad: Number(d.cantidad || 0),
          descripcion: String(d.descripcion || 'Conteo físico').trim(),
          idestadoinvpro: estProd,
        };
      })
    );

    const usaCincoParams = spInfo && Number(spInfo.pronargs) === 5;
    if (usaCincoParams) {
      await queryConRespaldo(
        req.db,
        'CALL inventario.sp_registrar_inventario_diario($1, $2, $3, $4, $5::jsonb)',
        [tipoFinal, fecha_inventario, estadoInvFinal, Number(idsedetrab), JSON.stringify(detallesNormalizados)]
      );
      return res.status(201).json({ idinventario: null });
    }

    try {
      const { rows } = await queryConRespaldo(
        req.db,
        'CALL inventario.sp_registrar_inventario_diario($1, $2, $3, $4, $5::jsonb, NULL)',
        [tipoFinal, fecha_inventario, estadoInvFinal, Number(idsedetrab), JSON.stringify(detallesNormalizados)]
      );
      return res.status(201).json({ idinventario: rows[0]?.p_idinventario_generado ?? null });
    } catch (spErr) {
      if (spErr.code === '42883') {
        await queryConRespaldo(
          req.db,
          'CALL inventario.sp_registrar_inventario_diario($1, $2, $3, $4, $5::jsonb)',
          [tipoFinal, fecha_inventario, estadoInvFinal, Number(idsedetrab), JSON.stringify(detallesNormalizados)]
        );
        return res.status(201).json({ idinventario: null });
      }
      throw spErr;
    }
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Actualizar cantidad/estado de un producto en inventario (solo Cocinero/Cocina)
router.put('/inventario/producto', authorizeRoles('Cocinero', 'Cocina'), async (req, res) => {
  try {
    const { idproducto, idinventario, cantidad, descripcion, idestadoinvpro, estado_nombre } = req.body;
    if (!idproducto || !idinventario || cantidad === undefined || (!idestadoinvpro && !estado_nombre)) {
      return res.status(400).json({ error: 'idproducto, idinventario, cantidad e idestadoinvpro son obligatorios' });
    }

    const estadoInvProdFinal = await resolverIdDeCatalogo(req.db, CATALOGO_ESTADO_INV_PROD, {
      idRecibido: idestadoinvpro,
      nombreRecibido: estado_nombre,
      palabrasClave: ['revis', 'observ', 'pend'],
      fallbackId: 400100002,
    });

    await queryConRespaldo(req.db, 'CALL inventario.sp_actualizar_inventario_producto($1, $2, $3, $4, $5)', [
      Number(idproducto),
      Number(idinventario),
      Number(cantidad),
      descripcion || '',
      estadoInvProdFinal,
    ]);
    res.json({ mensaje: 'Inventario de producto actualizado y auditado' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;