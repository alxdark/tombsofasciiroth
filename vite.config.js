import { defineConfig } from "vite";
import { resolve } from "path";

export default defineConfig({
  publicDir: "public",
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, "game/index.html"),
        editor: resolve(__dirname, "editor/index.html"),
      },
    },
  },
  test: {
    globals: true,
    coverage: {
      provider: "v8",
      include: ["game/src/**/*.js"],
      reporter: ["text", "html"],
      reportsDirectory: "./coverage",
    },
  },
});
