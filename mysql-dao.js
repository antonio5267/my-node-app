require('dotenv').config();
const mysql = require('mysql2/promise');

const cfg = {
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  connectionLimit: 10,
  decimalNumbers: true,
  allowPublicKeyRetrieval: true,
};

class StudentDAO {
  constructor(pool) {
    this.pool = pool;
  }

  validate(data, isUpdate = false) {
    const errors = [];
    const d = data || {};

    if (!isUpdate || d.name !== undefined) {
      if (!d.name || typeof d.name !== 'string' || d.name.trim().length < 2 || d.name.trim().length > 100) {
        errors.push('name слишком короткое (мин. 2 символа) или длиннее 100');
      }
    }
    if (!isUpdate || d.group_name !== undefined) {
      if (!d.group_name || !/^ББМО-\d{2}-\d{2}$/.test(d.group_name)) {
        errors.push('group_name не соответствует формату ББМО-XX-XX');
      }
    }
    if (!isUpdate || d.course !== undefined) {
      const c = Number(d.course);
      if (!Number.isInteger(c) || c < 1 || c > 4) {
        errors.push('course должно быть целым от 1 до 4');
      }
    }
    if (d.grade !== undefined && d.grade !== null) {
      const g = Number(d.grade);
      if (Number.isNaN(g) || g < 0 || g > 5) {
        errors.push('grade должно быть от 0 до 5');
      }
    }

    if (errors.length) {
      const err = new Error(errors.join('; '));
      err.validation = errors;
      throw err;
    }
  }

  async create(data) {
    this.validate(data, false);
    const [res] = await this.pool.query(
      'INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?)',
      [data.name.trim(), data.group_name, Number(data.course), data.grade ?? null]
    );
    return { id: res.insertId, name: data.name.trim() };
  }

  async findById(id) {
    const [rows] = await this.pool.query(
      'SELECT id, name, group_name, course, grade, created_at FROM students WHERE id = ?',
      [id]
    );
    return rows[0] || null;
  }

