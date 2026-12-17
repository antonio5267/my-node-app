require('dotenv').config();
const mysqlCore = require('mysql2');          // для .stream() и событий пула
const mysql = require('mysql2/promise');      // для async/await

const cfg = {
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
};

async function demoErrors() {
  console.log('=== Демонстрация ошибок ===');

  // 1. ECONNREFUSED (несуществующий порт)
  try {
    const badConn = await mysql.createConnection({ ...cfg, port: 9999 });
    await badConn.end();
  } catch (err) {
    if (err.code === 'ECONNREFUSED') {
      console.log(`[ECONNREFUSED] Сервер недоступен: ${cfg.host}:9999`);
    } else {
      console.log(`[${err.code}] ${err.message}`);
    }
  }

  // 2. ER_ACCESS_DENIED_ERROR (неверный пароль)
  try {
    const badConn = await mysql.createConnection({ ...cfg, password: 'wrong_password' });
    await badConn.end();
  } catch (err) {
    console.log(`[${err.code}] Неверный пароль для пользователя ${cfg.user}`);
  }

  const pool = mysql.createPool({ ...cfg, connectionLimit: 5 });

  try {
    // 3. ER_PARSE_ERROR (синтаксис)
    try {
      await pool.query('SELECT * FRM students');
    } catch (err) {
      console.log(`[${err.code}] Синтаксическая ошибка: SELECT * FRM students`);
    }

    // Подготовим таблицу для проверки дубликатов и NULL
    await pool.query(`
      CREATE TABLE IF NOT EXISTS err_test (
        id INT PRIMARY KEY,
        name VARCHAR(50) NOT NULL
      )
    `);
    await pool.query('DELETE FROM err_test');
    await pool.query('INSERT INTO err_test (id, name) VALUES (1, "Test")');

    // 4. ER_DUP_ENTRY (дубликат ключа)
    try {
      await pool.query('INSERT INTO err_test (id, name) VALUES (1, "Duplicate")');
    } catch (err) {
      console.log(`[${err.code}] Дублирование ключа: id=1`);
    }

    // 5. ER_BAD_NULL_ERROR (NULL в NOT NULL)
    try {
      await pool.query('INSERT INTO err_test (id, name) VALUES (2, NULL)');
    } catch (err) {
      console.log(`[${err.code}] NULL в NOT NULL столбце: name`);
    }
  } finally {
    await pool.end();
  }
}

function demoPoolErrors() {
  console.log('\n=== Обработка ошибок пула ===');
  let pool = mysqlCore.createPool({ ...cfg, connectionLimit: 5 });

  function attachPoolListener(p) {
    p.on('error', (err) => {
      console.log(`[POOL ERROR] ${err.code || err.message}`);
      if (err.code === 'PROTOCOL_CONNECTION_LOST' || err.fatal) {
        console.log('[POOL] Пересоздание пула...');
        pool = mysqlCore.createPool({ ...cfg, connectionLimit: 5 });
        attachPoolListener(pool);
      }
    });
  }

  attachPoolListener(pool);

  // Симулируем глобальную ошибку пула (как в методичке)
  pool.emit('error', Object.assign(new Error('Connection lost'), { code: 'PROTOCOL_CONNECTION_LOST', fatal: true }));

  pool.end();
}

