import { connectToMongoDB, disconnectFromMongoDB } from "../config/db.ts";
import { trainCollection } from "../modules/train/train.model.ts";

async function backfillTrainSearchStatus() {
  await connectToMongoDB();

  try {
    const result = await trainCollection.updateMany(
      { status: { $exists: false } },
      { $set: { status: "ACTIVE" } },
    );
    await trainCollection.createIndex(
      { status: 1, "route.stationId": 1 },
      { name: "trains_status_route_station_idx" },
    );
    await trainCollection.createIndex(
      { status: 1, origin: 1, destination: 1 },
      { name: "trains_status_origin_destination_idx" },
    );

    console.log(
      `Train status migration complete: ${result.modifiedCount} document(s) set to ACTIVE.`,
    );
  } finally {
    await disconnectFromMongoDB();
  }
}

backfillTrainSearchStatus().catch((error: unknown) => {
  console.error("Train status migration failed:", error);
  process.exitCode = 1;
});
