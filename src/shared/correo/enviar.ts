import "server-only";
import nodemailer from "nodemailer";
import { leerCorreo } from "./configuracion";

export const correoActivado = () => leerCorreo(process.env) !== null;

export type Correo = { para: string; asunto: string; texto: string };

/**
 * Envía sin hacer esperar a quien lo pide: así la respuesta no tarda distinto
 * según exista o no la cuenta. Un fallo queda en el registro del servidor.
 */
export function enviarCorreo({ para, asunto, texto }: Correo) {
  const correo = leerCorreo(process.env);
  if (!correo) return;

  nodemailer
    .createTransport(correo.servidor)
    .sendMail({ from: correo.remitente, to: para, subject: asunto, text: texto })
    .catch((error) => console.error("No se pudo enviar el correo:", error.message));
}
