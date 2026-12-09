import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  // Lets tests import app code that uses the "~/..." paths.
  resolve: { alias: { "~": path.resolve(__dirname, "app") } },
  test: {
    environment: "node",
    include: ["tests/integration/**/*.test.ts"],
    globalSetup: ["./tests/setup.ts"],
    testTimeout: 30000,
    hookTimeout: 60000,
    fileParallelism: false,
  },
});