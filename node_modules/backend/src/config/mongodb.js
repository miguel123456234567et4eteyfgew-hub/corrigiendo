const { MongoClient } = require('mongodb');

let db = null;
let client = null;

function createMockMongoDb() {
  const collections = new Map();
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
              return results;
            },
          };
          return cursor;
        },
        async insertOne(doc) {
          items.push(doc);
          return { insertedId: doc._id };
        },
        async findOneAndUpdate(filter, update) {
          const idx = items.findIndex((doc) =>
            Object.entries(filter).every(([k, v]) => doc[k] === v)
          );
          if (idx === -1) return null;
          items[idx] = { ...items[idx], ...(update.$set || {}) };
          return items[idx];
        },
      };
    },
  };
}

async function connectMongo() {
  if (db) return db;

  if (!process.env.MONGO_URI) {
    console.warn('[AI Studio] MONGO_URI no configurado — usando mock en memoria para MongoDB');
    db = createMockMongoDb();
    return db;
  }

  try {
    client = new MongoClient(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 3000,
    });
    await client.connect();
    db = client.db('artesanos');
    console.log('MongoDB conectado -> artesanos');
    return db;
  } catch (err) {
    console.warn('[AI Studio] MongoDB no conectado — usando mock en memoria:', err.message);
    db = createMockMongoDb();
    return db;
  }
}

function getMongoDb() {
  if (!db) {
    db = createMockMongoDb();
  }
  return db;
}

module.exports = { connectMongo, getMongoDb };