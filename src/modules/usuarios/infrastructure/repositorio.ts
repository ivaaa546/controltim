import "server-only";
import { randomUUID } from "node:crypto";
import { APIError } from "better-auth/api";
import { and, asc, eq } from "drizzle-orm";
import { db } from "../../../shared/db/client";
import { conNegocio } from "../../../shared/db/negocio";
import { negocios } from "../../negocios/infrastructure/schema";
import type { Cuentas, Membresias } from "../application/altas";
import type { Claves } from "../application/claves";
import type { CorreoPropio } from "../application/correo";
import { ReglaDeUsuario } from "../domain/errores";
import { claveDeIntentos } from "../domain/intentos";
import { auth, DESTINO_DEL_CAMBIO } from "./auth";
import { account, intentos, miembros, session, user } from "./schema";

const buscarPorCorreo = async (correo: string) => {
  const [fila] = await db().select({ id: user.id }).from(user).where(eq(user.email, correo));
  return fila;
};

export const cuentas: Cuentas = {
  async crear({ nombre, correo, clave }) {
    if (await buscarPorCorreo(correo)) {
      throw new ReglaDeUsuario("Ese correo ya está registrado");
    }
    const { user: creado } = await auth().api.signUpEmail({
      body: { name: nombre, email: correo, password: clave },
    });
    // Ante un correo repetido, Better Auth responde con un usuario ficticio: se confirma el id.
    if ((await buscarPorCorreo(correo))?.id !== creado.id) {
      throw new ReglaDeUsuario("Ese correo ya está registrado");
    }
    return creado.id;
  },

  async eliminar(usuarioId) {
    await db().delete(user).where(eq(user.id, usuarioId));
  },

  async confirmar(usuarioId) {
    await db().update(user).set({ emailVerified: true }).where(eq(user.id, usuarioId));
  },

  async pedirConfirmacion(correo) {
    // Si falla, la cuenta ya existe: al intentar ingresar se envía otro enlace.
    await auth()
      .api.sendVerificationEmail({ body: { email: correo } })
      .catch((error) => console.error("No se pidió la confirmación:", error.message));
  },
};

/** Actúa sobre la cuenta de la sesión que viene en `cabeceras`. */
export const correoPropio = (usuarioId: string, cabeceras: Headers): CorreoPropio => ({
  async claveEsCorrecta(password) {
    try {
      await auth().api.verifyPassword({ body: { password }, headers: cabeceras });
      return true;
    } catch (error) {
      if (error instanceof APIError && error.body?.code === "INVALID_PASSWORD") return false;
      throw error;
    }
  },

  async estaRegistrado(correo) {
    return Boolean(await buscarPorCorreo(correo));
  },

  async cambiar(correo) {
    await db()
      .update(user)
      .set({ email: correo, emailVerified: true, updatedAt: new Date() })
      .where(eq(user.id, usuarioId));
  },

  async pedirConfirmacion(correo) {
    await auth().api.changeEmail({
      body: { newEmail: correo, callbackURL: DESTINO_DEL_CAMBIO },
      headers: cabeceras,
    });
  },
});

export const membresias: Membresias = {
  async crearNegocioConAdmin(nombre, usuarioId) {
    const negocioId = randomUUID();
    await conNegocio(negocioId, async (tx) => {
      await tx.insert(negocios).values({ id: negocioId, nombre });
      await tx.insert(miembros).values({ negocioId, usuarioId, rol: "admin" });
    });
  },

  async agregarVendedor(negocioId, usuarioId) {
    await conNegocio(negocioId, (tx) =>
      tx.insert(miembros).values({ negocioId, usuarioId, rol: "vendedor" }),
    );
  },
};

export const claves: Claves = {
  async restablecerDeVendedor(negocioId, miembroId, clave) {
    // El mismo cifrado que usa Better Auth al ingresar.
    const cifrada = await (await auth().$context).password.hash(clave);

    await conNegocio(negocioId, async (tx) => {
      const [vendedor] = await tx
        .select({ usuarioId: miembros.usuarioId, correo: user.email })
        .from(miembros)
        .innerJoin(user, eq(user.id, miembros.usuarioId))
        .where(
          and(
            eq(miembros.negocioId, negocioId),
            eq(miembros.id, miembroId),
            eq(miembros.rol, "vendedor"),
          ),
        );
      if (!vendedor) throw new ReglaDeUsuario("No se encontró al vendedor");

      const cambiadas = await tx
        .update(account)
        .set({ password: cifrada, updatedAt: new Date() })
        .where(and(eq(account.userId, vendedor.usuarioId), eq(account.providerId, "credential")))
        .returning({ id: account.id });
      if (cambiadas.length === 0) throw new ReglaDeUsuario("El vendedor no tiene contraseña");

      await tx.delete(session).where(eq(session.userId, vendedor.usuarioId));
      // Si estaba bloqueado por intentar demasiado, puede entrar con la nueva.
      await tx
        .delete(intentos)
        .where(eq(intentos.clave, claveDeIntentos("ingreso", vendedor.correo)));
    });
  },
};

export function listarMiembros(negocioId: string) {
  return conNegocio(negocioId, (tx) =>
    tx
      .select({
        id: miembros.id,
        nombre: user.name,
        correo: user.email,
        rol: miembros.rol,
        activo: miembros.activo,
      })
      .from(miembros)
      .innerJoin(user, eq(user.id, miembros.usuarioId))
      // RLS también limita las filas; el filtro lo hace explícito.
      .where(eq(miembros.negocioId, negocioId))
      .orderBy(asc(miembros.creadoEn)),
  );
}

/** Activa o desactiva a un vendedor del negocio. Al desactivarlo se cierran sus sesiones. */
export function cambiarEstadoDeVendedor(negocioId: string, miembroId: string, activo: boolean) {
  return conNegocio(negocioId, async (tx) => {
    const [cambiado] = await tx
      .update(miembros)
      .set({ activo })
      .where(
        and(
          eq(miembros.negocioId, negocioId),
          eq(miembros.id, miembroId),
          eq(miembros.rol, "vendedor"),
        ),
      )
      .returning({ usuarioId: miembros.usuarioId });

    if (!cambiado) throw new ReglaDeUsuario("No se encontró al vendedor");
    if (!activo) await tx.delete(session).where(eq(session.userId, cambiado.usuarioId));
  });
}
