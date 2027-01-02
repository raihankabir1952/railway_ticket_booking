import "dotenv/config";

import app from "./app.ts";

const configuredPort = Number.parseInt(process.env.PORT ?? "", 10);
const port =
  Number.isFinite(configuredPort) && configuredPort > 0
    ? configuredPort
    : 5000;

if (!process.env.VERCEL) {
  app.listen(port, () => {
    console.log(`Server running on port ${port}`);
  });
}

export default app;
