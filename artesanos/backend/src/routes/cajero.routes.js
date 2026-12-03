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
router.use(authenticate, authorizeRoles('Cajero', 'Administrador'));

const CATALOGO_ESTADO_VENTA = {
  fkConstraints: ['fk_venta_estado', 'fk_venta_estadoventa', 'venta_idestadoventa_fkey'],
  sourceSchema: 'operacion',
  sourceTable: 'venta',
  colKeywords: ['estado'],
  candidateTables: ['operacion.EstadoVenta', 'operacion.estadoventa'],
  preferredIdCols: ['idestadoventa', 'id_estado_venta', 'id'],
  preferredNameCols: ['estado_venta', 'nombre_estadoventa', 'estado', 'nombre'],
};

const CATALOGO_METODO_PAGO = {
  fkConstraints: ['fk_venta_metodo', 'fk_venta_metodopago', 'venta_idmetodopagoventa_fkey'],
  sourceSchema: 'operacion',
  sourceTable: 'venta',
  colKeywords: ['metodo', 'pago'],
  candidateTables: ['operacion.MetodoPagoVenta', 'operacion.metodopagoventa', 'operacion.MetodoPago'],
  preferredIdCols: ['idmetodopagoventa', 'idmetodopago', 'id_metodo_pago', 'id'],
  preferredNameCols: ['metodopago_venta', 'nombre_metodopago', 'metodo_pago', 'metodo', 'nombre'],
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

function esPlatoConfirmado(estadoTexto = '') {
  const s = String(estadoTexto || '').trim().toLowerCase();
  if (!s || s.includes('pend') || s.includes('esper')) return false;
  if (s.includes('proc') || s.includes('horno') || s.includes('barra') || s.includes('en prep')) {
    return false;
  }
  return s.includes('preparad') || s.includes('list') || s.includes('termin') || s.includes('entreg');
}

function esEstadoOrdenConfirmado(estadoTexto = '') {
  const s = String(estadoTexto || '').trim().toLowerCase();
  if (!s || s.includes('cancel') || s.includes('anul') || s.includes('pend')) return false;
  if (s.includes('proc') || s.includes('horno') || s.includes('barra') || s.includes('en prep')) {
    return false;
  }
  return s.includes('list') || s.includes('entreg') || s.includes('preparad') || s.includes('complet');
}

async function enriquecerOrdenesCajero(reqDb, rows) {
  if (!Array.isArray(rows) || rows.length === 0) return rows;

  const mock = isPostgresMock();
  const faltaSede = !mock && rows.some((r) => !r.idsede || !r.idsedetrab);

  try {
    const [ordRes, asigRes, cocRes] = await Promise.allSettled([
      faltaSede ? queryConRespaldo(reqDb, 'SELECT idorden, idsedetrab FROM operacion.Orden') : Promise.resolve({ rows: [] }),
      faltaSede ? queryConRespaldo(reqDb, 'SELECT * FROM operacion.vw_asignaciones_sede') : Promise.resolve({ rows: [] }),
      queryConRespaldo(reqDb, 'SELECT * FROM operacion.vw_cocina_orden_platos'),
    ]);

    const ordenMap = new Map();
    if (ordRes.status === 'fulfilled') {
      (ordRes.value.rows || []).forEach((o) => ordenMap.set(Number(o.idorden), Number(o.idsedetrab)));
    }
    const asigMap = new Map();
    if (asigRes.status === 'fulfilled') {
      (asigRes.value.rows || []).forEach((a) => asigMap.set(Number(a.idsedetrab), a));
    }

    const cocinaPorOrden = new Map();
    if (cocRes.status === 'fulfilled') {
      (cocRes.value.rows || []).forEach((p) => {
        const key = Number(p.idorden);
        const est = String(p.estado_ordenplato || '').toLowerCase();
        const cancelado = est.includes('cancel') || est.includes('anul');
        const prev = cocinaPorOrden.get(key) || {
          items: 0,
          total: 0,
          activos: 0,
          confirmados: 0,
          enProceso: 0,
        };
        if (!cancelado) {
          const cant = Number(p.cantidad_ordenplat || 0);
          const unit = Number(p.preciounitario_ordenplat || 0);
          prev.items += cant;
          prev.total += cant * unit;
          prev.activos += 1;
          if (esPlatoConfirmado(p.estado_ordenplato)) {
            prev.confirmados += 1;
          } else if (est.includes('proc') || est.includes('horno') || est.includes('barra') || est.includes('en prep')) {
            prev.enProceso += 1;
          }
        }
        cocinaPorOrden.set(key, prev);
      });
    }

    return rows.map((r) => {
      const idsedetrab = r.idsedetrab ?? ordenMap.get(Number(r.idorden)) ?? null;
      const asig = idsedetrab ? asigMap.get(Number(idsedetrab)) : null;
      const info = cocinaPorOrden.get(Number(r.idorden));
      const totalActual = Number(r.total_orden_calculado || 0);
      const itemsActual = Number(r.items_orden || 0);

      let comandaConfirmada = esEstadoOrdenConfirmado(r.estado_orden);
      let estadoOrdenFinal = r.estado_orden;
      if (info && info.activos > 0) {
        comandaConfirmada = info.confirmados === info.activos;
        if (comandaConfirmada && !esEstadoOrdenConfirmado(r.estado_orden)) {
          estadoOrdenFinal = 'Lista';
        }
      }

      return {
        ...r,
        idsedetrab,
        idsede: r.idsede ?? asig?.idsede ?? null,
        nombre_sede: r.nombre_sede ?? asig?.nombre_sede ?? 'Sede',
        estado_orden: estadoOrdenFinal,
        comanda_confirmada: comandaConfirmada,
        items_orden: itemsActual > 0 ? itemsActual : (info?.items ?? 0),
        total_orden_calculado: totalActual > 0 ? totalActual : (info?.total ?? 0),
      };
    });
  } catch {
    return rows.map((r) => ({
      ...r,
      comanda_confirmada: esEstadoOrdenConfirmado(r.estado_orden),
    }));
  }
}

// Catálogos operativos reales para caja (estados de venta y métodos de pago)
router.get('/catalogos', async (req, res) => {
  try {
    const [estadosVenta, metodosPago] = await Promise.all([
      leerCatalogo(req.db, CATALOGO_ESTADO_VENTA),
      leerCatalogo(req.db, CATALOGO_METODO_PAGO),
    ]);
    res.json({
      estadosVenta: estadosVenta.items,
      metodosPago: metodosPago.items,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Mi asignación de sede vigente (para obtener idsedetrab al registrar venta)
router.get('/mi-sede', async (req, res) => {
  try {
    const rows = await obtenerMiSedeActiva(req);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Órdenes pendientes de facturar y ventas registradas
router.get('/ordenes', async (req, res) => {
  try {
    const { rows } = await queryConRespaldo(
      req.db,
      'SELECT * FROM operacion.vw_ordenes_detalle ORDER BY fecha_orden DESC, hora_orden DESC'
    );
    const enriquecidas = await enriquecerOrdenesCajero(req.db, rows);
    res.json(enriquecidas);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/ventas', async (req, res) => {
  try {
    const { rows } = await queryConRespaldo(
      req.db,
      'SELECT * FROM operacion.vw_ventas_resumen ORDER BY fecha_venta DESC, hora_venta DESC'
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Registrar venta única para una orden (audita en log_venta con el usuario del cajero)
router.post('/ventas', async (req, res) => {
  try {
    let { idorden, idestadoventa, estado, idmetodopagoventa, metodo, idsedetrab } = req.body;
    if (!idsedetrab) {
      const misSedes = await obtenerMiSedeActiva(req).catch(() => []);
      idsedetrab = misSedes[0]?.idsedetrab;
    }

    if (!idorden || !idsedetrab) {
      return res.status(400).json({ error: 'idorden e idsedetrab son obligatorios' });
    }

    // Verificar que la comanda esté completamente confirmada en cocina antes de facturar
    try {
      const { rows: ordRows } = await queryConRespaldo(
        req.db,
        'SELECT * FROM operacion.vw_ordenes_detalle'
      );
      const ordenObjetivo = (ordRows || []).find((o) => Number(o.idorden) === Number(idorden));
      if (ordenObjetivo) {
        const [ordenInfo] = await enriquecerOrdenesCajero(req.db, [ordenObjetivo]);
        if (ordenInfo && !ordenInfo.comanda_confirmada) {
          return res.status(400).json({
            error: `La comanda de la orden #${idorden} aún no ha sido confirmada totalmente en cocina.`,
          });
        }
      }
    } catch {
      // Si la consulta auxiliar falla, delegar validación al procedimiento almacenado
    }

    const [estadoVentaFinal, metodoFinal, spInfo] = await Promise.all([
      resolverIdDeCatalogo(req.db, CATALOGO_ESTADO_VENTA, {
        idRecibido: idestadoventa,
        nombreRecibido: estado,
        palabrasClave: ['paga', 'cobr', 'compl'],
        fallbackId: 200800002,
      }),
      resolverIdDeCatalogo(req.db, CATALOGO_METODO_PAGO, {
        idRecibido: idmetodopagoventa,
        nombreRecibido: metodo,
        palabrasClave: ['efect', 'trans', 'data'],
        fallbackId: 200700001,
      }),
      inspeccionarSP(req.db, 'operacion', 'sp_registrar_venta_orden'),
    ]);

    const usaCuatroParams = spInfo && Number(spInfo.pronargs) === 4;
    if (usaCuatroParams) {
      await queryConRespaldo(
        req.db,
        'CALL operacion.sp_registrar_venta_orden($1, $2, $3, $4)',
        [Number(idorden), estadoVentaFinal, metodoFinal, Number(idsedetrab)]
      );
      return res.status(201).json({ idventa: null });
    }

    try {
      const { rows } = await queryConRespaldo(
        req.db,
        'CALL operacion.sp_registrar_venta_orden($1, $2, $3, $4, NULL)',
        [Number(idorden), estadoVentaFinal, metodoFinal, Number(idsedetrab)]
      );
      return res.status(201).json({ idventa: rows[0]?.p_idventa_generada ?? null });
    } catch (spErr) {
      if (spErr.code === '42883') {
        await queryConRespaldo(
          req.db,
          'CALL operacion.sp_registrar_venta_orden($1, $2, $3, $4)',
          [Number(idorden), estadoVentaFinal, metodoFinal, Number(idsedetrab)]
        );
        return res.status(201).json({ idventa: null });
      }
      throw spErr;
    }
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Actualizar estado de venta (ej. Cancelada - auditable en log_venta)
router.put('/ventas/:idventa/estado', async (req, res) => {
  try {
    const idventa = Number(req.params.idventa);
    const { idestadoventa, estado_nombre } = req.body || {};
    if (!Number.isInteger(idventa) || idventa <= 0 || (!idestadoventa && !estado_nombre)) {
      return res.status(400).json({ error: 'idventa e idestadoventa son obligatorios' });
    }

    const estadoVentaFinal = await resolverIdDeCatalogo(req.db, CATALOGO_ESTADO_VENTA, {
      idRecibido: idestadoventa,
      nombreRecibido: estado_nombre,
      palabrasClave: ['paga', 'pend', 'cancel'],
      fallbackId: 200800002,
    });

    await queryConRespaldo(req.db, 'CALL operacion.sp_actualizar_estado_venta($1, $2)', [
      idventa,
      estadoVentaFinal,
    ]);
    res.json({ mensaje: 'Estado de venta actualizado', idestadoventa: estadoVentaFinal });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;