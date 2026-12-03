const express = require('express');
const { authenticate, authorizeRoles } = require('../middlewares/auth.middleware');
const { derivePgPassword, hashAppPassword } = require('../utils/pgCredentials');

const router = express.Router();
router.use(authenticate, authorizeRoles('Administrador'));

// Listar trabajadores/usuarios
router.get('/usuarios', async (req, res) => {
  try {
    const { rows } = await req.db.query('SELECT * FROM seguridad.vw_usuarios_trabajadores');
    res.json(rows);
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
    } = req.body;

    const appPassHash = hashAppPassword(contrasenia);
    const pgPass = derivePgPassword(idcedula);

    const { rows } = await req.db.query(
      `CALL seguridad.sp_registrar_trabajador_y_usuario(
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13, NULL, NULL
      )`,
      [
        idcedula, idcargotrab, correo, idestadotrab,
        primer_nombre, segundo_nombre || '', primer_apellido, segundo_apellido || '',
        telefono || '', nombre_usuario, appPassHash, idrolusuario, pgPass,
      ]
    );

    res.status(201).json({
      idusuario: rows[0].p_idusuario_generado,
      pg_username: rows[0].p_pg_username,
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Inhabilitar usuario
router.put('/usuarios/:idusuario/inhabilitar', async (req, res) => {
  try {
    await req.db.query('CALL seguridad.sp_inhabilitar_usuario($1)', [Number(req.params.idusuario)]);
    res.json({ mensaje: 'Usuario inhabilitado' });
  } catch (err) {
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
    const { idcedula, idsede, fechainicio } = req.body;
    const { rows } = await req.db.query(
      'CALL operacion.sp_asignar_sede_trabajador($1, $2, $3, NULL)',
      [idcedula, idsede, fechainicio || null]
    );
    res.status(201).json({ idsedetrab: rows[0].p_idsedetrab_generado });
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

router.delete('/sedes/:idsede', async (req, res) => {
  try {
    await req.db.query('CALL operacion.sp_borrar_sede($1)', [Number(req.params.idsede)]);
    res.json({ mensaje: 'Sede eliminada correctamente' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Reportes gerenciales (funciones SQL)
router.get('/reportes/ventas-mes', async (req, res) => {
  try {
    const { anio, mes, idsede } = req.query;
    const { rows } = await req.db.query(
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
    const { rows } = await req.db.query(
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
    const { rows } = await req.db.query(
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
    const { rows } = await req.db.query('SELECT * FROM auditoria.vw_log_venta');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/auditoria/inventario', async (req, res) => {
  try {
    const { rows } = await req.db.query('SELECT * FROM auditoria.vw_log_inventario_producto');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;