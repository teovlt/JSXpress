import mongoose from "mongoose";
import { createApp } from "./app.ts";
import { createAuth } from "./auth/auth.ts";
import { logSeedResult, seedFirstAdmin } from "./auth/seed.ts";
import { connectDatabase } from "./config/db.ts";
import { env } from "./config/env.ts";

const db = await connectDatabase(env.MONGODB_URI);
const auth = createAuth(db, { secret: env.AUTH_SECRET, baseURL: env.SITE_URL });

logSeedResult(
  await seedFirstAdmin(auth, db, { email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD, name: env.ADMIN_NAME }),
  env.ADMIN_EMAIL,
);

const app = createApp({ auth, staticDir: env.STATIC_DIR, trustProxy: env.TRUST_PROXY });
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
