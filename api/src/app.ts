
import express, { type Express, type Request, type Response } from "express";
import cors from "cors";
import { toNodeHandler } from "better-auth/node";

import router from "./routes/index.ts";
import { auth } from "./lib/auth.ts";

const app: Express = express();

// CORS configuration
app.use(
  cors({
    origin: "http://localhost:3000",
    credentials: true,
    exposedHeaders: ["Content-Disposition"],
  })
);

// Better Auth handler (must be before express.json)
app.all("/api/auth/*splat", toNodeHandler(auth));

// Body parser
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Existing API routes
app.use("/api/v1", router);

app.get("/", (req: Request, res: Response) => {
  res.send("Hello railway");
});

export default app;
