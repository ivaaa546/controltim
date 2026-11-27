import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "../../../shared/db/client";
import { account, session, user, verification } from "./schema";

function crearAuth() {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("BETTER_AUTH_SECRET en .env.local debe tener al menos 32 caracteres");
  }

  return betterAuth({
    secret,
    baseURL: process.env.BETTER_AUTH_URL,
    database: drizzleAdapter(db(), {
      provider: "pg",
      schema: { user, session, account, verification },
    }),
    emailAndPassword: { enabled: true, autoSignIn: false, minPasswordLength: 8 },
    // Las cuentas solo se crean desde el servidor, junto con su membresía.
    disabledPaths: ["/sign-up/email"],
  });
}

let instancia: ReturnType<typeof crearAuth> | undefined;

/** Se crea al primer uso para que compilar no exija las variables de entorno. */
export const auth = () => (instancia ??= crearAuth());
