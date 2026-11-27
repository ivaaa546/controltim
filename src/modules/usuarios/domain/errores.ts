/** Error cuyo mensaje se puede mostrar al usuario. */
export class ReglaDeUsuario extends Error {
  override name = "ReglaDeUsuario";
}

export type Rol = "admin" | "vendedor";
