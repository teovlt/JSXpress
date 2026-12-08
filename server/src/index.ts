import mongoose from "mongoose";
import { createApp } from "./app.ts";
import { connectDatabase } from "./config/db.ts";
import { env } from "./config/env.ts";

await connectDatabase(env.MONGODB_URI);

const app = createApp({ staticDir: env.STATIC_DIR, trustProxy: env.TRUST_PROXY });
const server = app.listen(env.PORT, () => {
  console.log(`Server listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
});

// docker stop sends SIGTERM: finish the requests in flight and close MongoDB cleanly
const shutdown = (signal: string) => {
  console.log(`${signal} received, shutting down`);
  server.close(async () => {
    await mongoose.disconnect();
    process.exit(0);
  });
};
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
