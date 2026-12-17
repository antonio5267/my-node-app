async function findAll(db) {
  const [rows] = await db.query(`
    SELECT g.id, g.name, COUNT(s.id) AS students_count
    FROM \`groups\` g
    LEFT JOIN students s ON s.group_name = g.name
    GROUP BY g.id, g.name
    ORDER BY g.id
  `);
  return rows;
}

async function findById(db, id) {
  const [rows] = await db.query('SELECT id, name FROM `groups` WHERE id = ?', [id]);
  return rows[0] || null;
}

async function create(db, name) {
  const [res] = await db.query('INSERT INTO `groups` (name) VALUES (?)', [name]);
  return { id: res.insertId, name };
}

module.exports = { findAll, findById, create };