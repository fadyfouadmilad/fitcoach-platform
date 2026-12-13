/**
 * MySQL database access layer.
 *
 * The application code was originally written against node-postgres (`pg`).
 * Rather than rewrite ~450 call sites, this module exposes the same small
 * surface the app relies on, backed by mysql2:
 *
 *   pool.query(text, params)  -> Promise<{ rows, rowCount, insertId, affectedRows }>
 *   pool.connect()            -> Promise<client>  (client.query / client.release)
 *   pool.end()
 *
 * Compatibility handled here:
 *   - `$1, $2 ...` positional placeholders (may repeat / be out of order)
 *   - `INSERT/UPDATE/DELETE ... RETURNING cols` (MySQL has no RETURNING)
 *   - TINYINT(1) columns are returned as JS booleans (like Postgres BOOLEAN)
 *   - plain objects / arrays passed as params are serialised to JSON
 *
 * Anything else that was Postgres-specific (ON CONFLICT, ::casts, ILIKE, ANY(),
 * INTERVAL '..', ->> operators) has been rewritten to MySQL syntax at the call site.
 */
const mysql = require('mysql2/promise');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const DB_HOST = process.env.DB_HOST || 'localhost';
const IS_LOCAL_DB = ['localhost', '127.0.0.1', '::1'].includes(DB_HOST);

