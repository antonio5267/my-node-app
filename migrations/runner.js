require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

const cfg = {
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  multipleStatements: true,
};

(async () => {
  const cmd = process.argv[2] || 'up';
  const conn = await mysql.createConnection(cfg);
  try {
    await conn.query(`
      CREATE TABLE IF NOT EXISTS migrations (
        id INT PRIMARY KEY AUTO_INCREMENT,
        name VARCHAR(255) UNIQUE NOT NULL,
        applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    const dir = __dirname;
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();

    if (cmd === 'up') {
      const [rows] = await conn.query('SELECT name FROM migrations');
      const applied = new Set(rows.map((r) => r.name));
      let count = 0;
      for (const file of files) {
        if (!applied.has(file)) {
          const sql = fs.readFileSync(path.join(dir, file), 'utf8');
          await conn.query(sql);
          await conn.query('INSERT INTO migrations (name) VALUES (?)', [file]);
          console.log(`[MIGRATE] Applied: ${file}`);
          count++;
        }
      }
      console.log(`[INFO] Миграции применены: ${count}`);
    } else if (cmd === 'down') {
      const [rows] = await conn.query('SELECT name FROM migrations ORDER BY id DESC LIMIT 1');
      if (!rows.length) {
        console.log('[MIGRATE] Нет миграций для отката');
        return;
      }
      const last = rows[0].name;
      if (last === '002_create_groups.sql') {
        await conn.query('DROP TABLE IF EXISTS `groups`');
      } else if (last === '001_create_students.sql') {
        await conn.query('DROP TABLE IF EXISTS students');
      }
      await conn.query('DELETE FROM migrations WHERE name = ?', [last]);
      console.log(`[MIGRATE] Rolled back: ${last}`);
    }
  } finally {
    await conn.end();
  }
})();