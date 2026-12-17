require('dotenv').config();
const mysql = require('mysql2/promise');

const cfg = {
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
};

function handleError(err) {
  if (err.code === 'ECONNREFUSED') {
    console.error(`[ECONNREFUSED] Сервер недоступен: ${cfg.host}:${cfg.port}`);
  } else if (err.code === 'ER_ACCESS_DENIED_ERROR') {
    console.error(`[ER_ACCESS_DENIED_ERROR] Неверный пароль для пользователя ${cfg.user}`);
  } else {
    console.error(`[${err.code || 'ERROR'}] ${err.message}`);
  }
  process.exitCode = 1;
}

async function singleConnection() {
  console.log('=== Одиночное соединение ===');
  let conn;
  try {
    conn = await mysql.createConnection(cfg);
    console.log('✔ Подключение установлено');

    const [rows] = await conn.query(
      'SELECT VERSION() AS v, DATABASE() AS db, CURRENT_USER() AS u'
    );
    console.log('Версия MySQL:', rows[0].v);
    console.log('Текущая БД:', rows[0].db);
    console.log('Пользователь:', rows[0].u);
  } catch (err) {
    handleError(err);
  } finally {
    if (conn) {
      await conn.end();
      console.log('✗ Соединение закрыто');
    }
  }
}

async function poolConnection() {
  console.log('\n=== Пул соединений ===');
  const pool = mysql.createPool({ ...cfg, connectionLimit: 10 });
  try {
    console.log('✔ Пул создан (лимит: 10)');
    const [rows] = await pool.query(
      'SELECT VERSION() AS v, DATABASE() AS db, CURRENT_USER() AS u'
    );
    console.log('Версия MySQL:', rows[0].v);
    console.log('Текущая БД:', rows[0].db);
    console.log('Соединений в пуле:', pool.pool.config.connectionLimit);
    console.log('✓ Пул готов к работе');
  } catch (err) {
    handleError(err);
  } finally {
    await pool.end();
  }
}

(async () => {
  await singleConnection();
  await poolConnection();
})();