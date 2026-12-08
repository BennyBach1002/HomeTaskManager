import { defineConfig } from "vitest/config";

// Security rule tests. They need the Firebase emulators: npm run test:rules.
export default defineConfig({
  test: {
    include: ["test/rules/**/*.test.js"],
    environment: "node",
    fileParallelism: false,
  },
});
