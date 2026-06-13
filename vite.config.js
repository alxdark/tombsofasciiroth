import { defineConfig } from "vite";
import { resolve } from "path";

export default defineConfig({
  publicDir: "public",
  build: {
    target: "esnext",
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
      include: ["game/src/**/*.{js,ts}"],
      reporter: ["text", "html"],
      reportsDirectory: "./coverage",
    },
  },
  server: {
    port: 8002,
    host: '127.0.0.1'
  }
});
