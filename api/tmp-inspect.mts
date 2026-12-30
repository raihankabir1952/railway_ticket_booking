import { connectToMongoDB, disconnectFromMongoDB, db } from "./src/config/db.ts";

await connectToMongoDB();
const trains = await db
  .collection("trains")
  .find({}, { projection: { origin: 1, destination: 1, route: 1, status: 1 } })
  .toArray();
const normalized = (v: unknown) => String(v ?? "").trim().toLowerCase();
const pairs = new Set(
  trains.map((t) => `${normalized(t.origin)}|${normalized(t.destination)}`),
);
const withRoute = trains.filter(
  (t) => Array.isArray(t.route) && t.route.length > 0,
);
const routeSigs = new Set(
  withRoute.map((t) =>
    (t.route as Array<{ stationId: unknown }>)
      .map((s) => String(s.stationId))
      .join(">"),
  ),
);
const users = await db
  .collection("user")
  .aggregate([{ $group: { _id: "$role", count: { $sum: 1 } } }])
  .toArray();
console.log(
  JSON.stringify(
    {
      trainCount: trains.length,
      statuses: trains.reduce<Record<string, number>>((acc, t) => {
        const key = String(t.status);
        acc[key] = (acc[key] ?? 0) + 1;
        return acc;
      }, {}),
      withRouteArray: withRoute.length,
      uniquePairs: pairs.size,
      uniqueRouteArrays: routeSigs.size,
      pairs: [...pairs],
      userRoles: users,
    },
    null,
    2,
  ),
);
await disconnectFromMongoDB();
