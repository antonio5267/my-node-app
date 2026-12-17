async function create(db, data) {
  const [res] = await db.query(
    'INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?)',
    [data.name, data.group_name, data.course, data.grade ?? null]
  );
  return { id: res.insertId, ...data };
}

async function findById(db, id) {
  const [rows] = await db.query(
    'SELECT id, name, group_name, course, grade, created_at FROM students WHERE id = ?',
    [id]
  );
  return rows[0] || null;
}

async function findAll(db, options = {}) {
  const limit = Math.max(1, Number(options.limit ?? 10));
  const offset = Math.max(0, Number(options.offset ?? 0));
  const where = [];
  const params = [];

  if (options.group_name) { where.push('group_name = ?'); params.push(options.group_name); }
  if (options.course) { where.push('course = ?'); params.push(Number(options.course)); }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const [[{ total }]] = await db.query(`SELECT COUNT(*) AS total FROM students ${whereSql}`, params);
  const [rows] = await db.query(
    `SELECT id, name, group_name, course, grade, created_at
     FROM students ${whereSql}
     ORDER BY id ASC LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return {
    data: rows,
    pagination: {
      total,
      limit,
      offset,
      pages: Math.ceil(total / limit) || 1,
    },
  };
}

async function update(db, id, data) {
  const fields = [];
  const params = [];
  for (const key of ['name', 'group_name', 'course', 'grade']) {
    if (data[key] !== undefined) {
      fields.push(`${key} = ?`);
      params.push(data[key]);
    }
  }
  if (!fields.length) return { affectedRows: 0, changedRows: 0 };
  params.push(id);
  const [res] = await db.query(`UPDATE students SET ${fields.join(', ')} WHERE id = ?`, params);
  return { affectedRows: res.affectedRows, changedRows: res.changedRows };
}

async function deleteById(db, id) {
  const [res] = await db.query('DELETE FROM students WHERE id = ?', [id]);
  return { affectedRows: res.affectedRows };
}

async function getStats(db) {
  const [[summary]] = await db.query(`
    SELECT COUNT(*) AS total, ROUND(AVG(grade), 2) AS averageGrade
    FROM students
  `);
  const [groups] = await db.query(
    'SELECT group_name, COUNT(*) AS cnt FROM students GROUP BY group_name ORDER BY group_name'
  );
  const byGroup = {};
  for (const g of groups) byGroup[g.group_name] = g.cnt;
  return { total: summary.total, averageGrade: summary.averageGrade, byGroup };
}

async function batchCreate(pool, items) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    console.log('[TX] BEGIN TRANSACTION');
    const ids = [];
    for (const item of items) {
      const [res] = await conn.query(
        'INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?)',
        [item.name ?? null, item.group_name ?? null, item.course ?? null, item.grade ?? null]
      );
      ids.push(res.insertId);
      console.log(`[TX] INSERT INTO students (id=${res.insertId})`);
    }
    await conn.commit();
    console.log('[TX] COMMIT');
    return { created: ids.length, ids, transaction: 'committed' };
  } catch (err) {
    await conn.rollback();
    console.log(`[TX] ROLLBACK (${err.code})`);
    err.transaction = 'rolled_back';
    throw err;
  } finally {
    conn.release();
  }
}

module.exports = { create, findById, findAll, update, deleteById, getStats, batchCreate };