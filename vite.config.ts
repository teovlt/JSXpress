import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
      "@shared": path.resolve(import.meta.dirname, "./shared"),
    },
  },
  server: {
    // In development the API runs on its own port (pnpm dev:api); in production the same server serves both
    proxy: {
      "/api": "http://localhost:3000",
      "/robots.txt": "http://localhost:3000",
      "/sitemap.xml": "http://localhost:3000",
    },
  },
  // Front-end tests (pnpm test). The API has its own, in server/
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
    setupFiles: ["./src/test/setup.ts"],
    // pnpm test fails below 100 %. Not measured: shadcn's generated components (src/components/ui), the entry point
    // that only mounts the app (main.tsx) and the test helpers. shared/ is measured by the API's tests.
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/components/ui/**", "src/main.tsx", "src/test/**", "src/**/*.test.{ts,tsx}", "src/vite-env.d.ts"],
      thresholds: { 100: true },
    },
  },
});
