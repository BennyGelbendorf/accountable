import eslint from "@eslint/js";
import a11y from "eslint-plugin-jsx-a11y-x";
import reactHooks from "eslint-plugin-react-hooks";
import { defineConfig } from "eslint/config";
import globals from "globals";
import tseslint from "typescript-eslint";

export default defineConfig(
  {
    // Everything of ours that is TypeScript or JavaScript. The rest belongs to the course.
    files: ["frontend/**/*.{ts,tsx}", "e2e/**/*.ts", "scripts/**/*.mjs", "*.js"],
    extends: [eslint.configs.recommended, tseslint.configs.recommended],
    rules: { complexity: ["error", 15] },
  },
  {
    files: ["frontend/**/*.{ts,tsx}"],
    extends: [reactHooks.configs.flat.recommended, a11y.configs.recommended],
  },
  {
    files: ["scripts/**/*.mjs", "*.js"],
    languageOptions: { globals: globals.node },
  },
);
