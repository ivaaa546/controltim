/**
 * Textos de los correos. No incluyen el nombre de la persona: quien registre un
 * correo ajeno podría escribir ahí lo que quisiera enviarle.
 */
const mensaje = (asunto: string, accion: string, url: string, vence: string) => ({
  asunto,
  texto: [
    accion,
    "",
    url,
    "",
    `El enlace vence en ${vence}.`,
    "Si no fuiste tú, ignora este correo.",
  ].join("\n"),
});

export const correoDeConfirmacion = (url: string) =>
  mensaje(
    "Confirma tu correo en ControlTim",
    "Abre este enlace para activar tu cuenta:",
    url,
    "24 horas",
  );

export const correoDeCambio = (url: string) =>
  mensaje(
    "Confirma tu correo nuevo en ControlTim",
    "Abre este enlace para ingresar desde ahora con esta dirección:",
    url,
    "24 horas",
  );

export const correoDeRecuperacion = (url: string) =>
  mensaje(
    "Cambia tu contraseña de ControlTim",
    "Abre este enlace para elegir una contraseña nueva:",
    url,
    "1 hora",
  );
