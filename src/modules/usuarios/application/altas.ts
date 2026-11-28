import { z } from "zod";
import { LARGO_MAXIMO, LARGO_MINIMO } from "../domain/clave";
import { ReglaDeUsuario } from "../domain/errores";

export const clave = z
  .string()
  .min(LARGO_MINIMO, `La contraseña necesita al menos ${LARGO_MINIMO} caracteres`)
  .max(LARGO_MAXIMO, "La contraseña es demasiado larga");

export const correo = z.string().trim().toLowerCase().pipe(z.email("Correo no válido"));

const cuenta = z.object({
  nombre: z.string().trim().min(2, "Escribe el nombre").max(80, "El nombre es demasiado largo"),
  correo,
  clave,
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
  /** Da por comprobado el correo: la cuenta puede ingresar sin enlace. */
  confirmar(usuarioId: string): Promise<void>;
  /** Envía el enlace para comprobar el correo. */
  pedirConfirmacion(correo: string): Promise<void>;
};

export type Membresias = {
  crearNegocioConAdmin(nombreNegocio: string, usuarioId: string): Promise<void>;
  agregarVendedor(negocioId: string, usuarioId: string): Promise<void>;
};

/** Quién puede registrar un negocio nuevo desde la pantalla pública. */
export type Registro = {
  abierto(): boolean;
  /** Cuenta una creación; `false` si ya van demasiadas. */
  permitir(): Promise<boolean>;
  /** `true` si quien se registra debe abrir un enlace antes de ingresar. */
  pideConfirmacion(): boolean;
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
  return usuarioId;
}

export async function registrarNegocio(
  entrada: unknown,
  { cuentas, membresias, registro }: Dependencias & { registro: Registro },
) {
  if (!registro.abierto()) throw new ReglaDeUsuario("El registro de negocios está cerrado");
  const { negocio, ...datos } = nuevoNegocio.parse(entrada);
  // Se cuenta con los datos ya válidos: un error al escribir no gasta intentos.
  if (!(await registro.permitir())) {
    throw new ReglaDeUsuario("Se crearon demasiadas cuentas. Inténtalo más tarde.");
  }
  const usuarioId = await crearCuentaCon(datos, cuentas, (id) =>
    membresias.crearNegocioConAdmin(negocio, id),
  );

  const confirmar = registro.pideConfirmacion();
  if (confirmar) await cuentas.pedirConfirmacion(datos.correo);
  else await cuentas.confirmar(usuarioId);
  return { confirmar };
}

/** `negocioId` es el del administrador autenticado. El rol es siempre vendedor. */
export async function crearVendedor(
  negocioId: string,
  entrada: unknown,
  { cuentas, membresias }: Dependencias,
) {
  const datos = nuevoVendedor.parse(entrada);
  const usuarioId = await crearCuentaCon(datos, cuentas, (id) =>
    membresias.agregarVendedor(negocioId, id),
  );
  // Responde por él el administrador, que además le entrega la contraseña.
  await cuentas.confirmar(usuarioId);
}
