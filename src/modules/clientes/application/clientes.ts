import { z } from "zod";
import { ReglaDeCliente, type DatosDeCliente } from "../domain/cliente";

/** Quita espacios sobrantes, para que las búsquedas encuentren lo escrito. */
const texto = z.string().transform((valor) => valor.trim().replace(/\s+/g, " "));

const opcional = (maximo: number, mensaje: string) =>
  texto.pipe(z.string().max(maximo, mensaje)).transform((valor) => valor || null);

export const datosDeCliente = z.object({
  nombre: texto.pipe(
    z.string().min(2, "Escribe el nombre").max(120, "El nombre es demasiado largo"),
  ),
  identificacionFiscal: opcional(30, "La identificación es demasiado larga"),
  telefono: opcional(30, "El teléfono es demasiado largo"),
});

/** Implementado para un negocio concreto: no ve clientes de otros. */
export type RepositorioDeClientes = {
  crear(datos: DatosDeCliente): Promise<void>;
  /** `false` si el cliente no existe en el negocio. */
  actualizar(clienteId: string, datos: DatosDeCliente): Promise<boolean>;
};

export async function crearCliente(entrada: unknown, repo: RepositorioDeClientes) {
  await repo.crear(datosDeCliente.parse(entrada));
}

export async function actualizarCliente(
  clienteId: string,
  entrada: unknown,
  repo: RepositorioDeClientes,
) {
  const id = z.uuid("No se encontró el cliente").parse(clienteId);
  const actualizado = await repo.actualizar(id, datosDeCliente.parse(entrada));
  if (!actualizado) throw new ReglaDeCliente("No se encontró el cliente");
}
