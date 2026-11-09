import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import { createRequire } from "node:module";
import { getIconData } from "@iconify/utils";
import { iconCollections, iconMappings } from "./scripts/icon-pack-mapping.mjs";
import { extraIconCollections, extraIconMappings } from "./scripts/extra-icon-mappings.mjs";
import { retroIconCollections, retroIconMappings } from "./scripts/retro-icon-mappings.mjs";
import { tangoIconMappings } from "./scripts/tango-icon-mappings.mjs";
import { oxygenIconMappings } from "./scripts/oxygen-icon-mappings.mjs";
import { gnomeIconMappings } from "./scripts/gnome-icon-mappings.mjs";
import { win95IconMappings } from "./scripts/win95-icon-mappings.mjs";
import { readFileSync } from "node:fs";
import { syncVersion } from "./scripts/sync-version.mjs";

const require = createRequire(import.meta.url);
const virtualIconsId = "\0carteiro-icons";
const virtualIconDataId = "\0carteiro-icon-data";

function iconPackPlugin() {
  return {
    name: "carteiro-icon-packs",
    enforce: "pre",
    resolveId(source, importer) {
      if (source === "@phosphor-icons/vue" && importer?.includes("/src/")) {
        return virtualIconsId;
      }
      if (source === "virtual:carteiro-icon-data") return virtualIconDataId;
    },
    load(id) {
      if (id === virtualIconsId) {
        const names = Object.keys(iconMappings);
        return [
          `import { ${names.map((name) => `${name} as original_${name}`).join(", ")} } from "@phosphor-icons/vue";`,
          'import { createPackIcon } from "/src/utils/settings/iconAdapter.ts";',
          ...names.map((name) =>
            `export const ${name} = createPackIcon("${name}", original_${name});`,
          ),
        ].join("\n");
      }
      if (id === virtualIconDataId) {
        const collections = Object.entries({ ...iconCollections, ...extraIconCollections, ...retroIconCollections }).map(([id, name]) => ({
          id,
          name,
          data: require(`@iconify-json/${name}/icons.json`),
        }));
        const data = Object.fromEntries(
          Object.entries(iconMappings).map(([name, variants]) => {
            const allVariants = [...variants, ...(extraIconMappings[name] ?? []), ...(retroIconMappings[name] ?? [])];
            if (allVariants.length !== collections.length) {
              throw new Error(`Incomplete icon mapping for ${name}`);
            }
            const mapped = Object.fromEntries(allVariants.map((variant, index) => {
                const collection = collections[index];
                if (!collection) throw new Error(`Unexpected icon mapping for ${name}`);
                const icon = getIconData(collection.data, variant);
                if (!icon) {
                  throw new Error(`Missing icon ${collection.name}:${variant} for ${name}`);
                }
                return [collection.id, icon];
              }));
            for (const [pack, mappings] of Object.entries({ tango: tangoIconMappings, oxygen: oxygenIconMappings, gnome: gnomeIconMappings })) {
              const path = mappings[name];
              if (!path) continue;
              const png = readFileSync(new URL(`./src/assets/icons/${pack}/${path}.png`, import.meta.url)).toString("base64");
              mapped[pack] = {
                width: 32,
                height: 32,
                body: `<image width="32" height="32" href="data:image/png;base64,${png}"/>`,
              };
            }
            const win95Path = win95IconMappings[name];
            if (win95Path) {
              const svg = readFileSync(new URL(`./src/assets/icons/win95/${win95Path}.svg`, import.meta.url)).toString("base64");
              mapped["win95-inspired"] = {
                width: 16,
                height: 16,
                body: `<image width="16" height="16" href="data:image/svg+xml;base64,${svg}"/>`,
              };
            } else {
              mapped["win95-inspired"] = mapped.pixelarticons;
            }
            return [name, mapped];
          }),
        );
        return `export default ${JSON.stringify(data)};`;
      }
    },
  };
}

const host = process.env.TAURI_DEV_HOST;
const port = Number(
  process.env.TAURI_DEV_PORT || (process.platform === "linux" ? 1430 : 1420),
);

// https://vite.dev/config/
export default defineConfig(async () => ({
  base: "./",
  plugins: [
    iconPackPlugin(),
    vue(),
    {
      name: "preserve-ajv-validation",
      apply: "build",
      transform(code, id) {
        // Ajv's CommonJS vocabulary registration must survive production tree-shaking.
        if (id.replaceAll("\\", "/").includes("/node_modules/ajv/")) {
          return { code, map: null, moduleSideEffects: "no-treeshake" };
        }
      },
    },
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("/node_modules/")) return;
          if (
            /\/node_modules\/\.pnpm\/(?:vue@|@vue\+(?:runtime|reactivity|shared))/u.test(id)
          ) {
            return "vendor-vue";
          }
          if (/\/node_modules\/\.pnpm\/@tauri-apps\+/u.test(id)) {
            return "vendor-tauri";
          }
          if (/\/node_modules\/\.pnpm\/yaml@/u.test(id)) {
            return "vendor-yaml";
          }
        },
      },
    },
  },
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
