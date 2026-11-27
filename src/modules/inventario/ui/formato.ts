/** "2.500" → "2.5", "3.000" → "3" */
export const verCantidad = (texto: string) =>
  texto.includes(".") ? texto.replace(/\.?0+$/, "") : texto;
