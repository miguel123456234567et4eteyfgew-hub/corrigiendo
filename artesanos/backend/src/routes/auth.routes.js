const express = require('express');
const jwt = require('jsonwebtoken');
const { authPool } = require('../config/postgres');
const { authenticate } = require('../middlewares/auth.middleware');
const { getPgUsername, hashAppPassword } = require('../utils/pgCredentials');

const router = express.Router();

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { usuario, contrasenia } = req.body;
    if (!usuario || !contrasenia) {
      return res.status(400).json({ error: 'Debe enviar usuario y contraseña' });
    }
    console.log('LOGIN DEBUG:', {
      usuario,
      contrasenia,
      bd: process.env.PG_DATABASE,
      host: process.env.PG_HOST,
    });
    const { rows } = await authPool.query(
      'SELECT * FROM seguridad.fn_validar_login($1, $2)',
      [usuario, contrasenia]
    );

    if (rows.length === 0) {
      return res.status(401).json({ error: 'Credenciales inválidas o usuario inactivo' });
    }

    const user = rows[0];
    const pgUser = getPgUsername(user.rol_usuario, user.idcedula);

    const tokenPayload = {
      idusuario: user.idusuario,
      nombre_usuario: user.nombre_usuario,
      rol_usuario: user.rol_usuario,
      idcedula: user.idcedula,
      nombre_completo: user.nombre_completo,
      pg_user: pgUser,
    };

    const token = jwt.sign(tokenPayload, process.env.JWT_SECRET || 'dev-jwt-secret', { expiresIn: '8h' });
    res.json({ token, usuario: tokenPayload });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/auth/perfil (Todos los roles autenticados)
router.get('/perfil', authenticate, async (req, res) => {
  const base = {
    idusuario: req.user.idusuario,
    nombre_usuario: req.user.nombre_usuario,
    rol_usuario: req.user.rol_usuario,
    idcedula: req.user.idcedula,
    nombre_completo: req.user.nombre_completo,
  };

  let trabajador = null;
  let asignaciones = [];

  try {
    const { rows } = await req.db.query(
      'SELECT * FROM seguridad.vw_usuarios_trabajadores WHERE idusuario = $1',
      [req.user.idusuario]
    );
    if (rows.length > 0) trabajador = rows[0];
  } catch {
    // El rol actual puede no tener permiso de lectura sobre la vista general
  }

  try {
    const { rows } = await req.db.query(
      `SELECT * FROM operacion.vw_asignaciones_sede
       WHERE idcedula = $1 AND situacion_asignacion = 'Vigente'`,
      [req.user.idcedula]
    );
    asignaciones = rows;
  } catch {
    // El rol actual puede no tener permiso de lectura sobre la vista de asignaciones
  }

  res.json({
    ...base,
    correo_trabajador: trabajador?.correo_trabajador ?? null,
    primer_nombre_trab: trabajador?.primer_nombre_trab ?? null,
    segundo_nombre_trab: trabajador?.segundo_nombre_trab ?? null,
    primer_apellido_trab: trabajador?.primer_apellido_trab ?? null,
    segundo_apellido_trab: trabajador?.segundo_apellido_trab ?? null,
    cargo_trabajador: trabajador?.cargo_trabajador ?? base.rol_usuario,
    estado_trabajador: trabajador?.estado_trabajador ?? 'Activo',
    sede_actual: asignaciones[0]?.nombre_sede ?? null,
    idsedetrab: asignaciones[0]?.idsedetrab ?? null,
    idsede: asignaciones[0]?.idsede ?? null,
  });
});

// PUT /api/auth/cambiar-contrasenia (Todos los roles autenticados)
router.put('/cambiar-contrasenia', authenticate, async (req, res) => {
  try {
    const { nuevaContrasenia } = req.body;
    if (!nuevaContrasenia || nuevaContrasenia.length < 6) {
      return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres' });
    }

    const hash = hashAppPassword(nuevaContrasenia);
    await req.db.query('CALL seguridad.sp_cambiar_contrasenia($1, $2)', [
      req.user.idusuario,
      hash,
    ]);

    res.json({ mensaje: 'Contraseña actualizada correctamente' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;