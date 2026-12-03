const crypto = require('crypto');

function getPgUsername(rolUsuario, idCedula) {
  const cedulaLimpia = String(idCedula || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const rol = String(rolUsuario || '').trim().toLowerCase();

  if (rol === 'administrador' || rol === 'admin') return 'usr_bd_admin';
  if (rol === 'mesero') return 'usr_bd_mesero';
  if (rol === 'cajero') return `usr_cajero_${cedulaLimpia}`;
  if (rol === 'cocinero' || rol === 'cocina') return `usr_cocinero_${cedulaLimpia}`;

  throw new Error(`Rol no soportado: ${rolUsuario}`);
}

function derivePgPassword(idCedula) {
  return crypto
    .createHmac('sha256', process.env.PG_USER_SECRET || 'dev-pg-user-secret')
    .update(String(idCedula))
    .digest('hex');
}

function getPgPassword(rolUsuario, idCedula) {
  const rol = String(rolUsuario || '').trim().toLowerCase();

  if (rol === 'administrador' || rol === 'admin') return process.env.PG_AUTH_PASSWORD || 'Admin2026';
  if (rol === 'mesero') return process.env.PG_MESERO_PASSWORD || 'Mesero2026';
  if (rol === 'cajero' || rol === 'cocinero' || rol === 'cocina') return derivePgPassword(idCedula);

  throw new Error(`Rol no soportado: ${rolUsuario}`);
}

function hashAppPassword(plainPassword) {
  return crypto.createHash('sha256').update(plainPassword).digest('hex');
}

module.exports = {
  getPgUsername,
  derivePgPassword,
  getPgPassword,
  hashAppPassword,
};