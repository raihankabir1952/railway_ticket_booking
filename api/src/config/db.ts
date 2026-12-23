
import { MongoClient } from "mongodb";
import "dotenv/config";

const client = new MongoClient(
  `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASSWORD}@cluster0.jyvl71r.mongodb.net/`
);

let connectionPromise: Promise<MongoClient> | null = null;

export async function connectToMongoDB() {
  try {
    if (!connectionPromise) {
      connectionPromise = client.connect().catch((error) => {
        connectionPromise = null;
        throw error;
      });
    }

    await connectionPromise;
    console.log("You successfully connected to MongoDB!");
  } catch (err) {
    console.error("MongoDB connection failed:", err);
    throw err;
  }
}

export const db = client.db("railwayDB");

export { client };

export async function disconnectFromMongoDB() {
  connectionPromise = null;
  await client.close();
}
