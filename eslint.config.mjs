import { FlatCompat } from "@eslint/eslintrc";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import nextPlugin from "@next/eslint-plugin-next";
const compat = new FlatCompat({ baseDirectory: dirname(fileURLToPath(import.meta.url)) });
const config = [{ ignores: [".next/**", "node_modules/**", "drizzle/**", "next-env.d.ts", "postcss.config.mjs", "next.config.ts", "drizzle.config.ts", "vitest.config.ts"] }, ...compat.extends("next/core-web-vitals", "next/typescript"), {
  plugins: { "@next/next": nextPlugin },
  rules: {
    "@typescript-eslint/no-explicit-any": "off",
    "react-hooks/exhaustive-deps": "off",
    "@next/next/no-img-element": "off",
    "import/no-anonymous-default-export": "off"
  }
}];
export default config;
