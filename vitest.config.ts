import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["features/**/*.test.ts", "app/src/**/*.test.ts"],
    coverage: {
      reporter: ["text", "html"],
    },
  },
});
