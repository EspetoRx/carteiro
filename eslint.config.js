import js from "@eslint/js";
import pluginVue from "eslint-plugin-vue";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist/**", "src-tauri/**", "node_modules/**"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...pluginVue.configs["flat/essential"],
  {
    files: ["src/**/*.{ts,vue}"],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { parser: tseslint.parser },
    },
    rules: {
      // TypeScript (vue-tsc) already reports undefined identifiers, including Vite globals.
      "no-undef": "off",
      // Existing patterns kept as warnings so new code is flagged without blocking CI on legacy debt.
      "vue/no-mutating-props": "warn",
      "vue/no-dupe-keys": "warn",
      "vue/return-in-computed-property": "warn",
      "@typescript-eslint/no-unused-vars": "warn",
      "@typescript-eslint/no-explicit-any": "warn",
      "@typescript-eslint/no-unsafe-function-type": "warn",
      "preserve-caught-error": "warn",
      "no-empty": "warn",
      "no-control-regex": "warn",
      "no-useless-assignment": "warn",
    },
  },
);
