// El servidor puede estar en otra zona horaria; ajusta ZONA_HORARIA en .env.local.
export const zonaHoraria = () =>
  process.env.ZONA_HORARIA || new Intl.DateTimeFormat().resolvedOptions().timeZone;

/** El día de hoy en el negocio, como "AAAA-MM-DD". */
export const diaDeHoy = (ahora = new Date()) =>
  // El formato de Canadá es año-mes-día.
  new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: zonaHoraria(),
  }).format(ahora);

/** Escribe un día "AAAA-MM-DD" como los demás, sin moverlo de zona horaria. */
export const verDiaDeCalendario = (dia: string) =>
  new Intl.DateTimeFormat("es", { dateStyle: "short", timeZone: "UTC" }).format(
    new Date(`${dia}T00:00:00Z`),
  );

/** "viernes, 27 de noviembre" a partir de un día "AAAA-MM-DD". */
export const verDiaLargo = (dia: string) =>
  new Intl.DateTimeFormat("es", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(`${dia}T00:00:00Z`));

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
