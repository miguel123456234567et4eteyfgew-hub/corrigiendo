// src/server.js
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const app = require('./app');
const { connectMongo } = require('./config/mongodb');

const PORT = Number(process.env.PORT) || 3000;

(async () => {
  try {
    await connectMongo();
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`API Artesanos escuchando en http://0.0.0.0:${PORT}`);
    });
  } catch (err) {
    console.error('Error iniciando el servidor:', err);
    process.exit(1);
  }
})();