const config = {
  host: DB_HOST,
  // MySQL 8 accounts use caching_sha2_password. Without TLS, the client must
  // fetch the server's RSA key to send the password; that is safe on localhost.
  // For a remote DB set DB_SSL=true instead (or override with
  // DB_ALLOW_PUBLIC_KEY_RETRIEVAL=true/false).
  allowPublicKeyRetrieval: process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL
    ? process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === 'true'
    : IS_LOCAL_DB,
  ...(process.env.DB_SSL === 'true' ? { ssl: { rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false' } } : {}),
  port: parseInt(process.env.DB_PORT || '3306', 10),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'fitness_coaching_db',
  charset: 'utf8mb4',
  waitForConnections: true,
  connectionLimit: parseInt(process.env.DB_POOL_SIZE || '10', 10),
  queueLimit: 0,
  // Return BOOLEAN (TINYINT(1)) as true/false, everything else as mysql2 default.
  typeCast(field, next) {
    if (field.type === 'TINY' && field.length === 1) {
      const v = field.string();
      return v === null ? null : v === '1';
    }
    return next();
  }
};

const mysqlPool = mysql.createPool(config);

// ---------------------------------------------------------------------------
// SQL helpers
// ---------------------------------------------------------------------------

const normalizeParam = (v) => {
  if (v === undefined) return null;
  if (v === null) return null;
  if (v instanceof Date || Buffer.isBuffer(v)) return v;
  if (Array.isArray(v) || typeof v === 'object') return JSON.stringify(v);
  return v;
};

/**
 * Replace `$n` placeholders with escaped literal values. String literals,
 * quoted identifiers and comments are skipped so `$` / `?` inside them are safe.
 */
const bindParams = (sql, params = []) => {
  if (!params || params.length === 0) return sql;
  let out = '';
  let i = 0;
  const n = sql.length;
  while (i < n) {
    const ch = sql[i];
    // quoted string / identifier
    if (ch === "'" || ch === '"' || ch === '`') {
      let j = i + 1;
      while (j < n) {
        if (sql[j] === '\\' && ch !== '`') { j += 2; continue; }
        if (sql[j] === ch) {
          if (sql[j + 1] === ch) { j += 2; continue; } // doubled quote escape
          break;
        }
        j++;
      }
      out += sql.slice(i, j + 1);
      i = j + 1;
      continue;
    }
    // -- line comment
    if (ch === '-' && sql[i + 1] === '-') {
      const j = sql.indexOf('\n', i);
      const end = j === -1 ? n : j;
      out += sql.slice(i, end);
      i = end;
      continue;
    }
    // placeholder
    if (ch === '$' && /[0-9]/.test(sql[i + 1] || '')) {
      let j = i + 1;
      while (j < n && /[0-9]/.test(sql[j])) j++;
      const idx = parseInt(sql.slice(i + 1, j), 10) - 1;
      if (idx < 0 || idx >= params.length) {
        throw new Error(`SQL placeholder $${idx + 1} has no bound value`);
      }
      out += mysql.escape(normalizeParam(params[idx]));
      i = j;
      continue;
    }
    out += ch;
    i++;
  }
  return out;
};

/**
 * Index of a top-level (not inside parentheses or quotes) keyword, searching
 * from the end when `last` is true.
 */
const findTopLevelKeyword = (sql, keyword, { last = false } = {}) => {
  const re = new RegExp(`\\b${keyword}\\b`, 'gi');
  let depth = 0;
  let quote = null;
  const hits = [];
  // Precompute depth/quote state per index.
  const state = new Array(sql.length);
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (quote) {
      if (ch === '\\' && quote !== '`') { state[i] = false; state[i + 1] = false; i++; continue; }
      if (ch === quote) quote = null;
      state[i] = false;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') { quote = ch; state[i] = false; continue; }
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    state[i] = depth === 0;
  }
  let m;
  while ((m = re.exec(sql))) {
    if (state[m.index]) hits.push(m.index);
  }
  if (hits.length === 0) return -1;
  return last ? hits[hits.length - 1] : hits[0];
};

const splitReturning = (text) => {
  const idx = findTopLevelKeyword(text, 'RETURNING', { last: true });
  if (idx === -1) return { sql: text, returning: null };
  const returning = text.slice(idx + 'RETURNING'.length).replace(/;\s*$/, '').trim();
  return { sql: text.slice(0, idx).trim(), returning };
};

const toResult = (res) => {
  if (Array.isArray(res)) {
    return { rows: res, rowCount: res.length };
  }
  return {
    rows: [],
    rowCount: res.affectedRows,
    affectedRows: res.affectedRows,
    insertId: res.insertId
  };
};

const selectByIds = async (conn, table, alias, returning, ids) => {
  if (!ids.length) return { rows: [], rowCount: 0 };
  const ref = alias || table;
  const sql = `SELECT ${returning} FROM \`${table}\`${alias ? ' ' + alias : ''} WHERE ${ref}.id IN (${ids.map((id) => mysql.escape(id)).join(', ')}) ORDER BY ${ref}.id`;
  const [rows] = await conn.query(sql);
  return { rows, rowCount: rows.length };
};

/**
 * Execute a statement that ended in `RETURNING ...` by running it and
 * reading the affected rows back by primary key `id`.
 */
const runWithReturning = async (conn, sql, params, returning) => {
  // INSERT
  let m = sql.match(/^\s*INSERT\s+(?:IGNORE\s+)?INTO\s+`?(\w+)`?/i);
  if (m) {
    const table = m[1];
    const [res] = await conn.query(bindParams(sql, params));
    const isUpsert = /ON\s+DUPLICATE\s+KEY\s+UPDATE/i.test(sql);
    if (!res.insertId || (!isUpsert && !res.affectedRows)) return { rows: [], rowCount: 0 };
    let ids;
    if (isUpsert) {
      ids = [res.insertId]; // relies on `id = LAST_INSERT_ID(id)` in the update list
    } else {
      ids = Array.from({ length: res.affectedRows }, (_, k) => res.insertId + k);
    }
    const out = await selectByIds(conn, table, null, returning, ids);
    out.insertId = res.insertId;
    return out;
  }

  // UPDATE  (UPDATE table [alias] SET ... WHERE ...)
  m = sql.match(/^\s*UPDATE\s+`?(\w+)`?(?:\s+(?:AS\s+)?(?!SET\b)(\w+))?\s+SET\b/i);
  if (m) {
    const [, table, alias] = m;
    const whereIdx = findTopLevelKeyword(sql, 'WHERE', { last: true });
    const where = whereIdx === -1 ? '' : sql.slice(whereIdx);
    const ref = alias || table;
    const [idRows] = await conn.query(
      bindParams(`SELECT ${ref}.id AS id FROM \`${table}\`${alias ? ' ' + alias : ''} ${where}`, params)
    );
    const ids = idRows.map((r) => r.id);
    await conn.query(bindParams(sql, params));
    return selectByIds(conn, table, alias, returning, ids);
  }

  // DELETE  (DELETE FROM table WHERE ...)
  m = sql.match(/^\s*DELETE\s+FROM\s+`?(\w+)`?/i);
  if (m) {
    const table = m[1];
    const whereIdx = findTopLevelKeyword(sql, 'WHERE', { last: true });
    const where = whereIdx === -1 ? '' : sql.slice(whereIdx);
    const [rows] = await conn.query(bindParams(`SELECT ${returning} FROM \`${table}\` ${where}`, params));
    await conn.query(bindParams(sql, params));
    return { rows, rowCount: rows.length };
  }

  throw new Error('RETURNING is only supported on INSERT / UPDATE / DELETE statements');
};

const runQuery = async (conn, text, params) => {
  if (typeof text === 'object' && text !== null) {
    // pg-style query config object: { text, values }
    params = text.values;
    text = text.text;
  }
  const { sql, returning } = splitReturning(text);
  if (returning) return runWithReturning(conn, sql, params || [], returning);
  const [res] = await conn.query(bindParams(sql, params || []));
  return toResult(res);
};

// ---------------------------------------------------------------------------
// pg-compatible facade
// ---------------------------------------------------------------------------

const wrapClient = (conn) => ({
  query: (text, params) => runQuery(conn, text, params),
  release: () => conn.release()
});

const pool = {
  async query(text, params) {
    const conn = await mysqlPool.getConnection();
    try {
      return await runQuery(conn, text, params);
    } finally {
      conn.release();
    }
  },
  async connect() {
    const conn = await mysqlPool.getConnection();
    return wrapClient(conn);
  },
  end: () => mysqlPool.end(),
  on: () => pool, // pg API compatibility (no-op)
  raw: mysqlPool,
  // exported for tests
  _internals: { bindParams, splitReturning, findTopLevelKeyword }
};

module.exports = pool;
