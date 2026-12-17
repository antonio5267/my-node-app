require('dotenv').config();
const { MongoClient } = require('mongodb');

const uri = process.env.MONGO_URI;
const dbName = process.env.MONGO_DB || 'bbmo_01_23';

function handleError(err) {
  if (err.code === 'ECONNREFUSED' || err.name === 'MongoNetworkError') {
    console.error('[ECONNREFUSED] Сервер MongoDB недоступен');
  } else if (err.code === 18 || /Authentication failed/i.test(err.message || '')) {
    console.error(`[AUTH_ERROR] Неверный логин/пароль: ${err.message}`);
  } else {
    console.error(`[${err.code || err.name || 'ERROR'}] ${err.message}`);
  }
  process.exitCode = 1;
}

async function main() {
  console.log('=== Подключение к MongoDB ===');
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });

  const heartbeatHandler = () => {
    console.log(`[HEARTBEAT] Успешно: ${new Date().toISOString()}`);
  };
  const heartbeatFailed = () => {
    console.log(`[HEARTBEAT] Ошибка: ${new Date().toISOString()}`);
  };

  try {
    await client.connect();
    client.on('serverHeartbeatSucceeded', heartbeatHandler);
    client.on('serverHeartbeatFailed', heartbeatFailed);

    console.log('✓ Подключение установлено');

    const admin = client.db('admin');
    const db = client.db(dbName);

    const buildInfo = await admin.command({ buildInfo: 1 });
    console.log(`Версия MongoDB: ${buildInfo.version}`);
    console.log(`База данных: ${dbName}`);
    console.log(`Пользователь: ${process.env.MONGO_USER || 'student'}`);

    const ping = await db.command({ ping: 1 });
    console.log(`✓ Ping: ok=${ping.ok}`);

    console.log('\n=== Информация о сервере ===');
    const dbList = await admin.command({ listDatabases: 1 });
    console.log('Список БД:');
    for (const d of dbList.databases) {
      console.log(`- ${d.name}`);
    }

    const collections = await db.listCollections().toArray();
    console.log(`\nКоллекции в ${dbName}:`);
    if (collections.length === 0) {
      console.log('(пусто – БД создана лениво)');
    } else {
      for (const c of collections) console.log(`- ${c.name}`);
    }

    console.log('\n=== Heartbeat ===');
    await new Promise((resolve) => setTimeout(resolve, 12000));
    console.log('✓ Соединение стабильно');
  } catch (err) {
    handleError(err);
  } finally {
    await client.close().catch(() => {});
    console.log('✗ Соединение закрыто');
  }
}

main();