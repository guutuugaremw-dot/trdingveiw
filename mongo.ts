import dns from 'node:dns';
import { Db, MongoClient } from 'mongodb';

let client: MongoClient | null = null;
let database: Db | null = null;
let lastError: string | null = null;

async function tryConnect(uri: string, dbName: string): Promise<Db> {
  const nextClient = new MongoClient(uri, {
    serverSelectionTimeoutMS: 8000,
  });
  try {
    await nextClient.connect();
    const db = nextClient.db(dbName);
    await db.command({ ping: 1 });
    client = nextClient;
    database = db;
    return db;
  } catch (err) {
    await nextClient.close().catch(() => {});
    throw err;
  }
}

/**
 * Connects to MongoDB Atlas using MONGODB_URI and verifies connectivity with a ping.
 * Falls back to public DNS resolvers if Node's c-ares SRV lookup hits ECONNREFUSED.
 */
export async function connectMongo(): Promise<Db | null> {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    lastError = 'MONGODB_URI is not set';
    console.warn('[MongoDB] Skipping connection: MONGODB_URI is not configured.');
    return null;
  }

  if (database) {
    return database;
  }

  const dbName = process.env.MONGODB_DB_NAME?.trim() || 'trdingveiw';

  try {
    const db = await tryConnect(uri, dbName);
    lastError = null;
    console.log(`[MongoDB] Connected successfully to database "${dbName}".`);
    return db;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const isSrvDnsError =
      uri.startsWith('mongodb+srv://') &&
      (msg.includes('querySrv') || msg.includes('ECONNREFUSED') || msg.includes('ETIMEOUT'));

    if (isSrvDnsError) {
      try {
        dns.setServers(['8.8.8.8', '1.1.1.1']);
        const db = await tryConnect(uri, dbName);
        lastError = null;
        console.log(`[MongoDB] Connected successfully to database "${dbName}" (via DNS fallback).`);
        return db;
      } catch (retryErr) {
        lastError = retryErr instanceof Error ? retryErr.message : String(retryErr);
        console.error('[MongoDB] Connection failed:', lastError);
        return null;
      }
    }

    lastError = msg;
    console.error('[MongoDB] Connection failed:', lastError);
    return null;
  }
}

/**
 * Returns the active MongoDB database instance and connection status.
 */
export function getMongoStatus(): {
  connected: boolean;
  dbName: string | null;
  error: string | null;
} {
  return {
    connected: Boolean(database),
    dbName: database ? database.databaseName : null,
    error: lastError,
  };
}

/**
 * Gracefully closes the MongoDB client connection.
 */
export async function closeMongo(): Promise<void> {
  if (client) {
    await client.close();
    client = null;
    database = null;
  }
}
