import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Every test file starts its own in-memory MongoDB: the first run downloads the binary
    hookTimeout: 120_000,
    // pnpm test fails below 100 %. Not measured: the entry points, which only wire tested modules together
    // (src/index.ts → server.ts, src/scripts/* → src/cli/*).
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts", "../shared/**/*.ts"],
      allowExternal: true,
      exclude: ["src/index.ts", "src/scripts/**"],
      thresholds: { 100: true },
    },
  },
});
