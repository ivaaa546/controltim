import "server-only";
import { and, asc, eq, ilike, or } from "drizzle-orm";
import { conNegocio } from "../../../shared/db/negocio";
import type { RepositorioDeClientes } from "../application/clientes";
import { clientes } from "./schema";

export const LIMITE_DE_CLIENTES = 100;

const campos = {
  id: clientes.id,
  nombre: clientes.nombre,
  identificacionFiscal: clientes.identificacionFiscal,
  telefono: clientes.telefono,
};

export function listarClientes(negocioId: string, busqueda = "") {
  const texto = busqueda.trim().replace(/\s+/g, " ");
  // % y _ se escapan para buscarlos como texto.
  const patron = `%${texto.replace(/[\\%_]/g, "\\$&")}%`;

  return conNegocio(negocioId, (tx) =>
    tx
      .select(campos)
      .from(clientes)
      .where(
        and(
          eq(clientes.negocioId, negocioId),
          texto
            ? or(
                ilike(clientes.nombre, patron),
                ilike(clientes.identificacionFiscal, patron),
                ilike(clientes.telefono, patron),
              )
            : undefined,
        ),
      )
      .orderBy(asc(clientes.nombre), asc(clientes.id))
      .limit(LIMITE_DE_CLIENTES + 1),
  );
}

export function obtenerCliente(negocioId: string, clienteId: string) {
  return conNegocio(negocioId, async (tx) => {
    const [cliente] = await tx
      .select(campos)
      .from(clientes)
      .where(and(eq(clientes.negocioId, negocioId), eq(clientes.id, clienteId)));
    return cliente ?? null;
  });
}

/** `negocioId` sale de la sesión. */
export function repositorioDeClientes(negocioId: string): RepositorioDeClientes {
  return {
    async crear(datos) {
      await conNegocio(negocioId, (tx) => tx.insert(clientes).values({ ...datos, negocioId }));
    },

    async actualizar(clienteId, datos) {
      const cambiados = await conNegocio(negocioId, (tx) =>
        tx
          .update(clientes)
          .set(datos)
          .where(and(eq(clientes.negocioId, negocioId), eq(clientes.id, clienteId)))
          .returning({ id: clientes.id }),
      );
      return cambiados.length > 0;
    },
  };
}
