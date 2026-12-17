import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [vue()],

  server: {
    host: "0.0.0.0",
    port: 3000,

    proxy: {
      "^/api/(tags|chat|generate|show|ps|version)(\\?|$)": {
        target: "http://127.0.0.1:11434",
        changeOrigin: true,
        headers: {
          origin: "http://localhost:3000"
        }
      }
    }
  }
});
