require('dotenv').config();
const { MongoClient } = require('mongodb');

const uri = process.env.MONGO_URI;
const dbName = process.env.MONGO_DB || 'bbmo_01_23';

async function main() {
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });

  try {
    await client.connect();
    const db = client.db(dbName);
    const students = db.collection('students');

    console.log(`\n=== Коллекция students (группа ББМО-01-23) ===`);

    // Очистим коллекцию для чистого прогона
    await students.deleteMany({});
    await students.dropIndexes().catch(() => {});

    // Создаём индекс по group_name
    await students.createIndex({ group_name: 1 });

    // --- INSERT ---
    console.log('\n--- INSERT ---');
    const insertOneRes = await students.insertOne({
      name: 'Иван',
      group_name: 'ББМО-01-23',
      course: 2,
      grade: 4.5,
      created_at: new Date(),
    });
    console.log(`✔ Вставлен: insertedId=${insertOneRes.insertedId}`);

    const insertManyRes = await students.insertMany([
      { name: 'Мария', group_name: 'ББМО-01-23', course: 2, grade: 3.8, created_at: new Date() },
      { name: 'Петр', group_name: 'ББМО-01-23', course: 2, grade: 4.2, created_at: new Date() },
      { name: 'Анна', group_name: 'ББМО-02-23', course: 3, grade: 4.9, created_at: new Date() },
      { name: 'Олег', group_name: 'ББМО-01-23', course: 2, grade: 2.5, created_at: new Date() },
      { name: 'Елена', group_name: 'ББМО-01-23', course: 3, grade: 2.1, created_at: new Date() },
      { name: 'Дмитрий', group_name: 'ББМО-03-23', course: 1, grade: 2.9, created_at: new Date() },
    ]);
    console.log(`✔ Вставлено 6 документов: insertedIds=${JSON.stringify(Object.values(insertManyRes.insertedIds))}`);

    // --- SELECT ---
    console.log('\n--- SELECT ---');
    const allDocs = await students.find({}).toArray();
    console.log(`Все документы (${allDocs.length}):`);
    for (const d of allDocs) {
      console.log(`{ _id: ${d._id}, name: "${d.name}", group: "${d.group_name}", grade: ${d.grade} }`);
    }

    const groupDocs = await students.find({ group_name: 'ББМО-01-23' }).toArray();
    console.log(`\nС фильтром по группе (${groupDocs.length}):`);
    for (const d of groupDocs) {
      console.log(`{ name: "${d.name}", group: "${d.group_name}", grade: ${d.grade} }`);
    }

    const sortedDocs = await students.find({ group_name: 'ББМО-01-23' }).sort({ grade: -1 }).toArray();
    console.log('\nС сортировкой по grade (DESC):');
    for (const d of sortedDocs) {
      console.log(`{ name: "${d.name}", grade: ${d.grade} }`);
    }

    const pagedDocs = await students.find({}).sort({ _id: 1 }).limit(3).skip(1).toArray();
    console.log('\nПагинация (limit 3, skip 1):');
    for (const d of pagedDocs) {
      console.log(`{ name: "${d.name}", group: "${d.group_name}" }`);
    }

    const oneDoc = await students.findOne({ _id: insertOneRes.insertedId });
    console.log('\nfindOne по _id:');
    console.log(`{ name: "${oneDoc.name}", grade: ${oneDoc.grade} }`);

    // --- Проекция ---
    console.log('\n--- Проекция (только name, grade) ---');
    const projected = await students.find({}, { projection: { name: 1, grade: 1, _id: 0 } }).toArray();
    for (const d of projected) {
      console.log(`{ name: "${d.name}", grade: ${d.grade} }`);
    }

    // --- UPDATE ---
    console.log('\n--- UPDATE ---');
    const updOne = await students.updateOne(
      { _id: insertOneRes.insertedId },
      { $set: { grade: 4.8 }, $push: { tags: 'updated' } }
    );
    console.log(`✔ updateOne: matchedCount=${updOne.matchedCount}, modifiedCount=${updOne.modifiedCount}`);

    const updMany = await students.updateMany(
      { group_name: 'ББМО-01-23' },
      { $inc: { course: 1 } }
    );
    console.log(`✔ updateMany (group=ББМО-01-23, $inc: course+1): matchedCount=${updMany.matchedCount}, modifiedCount=${updMany.modifiedCount}`);

    // --- DELETE ---
    console.log('\n--- DELETE ---');
    const delOne = await students.deleteOne({ _id: insertOneRes.insertedId });
    console.log(`✔ deleteOne: deletedCount=${delOne.deletedCount}`);

    const delMany = await students.deleteMany({ grade: { $lt: 3 } });
    console.log(`✔ deleteMany (grade < 3): deletedCount=${delMany.deletedCount}`);

    const finalCount = await students.countDocuments();
    console.log(`\nИтого документов в коллекции: ${finalCount}`);

  } catch (err) {
    console.error(`[${err.code || err.name || 'ERROR'}] ${err.message}`);
  } finally {
    await client.close();
  }
}

main();