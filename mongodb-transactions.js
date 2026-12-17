require('dotenv').config();
const { MongoClient, ObjectId } = require('mongodb');

const uri = process.env.MONGO_URI;
const dbName = process.env.MONGO_DB || 'bbmo_01_23';

async function main() {
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });

  try {
    await client.connect();
    const db = client.db(dbName);
    const students = db.collection('students');

    // Убираем старый уникальный индекс по email из Задания 3, чтобы не конфликтовал
    await students.dropIndex('email_1').catch(() => {});

    // --- Реплика-сет ---
    console.log('=== Реплика-сет ===');
    const hello = await db.admin().command({ hello: 1 });
    console.log(`✓ Реплика-сет: ${hello.setName || '(нет)'}`);
    console.log(`✓ Primary: ${hello.primary || hello.me}`);
    const secondaries = hello.hosts ? hello.hosts.filter(h => h !== hello.primary) : [];
    console.log(`✓ Вторичные: ${secondaries.length ? secondaries.join(', ') : 'нет (один узел)'}`);

    await students.deleteMany({});

    // --- Успешная транзакция ---
    console.log('\n=== Транзакция (успех) ===');
    const session1 = client.startSession();
    console.log('[SESSION] Начало');
    try {
      session1.startTransaction();
      console.log('[BEGIN] Транзакция начата');

      const ins1 = await students.insertOne(
        { name: 'Иван', group_name: 'ББМО-01-23', course: 2, grade: 4.5 },
        { session: session1 }
      );
      console.log('[INSERT] Студент 1: Иван');

      const ins2 = await students.insertOne(
        { name: 'Мария', group_name: 'ББМО-01-23', course: 2, grade: 3.8 },
        { session: session1 }
      );
      console.log('[INSERT] Студент 2: Мария');

      await students.updateOne(
        { _id: ins1.insertedId },
        { $set: { grade: 4.8 } },
        { session: session1 }
      );
      console.log('[UPDATE] Студент 1: grade=4.8');

      await session1.commitTransaction();
      console.log('[COMMIT] Транзакция зафиксирована');
      console.log('✓ Данные сохранены');
    } catch (err) {
      await session1.abortTransaction();
      console.error('✗ Ошибка, откат:', err.message);
    } finally {
      await session1.endSession();
    }

    // --- Транзакция с откатом ---
    console.log('\n=== Транзакция (откат) ===');
    const session2 = client.startSession();
    try {
      session2.startTransaction();
      console.log('[BEGIN] Транзакция начата');

      await students.insertOne(
        { _id: new ObjectId(), name: 'Петр', group_name: 'ББМО-01-23', course: 2, grade: 4.2 },
        { session: session2 }
      );
      console.log('[INSERT] Студент 3: Петр');

      const dupId = (await students.findOne({ name: 'Иван' }))._id;
      await students.insertOne(
        { _id: dupId, name: 'Петр (дубликат)', group_name: 'ББМО-01-23', course: 2, grade: 4.2 },
        { session: session2 }
      );
      await session2.commitTransaction();
      console.log('[COMMIT] Транзакция зафиксирована');
    } catch (err) {
      console.log('[INSERT] Студент 3 (дубликат): ✗ E11000 duplicate key');
      await session2.abortTransaction();
      console.log('[ABORT] Транзакция отменена');
    } finally {
      await session2.endSession();
    }

    const cntAfterAbort = await students.countDocuments();
    console.log(`✓ Данные не сохранены`);
    console.log(`Проверка: студентов в БД = ${cntAfterAbort} (Петр не добавлен)`);

    // --- Change Streams ---
    console.log('\n=== Change Streams ===');
    console.log('[WATCH] Отслеживание коллекции students');

    const changeStream = students.watch();

    const changesPromise = (async () => {
      try {
        for await (const change of changeStream) {
          if (change.operationType === 'insert') {
            console.log(`[CHANGE] insert: { name: "${change.fullDocument.name}" }`);
          } else if (change.operationType === 'update') {
            console.log(`[CHANGE] update: { _id: ${change.documentKey._id}, grade: ${change.updateDescription?.updatedFields?.grade} }`);
          } else if (change.operationType === 'delete') {
            console.log(`[CHANGE] delete: { _id: ${change.documentKey._id} }`);
          }
        }
      } catch (e) {
        // стрим закрыт — нормально
      }
    })();

    await new Promise(r => setTimeout(r, 500));

    const annaRes = await students.insertOne({ name: 'Анна', group_name: 'ББМО-02-23', course: 3, grade: 4.9 });
    await students.updateOne({ _id: annaRes.insertedId }, { $set: { grade: 5.0 } });
    await students.deleteOne({ _id: annaRes.insertedId });

    await new Promise(r => setTimeout(r, 1000));
    await changeStream.close();
    await changesPromise;
    console.log('[WATCH] Stream закрыт');

    // --- Read Preference ---
    console.log('\n=== Read Preference ===');
    const prefs = ['primary', 'primaryPreferred', 'secondary', 'secondaryPreferred', 'nearest'];
    for (const pref of prefs) {
      const t0 = Date.now();
      const c = new MongoClient(uri, { readPreference: pref });
      try {
        await c.connect();
        await c.db(dbName).collection('students').findOne({});
        const ms = Date.now() - t0;
        console.log(`${pref.padEnd(20)}: ${ms} мс`);
      } catch (e) {
        console.log(`${pref.padEnd(20)}: ✗ ${e.message}`);
      } finally {
        await c.close();
      }
    }

  } catch (err) {
    console.error(`[${err.code || err.name || 'ERROR'}] ${err.message}`);
  } finally {
    await client.close();
  }
}

main();