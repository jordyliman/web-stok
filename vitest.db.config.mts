import { defineConfig } from "vitest/config";

// Database tests: run against a real Postgres (see README).
export default defineConfig({
  test: {
    include: ["tests/db/**/*.test.ts"],
    globalSetup: ["tests/db/global-setup.ts"],
    environment: "node",
    fileParallelism: false,
    testTimeout: 20000,
  },
});
