import { loadEnvConfig } from "@next/env";
import { defineConfig } from "drizzle-kit";

loadEnvConfig(process.cwd());

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/modules/*/infrastructure/schema.ts",
  out: "./drizzle",
  // Las migraciones usan el usuario dueño de las tablas, no el de la aplicación.
  dbCredentials: { url: process.env.DATABASE_URL_MIGRATIONS ?? "" },
});
