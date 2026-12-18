require('dotenv').config();
const { MongoClient } = require('mongodb');

const uri = process.env.MONGO_URI;
const dbName = process.env.MONGO_DB || 'bbmo_01_23';

let client;
let db;

async function connectDB() {
  client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
  await client.connect();
  db = client.db(dbName);

  await db.collection('users').createIndex({ email: 1 }, { unique: true });
  await db.collection('users').createIndex({ group_name: 1 });
  await db.collection('users').createIndex({ name: 'text', email: 'text' });

  console.log('[INFO] MongoDB подключена:', dbName);
  return { client, db };
}

async function closeDB() { if (client) await client.close(); }
function getDb() { return db; }
function getClient() { return client; }

module.exports = { connectDB, closeDB, getDb, getClient };