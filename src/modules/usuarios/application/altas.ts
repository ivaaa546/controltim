import { z } from "zod";

const cuenta = z.object({
  nombre: z.string().trim().min(2, "Escribe el nombre").max(80, "El nombre es demasiado largo"),
  correo: z.string().trim().toLowerCase().pipe(z.email("Correo no válido")),
  clave: z
    .string()
    .min(8, "La contraseña necesita al menos 8 caracteres")
    .max(128, "La contraseña es demasiado larga"),
});

export const nuevoNegocio = cuenta.extend({
  negocio: z
    .string()
    .trim()
    .min(2, "Escribe el nombre del negocio")
    .max(80, "El nombre del negocio es demasiado largo"),
});

export const nuevoVendedor = cuenta;

export type DatosDeCuenta = z.output<typeof cuenta>;

export type Cuentas = {
  /** Crea el acceso y devuelve su id. Falla si el correo ya está registrado. */
  crear(datos: DatosDeCuenta): Promise<string>;
  eliminar(usuarioId: string): Promise<void>;
};

export type Membresias = {
  crearNegocioConAdmin(nombreNegocio: string, usuarioId: string): Promise<void>;
  agregarVendedor(negocioId: string, usuarioId: string): Promise<void>;
};

type Dependencias = { cuentas: Cuentas; membresias: Membresias };

/** Si falla la membresía, se elimina la cuenta para no dejar usuarios sin negocio. */
async function crearCuentaCon(
  datos: DatosDeCuenta,
  cuentas: Cuentas,
  vincular: (usuarioId: string) => Promise<void>,
) {
  const usuarioId = await cuentas.crear(datos);
  try {
    await vincular(usuarioId);
  } catch (error) {
    await cuentas.eliminar(usuarioId);
    throw error;
  }
}

export async function registrarNegocio(entrada: unknown, { cuentas, membresias }: Dependencias) {
  const { negocio, ...datos } = nuevoNegocio.parse(entrada);
  await crearCuentaCon(datos, cuentas, (id) => membresias.crearNegocioConAdmin(negocio, id));
}

/** `negocioId` es el del administrador autenticado. El rol es siempre vendedor. */
export async function crearVendedor(
  negocioId: string,
  entrada: unknown,
  { cuentas, membresias }: Dependencias,
) {
  const datos = nuevoVendedor.parse(entrada);
  await crearCuentaCon(datos, cuentas, (id) => membresias.agregarVendedor(negocioId, id));
}
