const express = require('express');
const { authenticate, authorizeRoles } = require('../middlewares/auth.middleware');

const router = express.Router();
router.use(authenticate, authorizeRoles('Cocinero', 'Cocina', 'Administrador'));

// Mi asignación de sede vigente (para obtener idsedetrab al registrar inventario)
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

// Ver cola de platos para cocina
router.get('/cocina', async (req, res) => {
  try {
    const { rows } = await req.db.query(
      'SELECT * FROM operacion.vw_cocina_orden_platos ORDER BY fecha_orden ASC, hora_orden ASC'
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Cambiar estado de plato en cocina (sincroniza estado de Orden automáticamente)
router.put('/cocina/plato', async (req, res) => {
  try {
    const { idorden, idmenuplato, idestadoordenplato } = req.body;
    await req.db.query('CALL operacion.sp_actualizar_estado_orden_plato($1, $2, $3)', [
      idorden,
      idmenuplato,
      idestadoordenplato,
    ]);
    res.json({ mensaje: 'Estado del plato actualizado' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Catálogo de productos y último inventario por sede
router.get('/productos', async (req, res) => {
  try {
    const { rows } = await req.db.query('SELECT * FROM compras.vw_productos_catalogo');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/inventario/ultimo', async (req, res) => {
  try {
    const { rows } = await req.db.query('SELECT * FROM inventario.vw_ultimo_inventario_sede');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Registrar inventario diario (audita cada producto con el usuario propio del cocinero)
router.post('/inventario', async (req, res) => {
  try {
    const { idtipoinventario, fecha_inventario, idestadoinventario, idsedetrab, detalles } = req.body;
    const { rows } = await req.db.query(
      'CALL inventario.sp_registrar_inventario_diario($1, $2, $3, $4, $5::jsonb, NULL)',
      [idtipoinventario, fecha_inventario, idestadoinventario, idsedetrab, JSON.stringify(detalles)]
    );
    res.status(201).json({ idinventario: rows[0].p_idinventario_generado });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Actualizar cantidad/estado de un producto en inventario (registra UPDATE en log_inventario_producto)
router.put('/inventario/producto', async (req, res) => {
  try {
    const { idproducto, idinventario, cantidad, descripcion, idestadoinvpro } = req.body;
    await req.db.query('CALL inventario.sp_actualizar_inventario_producto($1, $2, $3, $4, $5)', [
      idproducto,
      idinventario,
      cantidad,
      descripcion,
      idestadoinvpro,
    ]);
    res.json({ mensaje: 'Inventario de producto actualizado y auditado' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;