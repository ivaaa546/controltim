/** Cuántas veces se puede intentar algo delicado antes de tener que esperar. */
export const reglas = {
  /** Por correo: no depende de la dirección desde la que se intente. */
  ingreso: { maximo: 10, minutos: 15 },
  /** Por usuario: comprobar la contraseña actual para cambiarla o cambiar el correo. */
  cambio: { maximo: 5, minutos: 15 },
  /** Por correo: enlaces enviados, para no llenar un buzón ajeno. */
  correo: { maximo: 3, minutos: 60 },
  /** En total: cuentas de negocio creadas desde la pantalla de registro. */
  registro: { maximo: 5, minutos: 60 },
} as const;

export type Accion = keyof typeof reglas;

export type Contador = {
  /** Suma un intento y devuelve cuántos van en la ventana de `minutos`. */
  sumar(clave: string, minutos: number): Promise<number>;
  olvidar(clave: string): Promise<void>;
};

export const claveDeIntentos = (accion: Accion, quien = "") =>
  `${accion}:${quien.trim().toLowerCase()}`;

/** Cuenta el intento y dice si todavía se permite. */
export async function permitirIntento(contador: Contador, accion: Accion, quien?: string) {
  const { maximo, minutos } = reglas[accion];
  return (await contador.sumar(claveDeIntentos(accion, quien), minutos)) <= maximo;
}
