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

function esImagenValida(valor) {
    const str = String(valor || '').trim();
    if (!str) return false;
    return (
        str.startsWith('http://') ||
        str.startsWith('https://') ||
        str.startsWith('data:image/') ||
        str.startsWith('/')
    );
}

// POST /api/menu -> Solo Administrador crea platos en MongoDB
router.post('/', authenticate, authorizeRoles('Administrador'), async (req, res) => {
    try {
        const { _id, nombre, tipo, precio, estado, imagen } = req.body;

        if (!String(nombre || '').trim() || !String(tipo || '').trim() || precio === undefined || !String(imagen || '').trim()) {
            return res.status(400).json({ error: 'nombre, tipo, precio e imagen son obligatorios' });
        }
        if (!Number.isFinite(Number(precio)) || Number(precio) < 0) {
            return res.status(400).json({ error: 'El precio debe ser un número válido mayor o igual a 0' });
        }
        if (!esImagenValida(imagen)) {
            return res.status(400).json({
                error: 'La imagen debe ser una URL válida (http/https) o un archivo de imagen cargado',
            });
        }

        const col = getCollection();

        // Si no envían _id válido, calcula el siguiente entero automáticamente
        let nuevoId = _id !== undefined && Number.isInteger(Number(_id)) && Number(_id) > 0 ? Number(_id) : null;
        if (!nuevoId) {
            const docs = await col.find({}, { projection: { _id: 1 } }).toArray();
            const maxId = docs.reduce((max, item) => {
                const n = Number(item._id);
                return Number.isFinite(n) && n > max ? n : max;
            }, 0);
            nuevoId = maxId + 1;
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
        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({ error: 'ID de plato inválido' });
        }
        const updates = {};

        if (req.body.nombre !== undefined) {
            const nombreLimpio = String(req.body.nombre).trim();
            if (!nombreLimpio) return res.status(400).json({ error: 'El nombre del plato no puede estar vacío' });
            updates.nombre = nombreLimpio;
        }
        if (req.body.tipo !== undefined) {
            const tipoLimpio = String(req.body.tipo).trim();
            if (!tipoLimpio) return res.status(400).json({ error: 'El tipo del plato no puede estar vacío' });
            updates.tipo = tipoLimpio;
        }
        if (req.body.precio !== undefined) {
            if (!Number.isFinite(Number(req.body.precio)) || Number(req.body.precio) < 0) {
                return res.status(400).json({ error: 'El precio debe ser un número válido mayor o igual a 0' });
            }
            updates.precio = Number(req.body.precio);
        }
        if (req.body.estado !== undefined) {
            if (!['activo', 'inactivo'].includes(req.body.estado)) {
                return res.status(400).json({ error: 'El estado debe ser activo o inactivo' });
            }
            updates.estado = req.body.estado;
        }
        if (req.body.imagen !== undefined) {
            if (!esImagenValida(req.body.imagen)) {
                return res.status(400).json({
                    error: 'La imagen debe ser una URL válida (http/https) o un archivo de imagen cargado',
                });
            }
            updates.imagen = String(req.body.imagen).trim();
        }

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

// DELETE /api/menu/:id -> Solo Administrador elimina platos si no hacen parte de ninguna orden
router.delete('/:id', authenticate, authorizeRoles('Administrador'), async (req, res) => {
    try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({ error: 'ID de plato inválido' });
        }

        const { queryConRespaldo } = require('../utils/pgCatalogs');
        const { rows } = await queryConRespaldo(
            req.db,
            'SELECT 1 FROM operacion.vw_cocina_orden_platos WHERE idmenuplato = $1 LIMIT 1',
            [id]
        );
        if (rows.length > 0) {
            return res.status(400).json({
                error: 'No se puede eliminar este plato porque ya está registrado en una o más órdenes. Puedes marcarlo como inactivo.',
            });
        }

        const result = await getCollection().deleteOne({ _id: id });
        if (!result || result.deletedCount === 0) {
            return res.status(404).json({ error: 'Plato no encontrado' });
        }

        res.json({ mensaje: 'Plato eliminado del menú correctamente' });
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

module.exports = router;