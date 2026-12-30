
import { ObjectId } from "mongodb";
import { trainCollection, userCollection } from "./statistics.model.ts";

export interface Statistics {
  totalTrains: number;
  totalRoutes: number;
  totalPassengers: number;
}

export async function getStatistics(): Promise<Statistics> {
  const [totalTrains, totalPassengers] = await Promise.all([
    trainCollection.countDocuments({}),
    userCollection.countDocuments({ role: "PASSENGER" }),
  ]);

  const totalRoutes = await getUniqueRoutes();

  return {
    totalTrains,
    totalRoutes,
    totalPassengers,
  };
}

async function getUniqueRoutes(): Promise<number> {
  const result = await trainCollection.aggregate([
    { $group: {
      _id: { origin: "$origin", destination: "$destination" },
      count: { $sum: 1 },
    }},
    { $count: "total" },
  ]).toArray();

  if (result.length > 0 && typeof result[0]?.total === "number") {
    return result[0].total;
  }
  return 0;
}
