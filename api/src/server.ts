import "dotenv/config";

import app from "./app.ts";
import { connectToMongoDB } from "./config/db.ts";

const PORT = 5000;

async function startServer() {
  try {
    await connectToMongoDB();

    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error);
    process.exit(1);
  }
}

startServer();