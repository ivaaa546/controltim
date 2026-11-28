/** Clases que se repiten en toda la aplicación. */

export const tarjeta = "rounded-2xl border border-linea bg-superficie";

/** Tarjeta que contiene filas separadas por líneas. */
export const lista = `${tarjeta} divide-y divide-linea overflow-hidden`;

export const fila = "flex items-center justify-between gap-3 px-4 py-3 hover:bg-resalte";

/** Sin alto ni ancho: cada uso decide su tamaño. text-base evita el zoom del celular. */
export const entrada =
  "min-w-0 rounded-xl border border-borde bg-superficie px-3 text-base font-normal text-tinta disabled:opacity-50 aria-invalid:border-error";

export const campo = `h-12 w-full ${entrada}`;

export const botonPrimario =
  "inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-marca px-5 font-semibold text-sobre-marca disabled:opacity-50";

export const botonSecundario =
  "inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-borde bg-superficie px-4 font-semibold text-tinta disabled:opacity-50";

export const botonPunteado =
  "min-h-11 rounded-xl border border-dashed border-borde px-3 text-sm font-medium disabled:opacity-50";

export const enlace = "font-semibold text-enlace underline-offset-4 hover:underline";

export const subtitulo = "text-base font-semibold";
