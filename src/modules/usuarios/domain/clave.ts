/** Reglas de las contraseñas. Las usan el servidor y los formularios. */
export const LARGO_MINIMO = 8;
export const LARGO_MAXIMO = 128;

/** Por qué no sirve el cambio que escribió la persona; `null` si sirve. */
export function problemaDelCambio(actual: string, nueva: string, repetida: string): string | null {
  if (nueva.length < LARGO_MINIMO) {
    return `La contraseña necesita al menos ${LARGO_MINIMO} caracteres`;
  }
  if (nueva.length > LARGO_MAXIMO) return "La contraseña es demasiado larga";
  if (nueva !== repetida) return "Las contraseñas nuevas no coinciden";
  if (nueva === actual) return "La contraseña nueva debe ser distinta de la actual";
  return null;
}
