const { MongoClient } = require('mongodb');

let db = null;
let client = null;
let usingMock = false;

function makeFoodThumb(bg, emoji) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" rx="18" fill="${bg}"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" font-size="52">${emoji}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const INITIAL_MENU_PLATOS = [
  {
    _id: 1,
    nombre: 'Pizza Artesana Laboyana',
    tipo: 'Pizza',
    precio: 36000,
    estado: 'activo',
    imagen: makeFoodThumb('#fbe9e7', '🍕'),
  },
  {
    _id: 2,
    nombre: 'Pizza Hawaiana Masa Madre',
    tipo: 'Pizza',
    precio: 32000,
    estado: 'activo',
    imagen: makeFoodThumb('#fff3e0', '🍕'),
  },
  {
    _id: 3,
    nombre: 'Pizza Carnes Frías & Pesto',
    tipo: 'Pizza Especial',
    precio: 39000,
    estado: 'activo',
    imagen: makeFoodThumb('#efebe9', '🍕'),
  },
  {
    _id: 4,
    nombre: 'Calzone Napolitano',
    tipo: 'Calzones',
    precio: 28000,
    estado: 'activo',
    imagen: makeFoodThumb('#fff8e1', '🥟'),
  },
  {
    _id: 5,
    nombre: 'Limonada de Hierbabuena',
    tipo: 'Limonadas',
    precio: 9500,
    estado: 'activo',
    imagen: makeFoodThumb('#e8f5e9', '🍋'),
  },
  {
    _id: 6,
    nombre: 'Soda Frutos Rojos',
    tipo: 'Sodas',
    precio: 11000,
    estado: 'activo',
    imagen: makeFoodThumb('#fce4ec', '🥤'),
  },
  {
    _id: 7,
    nombre: 'Cerveza Artesanal Rubia',
    tipo: 'Bebidas',
    precio: 14000,
    estado: 'activo',
    imagen: makeFoodThumb('#fffde7', '🍺'),
  },
  {
    _id: 8,
    nombre: 'Pizza Cuatro Quesos',
    tipo: 'Pizza',
    precio: 35000,
    estado: 'inactivo',
    imagen: makeFoodThumb('#fff3e0', '🧀'),
  },
];

function createMockMongoDb() {
  const collections = new Map();
  collections.set('MenuPlato', INITIAL_MENU_PLATOS.map((item) => ({ ...item })));

  return {
    collection(name) {
      if (!collections.has(name)) {
        collections.set(name, []);
      }
      const items = collections.get(name);
      return {
        find(filter = {}) {
          let results = items.filter((doc) =>
            Object.entries(filter).every(([k, v]) => doc[k] === v)
          );
          const cursor = {
            sort(spec = {}) {
              const entries = Object.entries(spec);
              if (entries.length > 0) {
                const [field, dir] = entries[0];
                results = [...results].sort((a, b) =>
                  a[field] < b[field] ? -dir : a[field] > b[field] ? dir : 0
                );
              }
              return cursor;
            },
            limit(n) {
              results = results.slice(0, n);
              return cursor;
            },
            async toArray() {
              return results.map((doc) => ({ ...doc }));
            },
          };
          return cursor;
        },
        async insertOne(doc) {
          if (doc._id !== undefined && items.some((d) => d._id === doc._id)) {
            throw new Error(`Ya existe un registro con _id ${doc._id}`);
          }
          const saved = { ...doc };
          items.push(saved);
          return { insertedId: saved._id };
        },
        async findOneAndUpdate(filter, update) {
          const idx = items.findIndex((doc) =>
            Object.entries(filter).every(([k, v]) => doc[k] === v)
          );
          if (idx === -1) return null;
          items[idx] = { ...items[idx], ...(update.$set || {}) };
          return { ...items[idx] };
        },
        async deleteOne(filter = {}) {
          const idx = items.findIndex((doc) =>
            Object.entries(filter).every(([k, v]) => doc[k] === v)
          );
          if (idx === -1) return { deletedCount: 0 };
          items.splice(idx, 1);
          return { deletedCount: 1 };
        },
      };
    },
  };
}

async function connectMongo() {
  if (db) return db;

  if (!process.env.MONGO_URI) {
    console.warn('[AI Studio] MONGO_URI no configurado — usando mock en memoria para MongoDB');
    usingMock = true;
    db = createMockMongoDb();
    return db;
  }

  try {
    client = new MongoClient(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 2000,
    });
    await client.connect();
    usingMock = false;
    db = client.db('artesanos');
    console.log('MongoDB conectado -> artesanos');
    return db;
  } catch (err) {
    console.warn('[AI Studio] MongoDB no conectado — usando mock en memoria:', err.message);
    usingMock = true;
    db = createMockMongoDb();
    return db;
  }
}

function getMongoDb() {
  if (!db) {
    usingMock = true;
    db = createMockMongoDb();
  }
  return db;
}

function isMongoMock() {
  return usingMock;
}

module.exports = { connectMongo, getMongoDb, isMongoMock };