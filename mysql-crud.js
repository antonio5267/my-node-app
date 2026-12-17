require('dotenv').config();
const mysql = require('mysql2/promise');

const cfg = {
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
};

async function main() {
  const pool = mysql.createPool({ ...cfg, connectionLimit: 10 });

  try {
    // 1. Создание таблицы
    console.log('=== Создание таблицы ===');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS students (
        id INT PRIMARY KEY AUTO_INCREMENT,
        name VARCHAR(100) NOT NULL,
        group_name VARCHAR(20) NOT NULL,
        course INT NOT NULL,
        grade DECIMAL(3,2),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    // Очистим старые данные для чистого прогона
    await pool.query('DELETE FROM students');
    await pool.query('ALTER TABLE students AUTO_INCREMENT = 1');
    console.log('✓ Таблица students создана');

    // 2. INSERT (Create)
    console.log('\n=== INSERT ===');
    const [res1] = await pool.query(
      'INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?)',
      ['Иван', 'ББМО-01-23', 2, 4.50]
    );
    console.log(`✓ Вставлен студент: id=${res1.insertId}, affectedRows=${res1.affectedRows}`);

    const [resMany] = await pool.query(
      'INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?), (?, ?, ?, ?), (?, ?, ?, ?)',
      [
        'Мария', 'ББМО-01-23', 2, 3.80,
        'Петр', 'ББМО-01-23', 2, 4.20,
        'Анна', 'ББМО-02-23', 3, 4.90,
      ]
    );
    console.log(`✓ Вставлено 3 студента: affectedRows=${resMany.affectedRows}`);

    // 3. SELECT (Read)
    console.log('\n=== SELECT ===');
    console.log('Все студенты:');
    const [all] = await pool.query('SELECT id, name, group_name, course, grade FROM students ORDER BY id');
    for (const s of all) {
      console.log(`id=${s.id}, name=${s.name}, group=${s.group_name}, course=${s.course}, grade=${Number(s.grade).toFixed(2)}`);
    }

    console.log('\nСтуденты группы ББМО-01-23 (сортировка по grade):');
    const [groupSorted] = await pool.query(
      'SELECT id, name, grade FROM students WHERE group_name = ? ORDER BY grade DESC',
      ['ББМО-01-23']
    );
    for (const s of groupSorted) {
      console.log(`id=${s.id}, name=${s.name}, grade=${Number(s.grade).toFixed(2)}`);
    }

    console.log('\nПагинация (LIMIT 2 OFFSET 1):');
    const [paged] = await pool.query(
      'SELECT id, name FROM students ORDER BY id LIMIT ? OFFSET ?',
      [2, 1]
    );
    for (const s of paged) {
      console.log(`id=${s.id}, name=${s.name}`);
    }

    // 4. UPDATE
    console.log('\n=== UPDATE ===');
    const [upd1] = await pool.query(
      'UPDATE students SET grade = ? WHERE id = ?',
      [4.75, 1]
    );
    console.log(`✓ Обновлён студент id=1: affectedRows=${upd1.affectedRows}, changedRows=${upd1.changedRows}`);

    const [upd2] = await pool.query(
      'UPDATE students SET grade = ? WHERE id = ?',
      [4.75, 1]
    );
    console.log(`✓ Повторное обновление: affectedRows=${upd2.affectedRows}, changedRows=${upd2.changedRows}`);

    // 5. DELETE
    console.log('\n=== DELETE ===');
    const [del1] = await pool.query('DELETE FROM students WHERE id = ?', [1]);
    console.log(`✓ Удалён студент id=1: affectedRows=${del1.affectedRows}`);

    const [delGroup] = await pool.query('DELETE FROM students WHERE group_name = ?', ['ББМО-02-23']);
    console.log(`✓ Удалены студенты группы ББМО-02-23: affectedRows=${delGroup.affectedRows}`);

    // 6. Защита от SQL-инъекции
    console.log('\n=== Защита от SQL-инъекции ===');
    const evil = "'; DROP TABLE students; --";
    console.log(`Попытка инъекции: "${evil}"`);

    // Параметризованный запрос — безопасен
    const [safeRows] = await pool.query('SELECT * FROM students WHERE name = ?', [evil]);
    console.log(`✓ Параметризованный запрос безопасен (найдено строк: ${safeRows.length})`);

    // Демонстрация опасной конкатенации (НЕ выполняем, чтобы не снести таблицу, просто показываем SQL)
    const unsafeSql = `SELECT * FROM students WHERE name = '${evil}'`;
    console.log('✗ Конкатенация привела бы к выполнению:');
    console.log('  ' + unsafeSql);
    console.log('  (таблица students была бы удалена)');

    // Проверяем, что таблица на месте
    const [check] = await pool.query('SELECT COUNT(*) AS cnt FROM students');
    console.log(`✓ Таблица students цела, записей осталось: ${check[0].cnt}`);

  } catch (err) {
    console.error(`[${err.code}] ${err.message}`);
  } finally {
    await pool.end();
  }
}

main();