// El servidor puede estar en otra zona horaria; ajusta ZONA_HORARIA en .env.local.
export const verFecha = (fecha: Date) =>
  new Intl.DateTimeFormat("es", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: process.env.ZONA_HORARIA || undefined,
  }).format(fecha);

export const verDia = (fecha: Date) =>
  new Intl.DateTimeFormat("es", {
    dateStyle: "short",
    timeZone: process.env.ZONA_HORARIA || undefined,
  }).format(fecha);
