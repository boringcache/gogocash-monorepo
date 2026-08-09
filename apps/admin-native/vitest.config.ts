import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  root: __dirname,
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
  resolve: {
    alias: [
      { find: /^@admin\/(.*)$/, replacement: path.resolve(__dirname, "./src/$1") },
    ],
  },
});
