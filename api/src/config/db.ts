import "dotenv/config";

import { MongoClient } from "mongodb";

import { getEnvValue } from "./env.ts";

function buildMongoUri(): string {
  const directUri =
    getEnvValue(process.env, "MONGODB_URI") ??
    getEnvValue(process.env, "DATABASE_URL");

  if (directUri) {
    return directUri;
  }

  const username = getEnvValue(process.env, "DB_USER");
  const password = getEnvValue(process.env, "DB_PASSWORD");

  if (!username || !password) {
    throw new Error(
      "MongoDB connection is not configured. Set MONGODB_URI (or DATABASE_URL), or both DB_USER and DB_PASSWORD.",
    );
  }

  return `mongodb+srv://${encodeURIComponent(username)}:${encodeURIComponent(password)}@cluster0.jyvl71r.mongodb.net/`;
}

const client = new MongoClient(buildMongoUri(), {
  maxPoolSize: 10,
  serverSelectionTimeoutMS: 10_000,
});

let connectionPromise: Promise<MongoClient> | null = null;
let hasLoggedConnection = false;

export async function connectToMongoDB() {
  try {
    if (!connectionPromise) {
      connectionPromise = client.connect().catch((error) => {
        connectionPromise = null;
        throw error;
      });
    }

    await connectionPromise;

    if (!hasLoggedConnection) {
      hasLoggedConnection = true;
      console.log("You successfully connected to MongoDB!");
    }
  } catch (err) {
    console.error("MongoDB connection failed:", err);
    throw err;
  }
}

const databaseName = getEnvValue(process.env, "MONGODB_DB_NAME") ?? "railwayDB";

export const db = client.db(databaseName);

export { client };

export async function disconnectFromMongoDB() {
  connectionPromise = null;
  hasLoggedConnection = false;
  await client.close();
}
