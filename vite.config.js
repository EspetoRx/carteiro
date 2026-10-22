import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import { syncVersion } from "./scripts-testes-carteiro/sync-version.mjs";

const host = process.env.TAURI_DEV_HOST;
const port = Number(
  process.env.TAURI_DEV_PORT || (process.platform === "linux" ? 1430 : 1420),
);

// https://vite.dev/config/
export default defineConfig(async () => ({
  plugins: [vue()],
  define: {
    __APP_VERSION__: JSON.stringify(syncVersion()),
  },
  assetsInclude: ["**/*.creq", "**/*.cenv", "**/*.cflow"],

  // Vite options tailored for Tauri development and only applied in `tauri dev` or `tauri build`
  //
  // 1. prevent Vite from obscuring rust errors
  clearScreen: false,
  // 2. tauri expects a fixed port, fail if that port is not available
  server: {
    port,
    strictPort: true,
    host: host || false,
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: port + 1,
        }
      : undefined,
    watch: {
      // 3. tell Vite to ignore watching `src-tauri`
      ignored: ["**/src-tauri/**"],
    },
  },
}));
