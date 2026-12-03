const express = require('express');
const { authenticate, authorizeRoles } = require('../middlewares/auth.middleware');

const router = express.Router();
router.use(authenticate, authorizeRoles('Cajero', 'Administrador'));

// Mi asignación de sede vigente (para obtener idsedetrab al registrar venta)
router.get('/mi-sede', async (req, res) => {
  try {
    const { rows } = await req.db.query(
      `SELECT * FROM operacion.vw_asignaciones_sede
       WHERE idcedula = $1 AND situacion_asignacion = 'Vigente'`,
      [req.user.idcedula]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Órdenes pendientes de facturar y ventas registradas
router.get('/ordenes', async (req, res) => {
  try {
    const { rows } = await req.db.query(
      'SELECT * FROM operacion.vw_ordenes_detalle ORDER BY fecha_orden DESC, hora_orden DESC'
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/ventas', async (req, res) => {
  try {
    const { rows } = await req.db.query(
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
    const { idorden, idestadoventa, idmetodopagoventa, idsedetrab } = req.body;
    const { rows } = await req.db.query(
      'CALL operacion.sp_registrar_venta_orden($1, $2, $3, $4, NULL)',
      [idorden, idestadoventa, idmetodopagoventa, idsedetrab]
    );
    res.status(201).json({ idventa: rows[0].p_idventa_generada });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Actualizar estado de venta (ej. Cancelada - auditable en log_venta)
router.put('/ventas/:idventa/estado', async (req, res) => {
  try {
    await req.db.query('CALL operacion.sp_actualizar_estado_venta($1, $2)', [
      Number(req.params.idventa),
      req.body.idestadoventa,
    ]);
    res.json({ mensaje: 'Estado de venta actualizado' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;