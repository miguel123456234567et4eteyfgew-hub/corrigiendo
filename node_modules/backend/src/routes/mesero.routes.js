const express = require('express');
const { authenticate, authorizeRoles } = require('../middlewares/auth.middleware');

const router = express.Router();
router.use(authenticate, authorizeRoles('Mesero', 'Administrador'));

// Mi asignación de sede vigente (para obtener idsedetrab al registrar orden)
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

// Listar clientes
router.get('/clientes', async (req, res) => {
  try {
    const { rows } = await req.db.query('SELECT * FROM operacion.vw_clientes_ordenes');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Registrar cliente
router.post('/clientes', async (req, res) => {
  try {
    const { primer_nombre, segundo_nombre, primer_apellido, segundo_apellido, telefono } = req.body;
    const { rows } = await req.db.query(
      'CALL operacion.sp_registrar_cliente($1, $2, $3, $4, $5, NULL)',
      [primer_nombre, segundo_nombre || '', primer_apellido, segundo_apellido || '', telefono]
    );
    res.status(201).json({ idcliente: rows[0].p_idcliente_generado });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Borrar cliente sin órdenes
router.delete('/clientes/:id', async (req, res) => {
  try {
    await req.db.query('CALL operacion.sp_borrar_cliente($1)', [Number(req.params.id)]);
    res.json({ mensaje: 'Cliente eliminado correctamente' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Ver órdenes detalle y catálogos de estado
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

// Registrar orden con sus platos (usa SP con JSONB)
router.post('/ordenes', async (req, res) => {
  try {
    const { idcliente, idsedetrab, idestadoorden, platos } = req.body;
    const { rows } = await req.db.query(
      'CALL operacion.sp_registrar_orden($1, $2, $3, $4::jsonb, NULL)',
      [idcliente, idsedetrab, idestadoorden, JSON.stringify(platos)]
    );
    res.status(201).json({ idorden: rows[0].p_idorden_generada });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;