  async findAll(options = {}) {
    const limit = Math.max(1, Number(options.limit ?? 10));
    const offset = Math.max(0, Number(options.offset ?? 0));

    const where = [];
    const params = [];

    if (options.group_name) {
      where.push('group_name = ?');
      params.push(options.group_name);
    }
    if (options.course !== undefined) {
      where.push('course = ?');
      params.push(Number(options.course));
    }
    if (options.grade_min !== undefined) {
      where.push('grade >= ?');
      params.push(Number(options.grade_min));
    }
    if (options.grade_max !== undefined) {
      where.push('grade <= ?');
      params.push(Number(options.grade_max));
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const allowedSort = {
      name: 'name',
      grade: 'grade',
      created_at: 'created_at',
    };
    const sortBy = allowedSort[options.sortBy] || 'id';
    const sortDir = String(options.sortDir || 'ASC').toUpperCase() === 'DESC' ? 'DESC' : 'ASC';

    const [[{ total }]] = await this.pool.query(
      `SELECT COUNT(*) AS total FROM students ${whereSql}`,
      params
    );

    const [rows] = await this.pool.query(
      `SELECT id, name, group_name, course, grade, created_at
       FROM students ${whereSql}
       ORDER BY ${sortBy} ${sortDir}
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    const pages = Math.ceil(total / limit) || 1;
    const page = Math.floor(offset / limit) + 1;

    return {
      data: rows,
      total,
      page,
      pages,
      limit,
      offset,
    };
  }

  async update(id, data) {
    this.validate(data, true);
    const fields = [];
    const params = [];

    if (data.name !== undefined) {
      fields.push('name = ?');
      params.push(data.name.trim());
    }
    if (data.group_name !== undefined) {
      fields.push('group_name = ?');
      params.push(data.group_name);
    }
    if (data.course !== undefined) {
      fields.push('course = ?');
      params.push(Number(data.course));
    }
    if (data.grade !== undefined) {
      fields.push('grade = ?');
      params.push(data.grade === null ? null : Number(data.grade));
    }

    if (!fields.length) throw new Error('Нет полей для обновления');

    params.push(id);
    const [res] = await this.pool.query(
      `UPDATE students SET ${fields.join(', ')} WHERE id = ?`,
      params
    );
    return { affectedRows: res.affectedRows, changedRows: res.changedRows };
  }

  async delete(id) {
    const [res] = await this.pool.query('DELETE FROM students WHERE id = ?', [id]);
    return { affectedRows: res.affectedRows };
  }

  async search(query) {
    if (!query || !query.trim()) return [];
    const [rows] = await this.pool.query(
      'SELECT id, name, group_name, course, grade FROM students WHERE name LIKE ? ORDER BY id',
      [`%${query.trim()}%`]
    );
    return rows;
  }

  async getStats() {
    const [[summary]] = await this.pool.query(`
      SELECT
        COUNT(*) AS total,
        ROUND(AVG(grade), 2) AS avgGrade,
        MIN(grade) AS minGrade,
        MAX(grade) AS maxGrade
      FROM students
    `);

    const [byGroupRows] = await this.pool.query(
      'SELECT group_name, COUNT(*) AS cnt FROM students GROUP BY group_name ORDER BY group_name'
    );
    const [byCourseRows] = await this.pool.query(
      'SELECT course, COUNT(*) AS cnt FROM students GROUP BY course ORDER BY course'
    );

    const byGroup = {};
    for (const r of byGroupRows) byGroup[r.group_name] = r.cnt;

    const byCourse = {};
    for (const r of byCourseRows) byCourse[`${r.course} курс`] = r.cnt;

    return {
      total: summary.total,
      avgGrade: summary.avgGrade,
      minGrade: summary.minGrade,
      maxGrade: summary.maxGrade,
      byGroup,
      byCourse,
    };
  }
}

async function ensureAndSeed(pool) {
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

  const [[{ cnt }]] = await pool.query('SELECT COUNT(*) AS cnt FROM students');
  if (cnt < 100) {
    await pool.query('DELETE FROM students');
    await pool.query('ALTER TABLE students AUTO_INCREMENT = 1');

    const firstNames = ['Иван', 'Мария', 'Петр', 'Анна', 'Олег', 'Елена', 'Дмитрий', 'Ольга', 'Сергей', 'Татьяна'];
    const lastNames = ['Иванов', 'Петров', 'Сидоров', 'Козлова', 'Смирнов', 'Волкова', 'Морозов', 'Новикова', 'Федоров', 'Соколова'];
    const groups = ['ББМО-01-23', 'ББМО-02-23', 'ББМО-03-23'];
    const counts = [40, 35, 25];

    const values = [];
    const params = [];
    let idx = 0;
    for (let g = 0; g < groups.length; g++) {
      for (let i = 0; i < counts[g]; i++) {
        const name = `${firstNames[idx % firstNames.length]} ${lastNames[idx % lastNames.length]}`;
        const course = (idx % 4) + 1;
        const grade = Number((2.5 + ((idx * 37) % 26) / 10).toFixed(2));
        values.push('(?, ?, ?, ?)');
        params.push(name, groups[g], Math.min(course, 4), Math.min(grade, 5.0));
        idx++;
      }
    }
    await pool.query(`INSERT INTO students (name, group_name, course, grade) VALUES ${values.join(',')}`, params);
    console.log('✓ Сгенерировано 100 тестовых студентов');
  }
}

(async () => {
  const pool = mysql.createPool(cfg);
  try {
    await ensureAndSeed(pool);
    const dao = new StudentDAO(pool);

    console.log('\n=== StudentDAO (группа ББМО-01-23) ===');

    console.log('--- Создание с валидацией ---');
    const created = await dao.create({ name: 'Тестовый Студент', group_name: 'ББМО-01-23', course: 2, grade: 4.5 });
    console.log(`✓ Создан: id=${created.id}, name=${created.name}`);

    for (const bad of [
      { name: 'А', group_name: 'ББМО-01-23', course: 2, grade: 4 },
      { name: 'Иван', group_name: 'WRONG-123', course: 2, grade: 4 },
      { name: 'Иван', group_name: 'ББМО-01-23', course: 9, grade: 4 },
    ]) {
      try {
        await dao.create(bad);
      } catch (e) {
        console.log(`✗ Ошибка: ${e.message}`);
      }
    }

    console.log('\n--- Пагинация ---');
    const page1 = await dao.findAll({ limit: 5, offset: 0 });
    console.log(`findAll({ limit: 5, offset: 0 }):`);
    console.log(`  Всего: ${page1.total}, Страница: ${page1.page}/${page1.pages}`);
    for (const s of page1.data) {
      console.log(`  id=${s.id}, name=${s.name}, group=${s.group_name}, grade=${Number(s.grade).toFixed(2)}`);
    }

    console.log('\n--- Фильтры ---');
    const f1 = await dao.findAll({ group_name: 'ББМО-01-23', course: 2, limit: 5 });
    console.log(`findAll({ group_name: 'ББМО-01-23', course: 2 }):`);
    console.log(`  Найдено: ${f1.total} студентов`);

    const f2 = await dao.findAll({ grade_min: 4.0, grade_max: 5.0, limit: 5 });
    console.log(`findAll({ grade_min: 4.0, grade_max: 5.0 }):`);
    console.log(`  Найдено: ${f2.total} студентов`);

    console.log('\n--- Поиск ---');
    const found = await dao.search('Иван');
    console.log(`search('Иван'):`);
    console.log(`  Найдено: ${found.length} студентов`);
    for (const s of found.slice(0, 5)) {
      console.log(`  id=${s.id}, name=${s.name}`);
    }

    console.log('\n--- Статистика ---');
    const stats = await dao.getStats();
    console.log(`Всего студентов: ${stats.total}`);
    console.log(`Средний балл: ${stats.avgGrade}`);
    console.log(`Минимальная оценка: ${stats.minGrade}`);
    console.log(`Максимальная оценка: ${stats.maxGrade}`);
    console.log('По группам:');
    for (const [g, c] of Object.entries(stats.byGroup)) {
      console.log(`  ${g}: ${c}`);
    }
    console.log('По курсам:');
    for (const [c, cnt] of Object.entries(stats.byCourse)) {
      console.log(`  ${c}: ${cnt}`);
    }

    // Удалим тестового студента, чтобы не портил статистику
    await dao.delete(created.id);
  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
})();