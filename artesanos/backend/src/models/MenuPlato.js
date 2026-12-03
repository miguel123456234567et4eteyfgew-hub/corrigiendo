// src/models/MenuPlato.js
const mongoose = require('mongoose');

const menuPlatoSchema = new mongoose.Schema(
  {
    _id: { type: Number, required: true },
    nombre: { type: String, required: true, trim: true },
    tipo: { type: String, required: true, trim: true },
    precio: { type: Number, required: true, min: 0 },
    estado: { type: String, enum: ['activo', 'inactivo'], default: 'activo' },
    imagen: { type: String, required: true },
  },
  {
    collection: 'MenuPlato',
    versionKey: false,
  }
);

module.exports = mongoose.model('MenuPlato', menuPlatoSchema);