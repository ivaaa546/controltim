/** Reglas de las contraseñas. Las usan el servidor y los formularios. */
export const LARGO_MINIMO = 8;
export const LARGO_MAXIMO = 128;

/** Por qué no sirve una contraseña nueva escrita dos veces; `null` si sirve. */
export function problemaDeClaveNueva(nueva: string, repetida: string): string | null {
  if (nueva.length < LARGO_MINIMO) {
    return `La contraseña necesita al menos ${LARGO_MINIMO} caracteres`;
  }
  if (nueva.length > LARGO_MAXIMO) return "La contraseña es demasiado larga";
  if (nueva !== repetida) return "Las contraseñas nuevas no coinciden";
  return null;
}

/** Igual, y además distinta de la que se está cambiando. */
export const problemaDelCambio = (actual: string, nueva: string, repetida: string) =>
  problemaDeClaveNueva(nueva, repetida) ??
  (nueva === actual ? "La contraseña nueva debe ser distinta de la actual" : null);
