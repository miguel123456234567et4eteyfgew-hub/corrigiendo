// src/app.js
const path = require('path');
const express = require('express');
const cors = require('cors');

const { isPostgresMock } = require('./config/postgres');
const { isMongoMock } = require('./config/mongodb');

const authRoutes = require('./routes/auth.routes');
const menuRoutes = require('./routes/menu.routes');
const adminRoutes = require('./routes/admin.routes');
const meseroRoutes = require('./routes/mesero.routes');
const cajeroRoutes = require('./routes/cajero.routes');
const cocineroRoutes = require('./routes/cocinero.routes');

const app = express();

app.use(cors({ origin: process.env.FRONTEND_URL || '*' }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    modoPostgres: isPostgresMock() ? 'mock-memoria' : 'postgres',
    modoMongo: isMongoMock() ? 'mock-memoria' : 'mongodb',
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/menu', menuRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/mesero', meseroRoutes);
app.use('/api/cajero', cajeroRoutes);
app.use('/api/cocinero', cocineroRoutes);


app.use((err, req, res, next) => {
  if (err.type === 'entity.too.large' || err.status === 413) {
    return res.status(413).json({ error: 'La imagen o solicitud supera el límite máximo permitido (10 MB).' });
  }
  if (
    err.name === 'MongooseError' ||
    err.name === 'MongoNetworkError' ||
    (err.message && (err.message.includes('buffering timed out') || err.message.includes('ECONNREFUSED')))
  ) {
    console.warn('[AI Studio] Database offline — returning mock empty response');
    if (req.method === 'GET') {
      return res.json(req.path.endsWith('s') || req.path.endsWith('s/') ? [] : {});
    }
    return res.status(503).json({ error: 'Service temporarily unavailable (database offline)' });
  }
  next(err);
});

// Serve built frontend static assets and SPA fallback
app.use('/api', (req, res) => {
  res.status(404).json({ error: `Ruta no encontrada: ${req.method} ${req.originalUrl}` });
});


const distDir = path.resolve(__dirname, '../../dist');
app.use(express.static(distDir));
app.get('*', (req, res) => {
  res.sendFile(path.join(distDir, 'index.html'));
});

module.exports = app;