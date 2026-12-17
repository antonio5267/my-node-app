const { MongoClient } = require('mongodb');

const uri = process.env.MONGO_URI;
const dbName = process.env.MONGO_DB || 'bbmo_01_23';

let client;
let db;

async function connectMongo() {
  client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
  await client.connect();
  db = client.db(dbName);
  console.log(`[INFO] MongoDB подключена: ${dbName}`);
  return { client, db };
}

function getClient() { return client; }
function getDb() { return db; }

module.exports = { connectMongo, getClient, getDb };