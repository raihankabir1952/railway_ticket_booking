import express, { type Express, type Request, type Response } from "express";
import cors from "cors";
import { toNodeHandler } from "better-auth/node";

import router from "./routes/index.ts";
import { auth } from "./lib/auth.ts";
import { connectToMongoDB } from "./config/db.ts";
import { getFrontendOrigins, validateEnvironment } from "./config/env.ts";
import { ensureCoachInventoryIndexes } from "./modules/availability/coach-inventory.model.ts";

const environmentValidation = validateEnvironment();

if (environmentValidation.errors.length > 0) {
  throw new Error(
    `Invalid environment configuration: ${environmentValidation.errors.join(" ")}`,
  );
}

for (const warning of environmentValidation.warnings) {
  console.warn(`Environment warning: ${warning}`);
}

const app: Express = express();

// Allowed frontend origins, configured through environment variables.
const allowedOrigins = getFrontendOrigins();

// CORS configuration
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(null, false);
      }
    },
    credentials: true,
    exposedHeaders: ["Content-Disposition"],
  })
);

// Database initialization
let initializationPromise: Promise<void> | null = null;

async function initializeDatabase() {
  if (!initializationPromise) {
    initializationPromise = (async () => {
      await connectToMongoDB();
      await ensureCoachInventoryIndexes();
    })().catch((error) => {
      initializationPromise = null;
      throw error;
    });
  }

  await initializationPromise;
}

// Initialize MongoDB before handling requests
app.use(async (_req, res, next) => {
  try {
    await initializeDatabase();
    next();
  } catch (error) {
    console.error("Database initialization failed:", error);

    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
});

// Better Auth handler (must be before express.json)
app.all("/api/auth/*splat", toNodeHandler(auth));

// Body parser
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Existing API routes
app.use("/api/v1", router);

// Root route
app.get("/", (_req: Request, res: Response) => {
  res.send("Hello railway");
});

export default app;
