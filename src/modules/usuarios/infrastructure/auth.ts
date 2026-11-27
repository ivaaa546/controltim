import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware, getSessionFromCtx } from "better-auth/api";
import { db } from "../../../shared/db/client";
import { LARGO_MAXIMO, LARGO_MINIMO } from "../domain/clave";
import { claveDeIntentos, permitirIntento } from "../domain/intentos";
import { contador } from "./intentos";
import { account, session, user, verification } from "./schema";

const demasiados = () =>
  new APIError("TOO_MANY_REQUESTS", { message: "Demasiados intentos" });

/** El correo con que se intenta ingresar, aunque aún no se haya validado. */
const correoDe = (cuerpo: unknown) => {
  const correo = (cuerpo as { email?: unknown } | undefined)?.email;
  return typeof correo === "string" ? correo : null;
};

/**
 * Límite por cuenta, además del límite por dirección IP de Better Auth: sin un
 * proxy delante, la dirección que llega se puede falsificar.
 */
const antes = createAuthMiddleware(async (ctx) => {
  if (ctx.path === "/sign-in/email") {
    const correo = correoDe(ctx.body);
    if (correo && !(await permitirIntento(contador, "ingreso", correo))) throw demasiados();
  }
  if (ctx.path === "/change-password") {
    const sesion = await getSessionFromCtx(ctx);
    if (sesion && !(await permitirIntento(contador, "cambio", sesion.user.id))) {
      throw demasiados();
    }
  }
});

/** Al ingresar bien se borra la cuenta de intentos. */
const despues = createAuthMiddleware(async (ctx) => {
  const entro = ctx.path === "/sign-in/email" ? ctx.context.newSession : null;
  if (entro) await contador.olvidar(claveDeIntentos("ingreso", entro.user.email));
});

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
    emailAndPassword: {
      enabled: true,
      autoSignIn: false,
      minPasswordLength: LARGO_MINIMO,
      maxPasswordLength: LARGO_MAXIMO,
    },
    hooks: { before: antes, after: despues },
    // Las cuentas solo se crean desde el servidor, junto con su membresía.
    disabledPaths: ["/sign-up/email"],
  });
}

let instancia: ReturnType<typeof crearAuth> | undefined;

/** Se crea al primer uso para que compilar no exija las variables de entorno. */
export const auth = () => (instancia ??= crearAuth());
