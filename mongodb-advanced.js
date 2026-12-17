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

    // --- Подготовка данных ---
    await students.deleteMany({});
    await students.dropIndexes().catch(() => {});
    await db.collection('groups').deleteMany({});

    console.log('Генерация тестовых данных (10000 студентов)...');
    const groups = [
      { _id: 1, name: 'ББМО-01-23', curator: 'Иванов И.И.' },
      { _id: 2, name: 'ББМО-02-23', curator: 'Петрова А.С.' },
      { _id: 3, name: 'ББМО-03-23', curator: 'Сидоров В.П.' },
    ];
    await db.collection('groups').insertMany(groups);

    const firstNames = ['Иван', 'Мария', 'Петр', 'Анна', 'Олег', 'Елена', 'Дмитрий', 'Ольга', 'Сергей', 'Татьяна'];
    const lastNames = ['Иванов', 'Петров', 'Сидоров', 'Козлова', 'Смирнов', 'Волкова', 'Морозов', 'Новикова', 'Федоров', 'Соколова'];
    const groupNames = ['ББМО-01-23', 'ББМО-02-23', 'ББМО-03-23'];

    const batch = [];
    for (let i = 1; i <= 10000; i++) {
      batch.push({
        name: `${firstNames[i % firstNames.length]} ${lastNames[i % lastNames.length]}`,
        group_name: groupNames[i % groupNames.length],
        course: (i % 4) + 1,
        grade: Number((2.0 + ((i * 37) % 31) / 10).toFixed(2)),
        email: `student${i}@example.com`,
        created_at: new Date(),
      });
      if (batch.length === 1000) {
        await students.insertMany(batch);
        batch.length = 0;
      }
    }
    if (batch.length) await students.insertMany(batch);
    console.log('✓ 10000 документов вставлено');

    // --- Курсоры ---
    console.log('\n=== Курсоры ===');
    console.log('Итерация через for await:');
    const start = Date.now();
    let count = 0;
    const cursor = students.find({}).batchSize(1000);
    for await (const doc of cursor) {
      count++;
    }
    console.log(`Получено ${count} документов за ${((Date.now() - start) / 1000).toFixed(2)} сек`);

    console.log('\nЧерез toArray() (загружает всё в память):');
    const arr = await students.find({}).toArray();
    console.log(`toArray: получено ${arr.length} документов`);
    arr.length = 0; // освобождаем

    // --- Агрегации ---
    console.log('\n=== Агрегации ===');
    const avgByGroup = await students.aggregate([
      { $group: { _id: '$group_name', avgGrade: { $avg: '$grade' } } },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, group: '$_id', avgGrade: { $round: ['$avgGrade', 2] } } },
    ]).toArray();
    console.log('Средний балл по группам:');
    for (const g of avgByGroup) {
      console.log(`${g.group}: ${g.avgGrade}`);
    }

    const byCourse = await students.aggregate([
      { $group: { _id: '$course', count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]).toArray();
    console.log('Количество по курсам:');
    for (const c of byCourse) {
      console.log(`${c._id} курс: ${c.count}`);
    }

    const top10 = await students.aggregate([
      { $sort: { grade: -1 } },
      { $limit: 10 },
      { $project: { _id: 0, name: 1, grade: 1 } },
    ]).toArray();
    console.log('Топ-10 студентов по оценке:');
    for (const t of top10) {
      console.log(`{ name: "${t.name}", grade: ${t.grade} }`);
    }

    // $lookup
    const lookup = await db.collection('groups').aggregate([
      {
        $lookup: {
          from: 'students',
          localField: 'name',
          foreignField: 'group_name',
          as: 'studentsDocs',
        },
      },
      {
        $project: {
          _id: 0,
          group_name: '$name',
          students: { $size: '$studentsDocs' },
          curator: 1,
        },
      },
      { $sort: { group_name: 1 } },
    ]).toArray();
    console.log('$lookup (JOIN с groups):');
    for (const row of lookup) {
      console.log(`{ group_name: "${row.group_name}", students: ${row.students}, curator: "${row.curator}" }`);
    }

    // --- Индексы ---
    console.log('\n=== Индексы ===');
    console.log('Создан индекс:', await students.createIndex({ group_name: 1 }));
    console.log('Создан индекс:', await students.createIndex({ group_name: 1, grade: -1 }));
    console.log('Создан уникальный индекс:', await students.createIndex({ email: 1 }, { unique: true }));

    // explain без индекса (ищем по полю, которого нет в индексе)
    const explainNoIndex = await students.find({ name: 'Иван Иванов' }).explain('executionStats');
    console.log('\nexplain() без индекса по name:');
    console.log(`executionTimeMillis: ${explainNoIndex.executionStats.executionTimeMillis}`);
    console.log(`totalDocsExamined: ${explainNoIndex.executionStats.totalDocsExamined}`);

    // explain с индексом (создадим индекс по name)
    await students.createIndex({ name: 1 });
    const explainWithIndex = await students.find({ name: 'Иван Иванов' }).explain('executionStats');
    console.log('\nexplain() с индексом по name:');
    console.log(`executionTimeMillis: ${explainWithIndex.executionStats.executionTimeMillis}`);
    console.log(`totalDocsExamined: ${explainWithIndex.executionStats.totalDocsExamined}`);

    // --- Текстовый поиск ---
    console.log('\n=== Текстовый поиск ===');
    console.log('Создан текстовый индекс:', await students.createIndex({ name: 'text' }));
    const textResults = await students.find(
      { $text: { $search: 'Иван' } },
      { projection: { name: 1, score: { $meta: 'textScore' } } }
    ).sort({ score: { $meta: 'textScore' } }).limit(5).toArray();

    const totalFound = await students.countDocuments({ $text: { $search: 'Иван' } });
    console.log('find({ $text: { $search: "Иван" } });');
    console.log(`Найдено: ${totalFound} документов`);
    for (const t of textResults) {
      console.log(`{ score: ${t.score.toFixed(2)}, name: "${t.name}" }`);
    }

  } catch (err) {
    console.error(`[${err.code || err.name || 'ERROR'}] ${err.message}`);
  } finally {
    await client.close();
  }
}

main();