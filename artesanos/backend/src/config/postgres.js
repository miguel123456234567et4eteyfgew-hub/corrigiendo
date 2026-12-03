const { Pool } = require('pg');

const userPools = new Map();

const mockPool = {
  query: async () => ({ rows: [] }),
  connect: async () => ({
    query: async () => ({ rows: [] }),
    release: () => {},
  }),
};

function createSafePool(config) {
  if (!process.env.PG_HOST || !process.env.PG_DATABASE) {
    console.warn('[AI Studio] PostgreSQL no configurado — usando mock');
    return mockPool;
  }
  try {
    return new Pool(config);
  } catch (err) {
    console.warn('[AI Studio] PostgreSQL no conectado — usando mock:', err.message);
    return mockPool;
  }
}

// Pool exclusivo para validar login (fn_validar_login)
const authPool = createSafePool({
  host: process.env.PG_HOST,
  port: Number(process.env.PG_PORT || 5432),
  database: process.env.PG_DATABASE,
  user: process.env.PG_AUTH_USER,
  password: process.env.PG_AUTH_PASSWORD,
  max: 10,
});

// Obtiene o crea un Pool conectado directamente con el usuario propio del trabajador en PostgreSQL
function getUserPool(pgUsername, pgPassword) {
  if (!process.env.PG_HOST || !process.env.PG_DATABASE) {
    return mockPool;
  }
  if (!userPools.has(pgUsername)) {
    const pool = createSafePool({
      host: process.env.PG_HOST,
      port: Number(process.env.PG_PORT || 5432),
      database: process.env.PG_DATABASE,
      user: pgUsername,
      password: pgPassword,
      max: 5,
      idleTimeoutMillis: 300000,
    });
    userPools.set(pgUsername, pool);
  }
  return userPools.get(pgUsername);
}

module.exports = { authPool, getUserPool };