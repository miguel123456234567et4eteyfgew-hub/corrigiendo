const express = require('express');
const jwt = require('jsonwebtoken');
const { authPool, isPostgresMock } = require('../config/postgres');
const { authenticate } = require('../middlewares/auth.middleware');
const { getPgUsername, hashAppPassword } = require('../utils/pgCredentials');
const { queryConRespaldo } = require('../utils/pgCatalogs');

const router = express.Router();

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { usuario, contrasenia } = req.body;
    const ident = String(usuario || '').trim();
    const clave = String(contrasenia || '');
    if (!ident || !clave) {
      return res.status(400).json({ error: 'Debe enviar usuario y contraseña' });
    }

    const claveHash = hashAppPassword(clave);
    const intentosIdent = ident === ident.toLowerCase() ? [ident] : [ident, ident.toLowerCase()];
    const intentosClave = clave === claveHash ? [clave] : [clave, claveHash];

    let rows = [];
    for (const idTry of intentosIdent) {
      for (const passTry of intentosClave) {
        const result = await authPool.query(
          'SELECT * FROM seguridad.fn_validar_login($1, $2)',
          [idTry, passTry]
        );
        if (result.rows && result.rows.length > 0) {
          rows = result.rows;
          break;
        }
      }
      if (rows.length > 0) break;
    }

    if (rows.length === 0) {
      return res.status(401).json({ error: 'Credenciales inválidas o usuario inactivo' });
    }

    const user = rows[0];
    let pgUser = getPgUsername(user.rol_usuario, user.idcedula);
    if (!isPostgresMock()) {
      const cedulaLimpia = String(user.idcedula || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      const rolLower = String(user.rol_usuario || '').trim().toLowerCase();
      if (rolLower === 'cocina' || rolLower === 'cocinero') {
        try {
          const candidatos = [`usr_cocina_${cedulaLimpia}`, `usr_cocinero_${cedulaLimpia}`, 'usr_bd_cocinero', 'usr_bd_cocina'];
          const { rows: roleRows } = await authPool.query(
            'SELECT rolname FROM pg_roles WHERE rolname = ANY($1::text[])',
            [candidatos]
          );
          const encontrado = candidatos.find((c) => roleRows.some((r) => r.rolname === c));
          if (encontrado) pgUser = encontrado;
        } catch {
          // Usar el nombre derivado por defecto
        }
      }
    }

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
    const [trabRes, asigRes] = await Promise.allSettled([
      queryConRespaldo(req.db, 'SELECT * FROM seguridad.vw_usuarios_trabajadores WHERE idusuario = $1', [req.user.idusuario]),
      queryConRespaldo(
        req.db,
        `SELECT * FROM operacion.vw_asignaciones_sede
         WHERE idcedula = $1 AND LOWER(TRIM(situacion_asignacion)) = 'vigente'`,
        [req.user.idcedula]
      ),
    ]);
    if (trabRes.status === 'fulfilled' && trabRes.value.rows.length > 0) {
      trabajador = trabRes.value.rows[0];
    }
    if (asigRes.status === 'fulfilled') {
      asignaciones = asigRes.value.rows || [];
    }
  } catch {
    // Opcional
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
    await queryConRespaldo(req.db, 'CALL seguridad.sp_cambiar_contrasenia($1, $2)', [
      req.user.idusuario,
      hash,
    ]);

    res.json({ mensaje: 'Contraseña actualizada correctamente' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;