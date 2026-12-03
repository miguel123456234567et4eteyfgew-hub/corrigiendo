// src/server.js
const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

const envCandidates = [
  path.resolve(__dirname, '../../../.env'),
  path.resolve(__dirname, '../../.env'),
  path.resolve(__dirname, '../.env'),
];

let envFromFile = {};
for (const envPath of envCandidates) {
  if (fs.existsSync(envPath)) {
    const parsed = dotenv.parse(fs.readFileSync(envPath));
    envFromFile = { ...envFromFile, ...parsed };
    dotenv.config({ path: envPath, override: false });
  }
}

const app = require('./app');
const { connectMongo } = require('./config/mongodb');
const { connectPostgres } = require('./config/postgres');

const PORT = Number(String(envFromFile.PORT || '').trim()) || 3000;

(async () => {
  try {
    await Promise.all([connectMongo(), connectPostgres()]);
    const server = app.listen(PORT, '0.0.0.0', () => {
      console.log(`API Artesanos escuchando en http://0.0.0.0:${PORT}`);
    });
    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.error(
          `El puerto ${PORT} ya está en uso. Cierra el proceso anterior en ese puerto o cambia PORT en tu .env.`
        );
      } else {
        console.error('Error en el servidor HTTP:', err);
      }
      process.exit(1);
    });
  } catch (err) {
    console.error('Error iniciando el servidor:', err);
    process.exit(1);
  }
})();