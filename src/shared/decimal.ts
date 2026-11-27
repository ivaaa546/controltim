// Dinero y cantidades se calculan como enteros para evitar errores de punto flotante.
// Dinero: centavos (2 decimales). Cantidades: milésimas (3 decimales).

export function aEntero(texto: string, decimales: number): number {
  const coincidencia = /^(-?)(\d+)(?:\.(\d+))?$/.exec(texto.trim());
  if (!coincidencia) throw new Error(`Número no válido: "${texto}"`);

  const [, signo, entera, fraccion = ""] = coincidencia;
  if (fraccion.length > decimales) {
    throw new Error(`"${texto}" admite como máximo ${decimales} decimales`);
  }

  const valor = Number(entera + fraccion.padEnd(decimales, "0"));
  if (!Number.isSafeInteger(valor)) throw new Error(`Número demasiado grande: "${texto}"`);
  return signo && valor !== 0 ? -valor : valor;
}

export function aTexto(valor: number, decimales: number): string {
  const digitos = String(Math.abs(valor)).padStart(decimales + 1, "0");
  const corte = digitos.length - decimales;
  return `${valor < 0 ? "-" : ""}${digitos.slice(0, corte)}.${digitos.slice(corte)}`;
}

export const aCentavos = (texto: string) => aEntero(texto, 2);
export const deCentavos = (valor: number) => aTexto(valor, 2);
export const aMilesimas = (texto: string) => aEntero(texto, 3);
export const deMilesimas = (valor: number) => aTexto(valor, 3);
