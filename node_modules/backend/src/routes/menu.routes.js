const express = require('express');
const { getMongoDb } = require('../config/mongodb');
const { authenticate, authorizeRoles } = require('../middlewares/auth.middleware');

const router = express.Router();

function getCollection() {
    return getMongoDb().collection('MenuPlato');
}

// GET /api/menu -> Todos los roles autenticados pueden consultar el menú
router.get('/', authenticate, async (req, res) => {
    try {
        const filtro = req.query.soloActivos === 'true' ? { estado: 'activo' } : {};
        const platos = await getCollection().find(filtro).sort({ _id: 1 }).toArray();
        res.json(platos);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /api/menu -> Solo Administrador crea platos en MongoDB
router.post('/', authenticate, authorizeRoles('Administrador'), async (req, res) => {
    try {
        const { _id, nombre, tipo, precio, estado, imagen } = req.body;

        if (!nombre || !tipo || precio === undefined || !imagen) {
            return res.status(400).json({ error: 'nombre, tipo, precio e imagen son obligatorios' });
        }

        const col = getCollection();

        // Si no envían _id, calcula el siguiente entero automáticamente
        let nuevoId = _id !== undefined ? Number(_id) : null;
        if (!nuevoId) {
            const ultimo = await col.find().sort({ _id: -1 }).limit(1).toArray();
            nuevoId = ultimo.length > 0 ? Number(ultimo[0]._id) + 1 : 1;
        }

        const doc = {
            _id: nuevoId,
            nombre: String(nombre).trim(),
            tipo: String(tipo).trim(),
            precio: Number(precio),
            estado: estado === 'inactivo' ? 'inactivo' : 'activo',
            imagen: String(imagen).trim(),
        };

        await col.insertOne(doc);
        res.status(201).json(doc);
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

// PUT /api/menu/:id -> Solo Administrador actualiza platos en MongoDB
router.put('/:id', authenticate, authorizeRoles('Administrador'), async (req, res) => {
    try {
        const id = Number(req.params.id);
        const updates = {};

        if (req.body.nombre !== undefined) updates.nombre = String(req.body.nombre).trim();
        if (req.body.tipo !== undefined) updates.tipo = String(req.body.tipo).trim();
        if (req.body.precio !== undefined) updates.precio = Number(req.body.precio);
        if (req.body.estado !== undefined) {
            if (!['activo', 'inactivo'].includes(req.body.estado)) {
                return res.status(400).json({ error: 'El estado debe ser activo o inactivo' });
            }
            updates.estado = req.body.estado;
        }
        if (req.body.imagen !== undefined) updates.imagen = String(req.body.imagen).trim();

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({ error: 'No se enviaron campos para actualizar' });
        }

        const plato = await getCollection().findOneAndUpdate(
            { _id: id },
            { $set: updates },
            { returnDocument: 'after' }
        );

        if (!plato) return res.status(404).json({ error: 'Plato no encontrado' });
        res.json(plato);
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

module.exports = router;