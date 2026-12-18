import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";
export default defineConfig([
  ...nextVitals,
  ...nextTypescript,
  {
    files: ["**/*.{ts,tsx}"],
    rules: {
      "@typescript-eslint/consistent-type-imports": [
        "error",
        { fixStyle: "inline-type-imports" },
      ],
      "@typescript-eslint/no-unused-vars": "error",
      "no-debugger": "error",
      "no-duplicate-imports": ["error", { allowSeparateTypeImports: true }],
    },
  },
  {
    // The render loop writes to uniforms, geometry and refs on purpose, and
    // nothing here goes through the React Compiler this rule protects.
    files: ["components/worlds/**/*.tsx"],
    rules: { "react-hooks/immutability": "off" },
  },
  globalIgnores([
    ".next/**",
    "node_modules/**",
    "artifacts/**",
    "playwright-report/**",
    "test-results/**",
    "coverage/**",
    // Vendored Draco decoder from three.js.
    "public/draco/**",
  ]),
]);
