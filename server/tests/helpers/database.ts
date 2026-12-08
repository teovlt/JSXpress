import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach } from "vitest";
import { connectDatabase } from "../../src/config/db.ts";

/**
 * A real, throwaway MongoDB for one test file: started before its tests, emptied before each test, stopped after.
 * The first run downloads the MongoDB binary (~100 MB, cached afterwards).
 */
export const useTestDatabase = () => {
  let server: MongoMemoryServer;
  const handle = { db: undefined as unknown as Awaited<ReturnType<typeof connectDatabase>> };

  beforeAll(async () => {
    server = await MongoMemoryServer.create();
    handle.db = await connectDatabase(server.getUri("jsxpress-test"));
  }, 120_000);

  beforeEach(async () => {
    await handle.db.dropDatabase();
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await server?.stop();
  });

  return handle;
};
