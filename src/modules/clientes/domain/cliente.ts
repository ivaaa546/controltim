/** Error cuyo mensaje se puede mostrar al usuario. */
export class ReglaDeCliente extends Error {
  override name = "ReglaDeCliente";
}

export type DatosDeCliente = {
  nombre: string;
  identificacionFiscal: string | null;
  telefono: string | null;
};
