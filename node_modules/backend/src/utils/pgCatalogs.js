const { authPool, isPostgresMock } = require('../config/postgres');

function normalizarClave(valor = '') {
  return String(valor || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

function quoteIdent(ident = '') {
  return `"${String(ident).replace(/"/g, '""')}"`;
}

async function queryConRespaldo(reqDb, sql, params = []) {
  try {
    return await reqDb.query(sql, params);
  } catch (err) {
    if (err.code === '42501' || err.code === '28P01' || err.code === '28000') {
      return await authPool.query(sql, params);
    }
    throw err;
  }
}

function extraerIdYNombre(row, preferredIdCols = [], preferredNameCols = []) {
  const keys = Object.keys(row || {});

  let id = null;
  for (const col of preferredIdCols) {
    const matchKey = keys.find((k) => k.toLowerCase() === col.toLowerCase());
    if (matchKey !== undefined) {
      const n = Number(row[matchKey]);
      if (Number.isInteger(n) && n > 0) {
        id = n;
        break;
      }
    }
  }
  if (id === null) {
    for (const k of keys) {
      if (/^id/i.test(k)) {
        const n = Number(row[k]);
        if (Number.isInteger(n) && n > 0) {
          id = n;
          break;
        }
      }
    }
  }
  if (id === null) {
    for (const k of keys) {
      const n = Number(row[k]);
      if (Number.isInteger(n) && n > 0) {
        id = n;
        break;
      }
    }
  }

  let nombre = '';
  for (const col of preferredNameCols) {
    const matchKey = keys.find((k) => k.toLowerCase() === col.toLowerCase());
    if (matchKey !== undefined && row[matchKey] !== null && row[matchKey] !== undefined) {
      const txt = String(row[matchKey]).trim();
      if (txt) {
        nombre = txt;
        break;
      }
    }
  }
  if (!nombre) {
    for (const k of keys) {
      if (/(estado|nombre|tipo|metodo|desc)/i.test(k) && typeof row[k] === 'string' && row[k].trim()) {
        nombre = row[k].trim();
        break;
      }
    }
  }
  if (!nombre) {
    for (const k of keys) {
      if (typeof row[k] === 'string' && row[k].trim()) {
        nombre = row[k].trim();
        break;
      }
    }
  }

  return { id, nombre };
}

async function descubrirTablaFK(reqDb, { constraintNames = [], sourceSchema = '', sourceTable = '', colKeywords = [] }) {
  if (isPostgresMock()) return null;

  try {
    const { rows } = await queryConRespaldo(
      reqDb,
      `SELECT
         con.conname AS constraint_name,
         ns.nspname AS schema_name,
         cl.relname AS table_name,
         att.attname AS pk_column,
         src_att.attname AS fk_column
       FROM pg_constraint con
       JOIN pg_class src ON src.oid = con.conrelid
       JOIN pg_namespace src_ns ON src_ns.oid = src.relnamespace
       JOIN pg_class cl ON cl.oid = con.confrelid
       JOIN pg_namespace ns ON ns.oid = cl.relnamespace
       JOIN pg_attribute att ON att.attrelid = con.confrelid AND att.attnum = con.confkey[1]
       LEFT JOIN pg_attribute src_att ON src_att.attrelid = con.conrelid AND src_att.attnum = con.conkey[1]
       WHERE con.contype = 'f'
         AND (
           LOWER(con.conname) = ANY($1::text[])
           OR (LOWER(src_ns.nspname) = LOWER($2) AND LOWER(src.relname) = LOWER($3))
         )`,
      [
        constraintNames.map((c) => String(c).toLowerCase()),
        String(sourceSchema || ''),
        String(sourceTable || ''),
      ]
    );

    if (!rows || rows.length === 0) return null;

    const exact = rows.find((r) =>
      constraintNames.some((c) => c.toLowerCase() === String(r.constraint_name || '').toLowerCase())
    );
    if (exact) return exact;

    if (colKeywords.length > 0) {
      const byCol = rows.find((r) =>
        colKeywords.some(
          (kw) =>
            String(r.fk_column || '').toLowerCase().includes(kw.toLowerCase()) ||
            String(r.table_name || '').toLowerCase().includes(kw.toLowerCase())
        )
      );
      if (byCol) return byCol;
    }

    return null;
  } catch {
    return null;
  }
}

async function leerCatalogo(reqDb, config) {
  const {
    fkConstraints = [],
    sourceSchema = '',
    sourceTable = '',
    colKeywords = [],
    candidateTables = [],
    preferredIdCols = [],
    preferredNameCols = [],
  } = config;

  if (!isPostgresMock()) {
    const fk = await descubrirTablaFK(reqDb, {
      constraintNames: fkConstraints,
      sourceSchema,
      sourceTable,
      colKeywords,
    });
    if (fk?.schema_name && fk?.table_name) {
      try {
        const sql = `SELECT * FROM ${quoteIdent(fk.schema_name)}.${quoteIdent(fk.table_name)}`;
        const { rows } = await queryConRespaldo(reqDb, sql);
        const mapped = (rows || [])
          .map((r) => extraerIdYNombre(r, [fk.pk_column, ...preferredIdCols], preferredNameCols))
          .filter((item) => Number.isInteger(item.id) && item.id > 0);
        return { items: mapped, tableFound: `${fk.schema_name}.${fk.table_name}` };
      } catch {
        // Seguir con tablas candidatas
      }
    }
  }

  for (const tabla of candidateTables) {
    try {
      const { rows } = await queryConRespaldo(reqDb, `SELECT * FROM ${tabla}`);
      const mapped = (rows || [])
        .map((r) => extraerIdYNombre(r, preferredIdCols, preferredNameCols))
        .filter((item) => Number.isInteger(item.id) && item.id > 0);
      return { items: mapped, tableFound: tabla };
    } catch {
      // Probar siguiente candidata
    }
  }

  return { items: [], tableFound: null };
}

async function resolverIdDeCatalogo(
  reqDb,
  config,
  { idRecibido = null, nombreRecibido = '', palabrasClave = [], fallbackId = null } = {}
) {
  const { items, tableFound } = await leerCatalogo(reqDb, config);

  if (items.length > 0) {
    const idNum = Number(idRecibido);
    if (Number.isInteger(idNum) && idNum > 0 && items.some((r) => r.id === idNum)) {
      return idNum;
    }

    if (nombreRecibido) {
      const target = normalizarClave(nombreRecibido);
      const exact = items.find((r) => normalizarClave(r.nombre) === target);
      if (exact) return exact.id;
      const partial = items.find((r) => normalizarClave(r.nombre).includes(target));
      if (partial) return partial.id;
    }

    const keywords = Array.isArray(palabrasClave) ? palabrasClave : [palabrasClave];
    for (const kw of keywords) {
      if (!kw) continue;
      const normKw = normalizarClave(kw);
      const match = items.find((r) => normalizarClave(r.nombre).includes(normKw));
      if (match) return match.id;
    }

    return items[0].id;
  }

  if (!isPostgresMock() && tableFound) {
    throw new Error(
      `La tabla de catálogo ${tableFound} en PostgreSQL no tiene registros. Inserta al menos un estado válido para continuar.`
    );
  }

  return Number(idRecibido || fallbackId);
}

async function inspeccionarSP(reqDb, schema, procName) {
  if (isPostgresMock()) return null;
  try {
    const { rows } = await queryConRespaldo(
      reqDb,
      `SELECT p.pronargs, p.proargnames, p.prosrc
       FROM pg_proc p
       JOIN pg_namespace n ON n.oid = p.pronamespace
       WHERE LOWER(n.nspname) = LOWER($1)
         AND LOWER(p.proname) = LOWER($2)
       ORDER BY p.pronargs DESC
       LIMIT 1`,
      [schema, procName]
    );
    return rows[0] || null;
  } catch {
    return null;
  }
}

module.exports = {
  normalizarClave,
  queryConRespaldo,
  descubrirTablaFK,
  leerCatalogo,
  resolverIdDeCatalogo,
  inspeccionarSP,
};
