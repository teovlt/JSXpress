import { env } from "./config/env.ts";
import { startServer } from "./server.ts";

// The entry point: everything it runs lives in server.ts, which the tests cover
const { stop } = await startServer(env);

// docker stop sends SIGTERM: finish the requests in flight and close MongoDB cleanly
for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.on(signal, async () => {
    console.log(`${signal} received, shutting down`);
    await stop();
    process.exit(0);
  });
}
