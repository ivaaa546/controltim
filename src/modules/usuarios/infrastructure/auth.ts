import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware, getSessionFromCtx } from "better-auth/api";
import { eq } from "drizzle-orm";
import { correoActivado, enviarCorreo } from "../../../shared/correo/enviar";
import { db } from "../../../shared/db/client";
import { LARGO_MAXIMO, LARGO_MINIMO } from "../domain/clave";
import { claveDeIntentos, permitirIntento } from "../domain/intentos";
import { claveCoincide, hashDeClave } from "./hash-de-clave.mjs";
import { contador } from "./intentos";
import { correoDeCambio, correoDeConfirmacion, correoDeRecuperacion } from "./mensajes";
import { account, session, user, verification } from "./schema";

/** A dónde lleva el enlace que confirma un cambio de correo. */
export const DESTINO_DEL_CAMBIO = "/cuenta?correo=confirmado";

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
  if (ctx.path === "/request-password-reset" || ctx.path === "/send-verification-email") {
    const correo = correoDe(ctx.body);
    if (correo && !(await permitirIntento(contador, "correo", correo))) throw demasiados();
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

  const conCorreo = correoActivado();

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
      password: { hash: hashDeClave, verify: claveCoincide },
      // Las cuentas creadas sin correo, o por el administrador, ya quedan confirmadas.
      requireEmailVerification: conCorreo,
      revokeSessionsOnPasswordReset: true,
      resetPasswordTokenExpiresIn: 60 * 60,
      sendResetPassword: conCorreo
        ? async ({ user: persona, url }) => {
            enviarCorreo({ para: persona.email, ...correoDeRecuperacion(url) });
          }
        : undefined,
      // Quien abrió el enlace es dueño del correo; y ya puede ingresar.
      onPasswordReset: async ({ user: persona }) => {
        await db().update(user).set({ emailVerified: true }).where(eq(user.id, persona.id));
        await contador.olvidar(claveDeIntentos("ingreso", persona.email));
      },
    },
    emailVerification: {
      sendOnSignUp: false,
      sendOnSignIn: true,
      expiresIn: 60 * 60 * 24,
      sendVerificationEmail: conCorreo
        ? async ({ user: persona, url }) => {
            // En un cambio de correo, `persona.email` ya es la dirección nueva.
            const enlace = new URL(url);
            const esCambio = enlace.searchParams.get("callbackURL") === DESTINO_DEL_CAMBIO;
            if (!esCambio) enlace.searchParams.set("callbackURL", "/ingresar?verificado=1");
            const mensaje = esCambio ? correoDeCambio : correoDeConfirmacion;
            enviarCorreo({ para: persona.email, ...mensaje(enlace.toString()) });
          }
        : undefined,
    },
    user: { changeEmail: { enabled: true } },
    hooks: { before: antes, after: despues },
    // Solo desde el servidor: las cuentas se crean junto con su membresía, y
    // cambiar el correo exige la contraseña, que Better Auth no pide por su cuenta.
    disabledPaths: ["/sign-up/email", "/change-email"],
  });
}

let instancia: ReturnType<typeof crearAuth> | undefined;

/** Se crea al primer uso para que compilar no exija las variables de entorno. */
export const auth = () => (instancia ??= crearAuth());
