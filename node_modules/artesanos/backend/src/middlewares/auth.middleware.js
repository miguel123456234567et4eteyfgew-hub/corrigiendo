const jwt = require('jsonwebtoken');
const { getUserPool } = require('../config/postgres');
const { getPgUsername, getPgPassword } = require('../utils/pgCredentials');

function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Token no proporcionado' });
  }

  try {
    const token = authHeader.split(' ')[1];
    const payload = jwt.verify(token, process.env.JWT_SECRET || 'dev-jwt-secret');
    req.user = payload;
    req.db = getUserPool(
      payload.pg_user || getPgUsername(payload.rol_usuario, payload.idcedula),
      getPgPassword(payload.rol_usuario, payload.idcedula)
    );
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Token inválido o expirado' });
  }
}

function normalizarRolBackend(rol = '') {
  const r = String(rol || '').trim().toLowerCase();
  if (r === 'cocina') return 'cocinero';
  if (r === 'admin') return 'administrador';
  return r;
}

function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    const userRole = normalizarRolBackend(req.user?.rol_usuario);
    const allowed = allowedRoles.map((r) => normalizarRolBackend(r));
    if (!userRole || !allowed.includes(userRole)) {
      return res.status(403).json({
        error: `Acceso denegado. Se requiere rol: ${allowedRoles.join(', ')}`,
      });
    }
    next();
  };
}

module.exports = { authenticate, authorizeRoles };