async function demoStreaming() {
  console.log('\n=== Потоковый запрос ===');
  const pool = mysql.createPool({ ...cfg, connectionLimit: 5 });

  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS big_data (
        id INT PRIMARY KEY AUTO_INCREMENT,
        payload VARCHAR(120) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    const [[{ cnt }]] = await pool.query('SELECT COUNT(*) AS cnt FROM big_data');
    if (cnt < 100000) {
      console.log('Генерация 100000 записей (батчами)...');
      await pool.query('TRUNCATE TABLE big_data');
      const batchSize = 2000;
      const total = 100000;
      for (let i = 0; i < total; i += batchSize) {
        const values = [];
        const params = [];
        for (let j = 0; j < batchSize; j++) {
          values.push('(?)');
          params.push(`Record payload data #${i + j + 1} for streaming test`);
        }
        await pool.query(`INSERT INTO big_data (payload) VALUES ${values.join(',')}`, params);
      }
      console.log('✓ 100000 записей сгенерировано');
    }

    console.log('Чтение 100000 записей через .stream()...');
    const streamPool = mysqlCore.createPool({ ...cfg, connectionLimit: 1 });

    const start = Date.now();
    let count = 0;
    const memBefore = process.memoryUsage().heapUsed;
    let peakHeap = memBefore;

    await new Promise((resolve, reject) => {
      const query = streamPool.query('SELECT * FROM big_data');
      const stream = query.stream({ highWaterMark: 1000 });

      stream.on('data', (row) => {
        count++;
        if (count % 10000 === 0) {
          const pct = Math.round((count / 100000) * 100);
          console.log(`[STREAM] Получено: ${count} (${pct}%)`);
        }
        const cur = process.memoryUsage().heapUsed;
        if (cur > peakHeap) peakHeap = cur;
      });

      stream.on('end', () => {
        const sec = ((Date.now() - start) / 1000).toFixed(1);
        const peakMb = ((peakHeap - memBefore) / 1024 / 1024).toFixed(1);
        console.log(`✓ Обработано за ${sec} сек`);
        console.log(`Пик памяти (прирост): ${Math.max(Number(peakMb), 1)} МБ`);
        resolve();
      });

      stream.on('error', reject);
    });

    streamPool.end();

    // Сравнение: обычный SELECT целиком
    console.log('Сравнение: SELECT целиком');
    const m1 = process.memoryUsage().heapUsed;
    const [rows] = await pool.query('SELECT * FROM big_data');
    const m2 = process.memoryUsage().heapUsed;
    const bufferedMb = ((m2 - m1) / 1024 / 1024).toFixed(1);
    console.log(`Получено строк: ${rows.length}`);
    console.log(`Потребление памяти при буферизации: ~${Math.max(Number(bufferedMb), 1)} МБ`);
    console.log('(При больших объёмах буферизация приводит к JavaScript heap out of memory)');
  } finally {
    await pool.end();
  }
}

async function demoTx() {
  console.log('\n=== Транзакция ===');
  const pool = mysql.createPool({ ...cfg, connectionLimit: 5 });

  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS tx_students (
        id INT PRIMARY KEY,
        name VARCHAR(100) NOT NULL
      )
    `);
    await pool.query('DELETE FROM tx_students');

    // 1. Успешная транзакция
    console.log('--- Успешная транзакция ---');
    console.log('Начало транзакции');
    const conn1 = await pool.getConnection();
    try {
      await conn1.beginTransaction();
      await conn1.query('INSERT INTO tx_students (id, name) VALUES (?, ?)', [1, 'Иван']);
      console.log('✓ INSERT 1 выполнен');
      await conn1.query('INSERT INTO tx_students (id, name) VALUES (?, ?)', [2, 'Мария']);
      console.log('✓ INSERT 2 выполнен');
      await conn1.commit();
      console.log('✓ COMMIT выполнен');
    } catch (err) {
      await conn1.rollback();
      console.log('Rollback выполнен');
    } finally {
      conn1.release();
      console.log('Соединение возвращено в пул');
    }

    // 2. Откат транзакции (дубликат id)
    console.log('\n--- Откат транзакции ---');
    console.log('Начало транзакции');
    const conn2 = await pool.getConnection();
    try {
      await conn2.beginTransaction();
      await conn2.query('INSERT INTO tx_students (id, name) VALUES (?, ?)', [3, 'Петр']);
      console.log('✓ INSERT 1 выполнен');
      await conn2.query('INSERT INTO tx_students (id, name) VALUES (?, ?)', [4, 'Анна']);
      console.log('✓ INSERT 2 выполнен');
      await conn2.query('INSERT INTO tx_students (id, name) VALUES (?, ?)', [1, 'Дубликат']);
      console.log('✓ INSERT 3 выполнен');
      await conn2.commit();
    } catch (err) {
      console.log(`✗ INSERT 3 не выполнен (${err.code || 'дубликат'})`);
      await conn2.rollback();
      console.log('Rollback выполнен');
    } finally {
      conn2.release();
      console.log('Соединение возвращено в пул');
    }

    const [[{ finalCnt }]] = await pool.query('SELECT COUNT(*) AS finalCnt FROM tx_students');
    console.log(`Итог в таблице tx_students: ${finalCnt} (должно быть 2, откат сработал)`);
  } finally {
    await pool.end();
  }
}

(async () => {
  await demoErrors();
  demoPoolErrors();
  await demoStreaming();
  await demoTx();
})();