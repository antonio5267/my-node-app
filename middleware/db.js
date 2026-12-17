const mysql = require('mysql2/promise');
const cfg = require('../config/db');
const { recordQuery } = require('../config/metrics');

const pool = mysql.createPool({
  ...cfg,
  connectionLimit: 10,
  decimalNumbers: true,
  allowPublicKeyRetrieval: true,
});

console.log('[INFO] Пул MySQL создан (лимит: 10)');

async function dbMiddleware(ctx, next) {
  const user = cfg.user;

  const runQuery = async (sql, params) => {
    const start = Date.now();
    const shortSql = sql.replace(/\s+/g, ' ').trim();
    const ts = new Date().toISOString().slice(0, 19).replace('T', ' ');
    try {
      const res = await pool.query(sql, params);
      const ms = Date.now() - start;
      recordQuery(ms, false);
      console.log(`[${ts}] [${user}] ${shortSql} (${ms}ms)`);
      return res;
    } catch (err) {
      const ms = Date.now() - start;
      recordQuery(ms, true);
      console.log(`[${ts}] [${user}] ERROR ${err.code}: ${shortSql} (${ms}ms)`);
      throw err;
    }
  };

  ctx.db = {
    query: runQuery,
    getConnection: () => pool.getConnection(),
    pool,
  };

  await next();
}

module.exports = { dbMiddleware, pool };