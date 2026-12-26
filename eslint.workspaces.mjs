import js from "@eslint/js";
import tseslint from "typescript-eslint";
import globals from "globals";

export function workspaceLint(browser = false) {
  return tseslint.config(
    { ignores: ["dist/**", "node_modules/**", "coverage/**"] },
    js.configs.recommended,
    ...tseslint.configs.recommended,
    {
      languageOptions: {
        globals: { ...globals.node, ...(browser ? globals.browser : {}) },
      },
    },
    {
      files: ["**/*.d.ts"],
      rules: { "@typescript-eslint/no-namespace": "off" },
    },
  );
}
