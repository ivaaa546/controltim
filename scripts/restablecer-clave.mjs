// Pone una contraseña nueva a una cuenta. Para quien administra el equipo:
//   npm run clave -- correo@ejemplo.com
import { Writable } from "node:stream";
import { text } from "node:stream/consumers";
import { createInterface } from "node:readline/promises";
import nextEnv from "@next/env";
import pg from "pg";
import { hashDeClave } from "../src/modules/usuarios/infrastructure/hash-de-clave.mjs";

// Las mismas reglas que `modules/usuarios/domain/clave.ts`.
const LARGO_MINIMO = 8;
const LARGO_MAXIMO = 128;

class Aviso extends Error {}

/** Pide la contraseña dos veces sin mostrarla. También admite dos líneas por tubería. */
async function pedirClave() {
  if (!process.stdin.isTTY) return (await text(process.stdin)).split(/\r?\n/).slice(0, 2);

  const sinEco = new Writable({ write: (_, __, listo) => listo() });
  const lector = createInterface({ input: process.stdin, output: sinEco, terminal: true });
  const cancelar = new AbortController();
  lector.on("SIGINT", () => cancelar.abort());
  try {
    const respuestas = [];
    for (const pregunta of ["Contraseña nueva: ", "Repítela: "]) {
      process.stdout.write(pregunta);
      respuestas.push(await lector.question("", { signal: cancelar.signal }));
      process.stdout.write("\n");
    }
    return respuestas;
  } finally {
    lector.close();
  }
}

async function principal() {
  const correo = process.argv[2]?.trim().toLowerCase();
  if (!correo) throw new Aviso("Uso: npm run clave -- correo@ejemplo.com");

  // Una variable ya definida manda; si no, se lee de .env.local como la aplicación.
  if (!process.env.DATABASE_URL) {
    nextEnv.loadEnvConfig(process.cwd(), false, { info() {}, error: console.error });
  }
  if (!process.env.DATABASE_URL) throw new Aviso("Falta DATABASE_URL en .env.local");

  const cliente = new pg.Client({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 5000,
  });
  await cliente.connect();
  try {
    const { rows } = await cliente.query('select id, name from "user" where email = $1', [correo]);
    if (rows.length === 0) throw new Aviso("No hay ninguna cuenta con ese correo");
    const [{ id, name }] = rows;

    console.log(`Cuenta: ${name} (${correo})`);
    const [clave = "", repetida = ""] = await pedirClave();
    if (clave.length < LARGO_MINIMO || clave.length > LARGO_MAXIMO) {
      throw new Aviso(`La contraseña necesita entre ${LARGO_MINIMO} y ${LARGO_MAXIMO} caracteres`);
    }
    if (clave !== repetida) throw new Aviso("Las contraseñas no coinciden");
    const cifrada = await hashDeClave(clave);

    await cliente.query("begin");
    const cambiadas = await cliente.query(
      "update account set password = $1, updated_at = now() where user_id = $2 and provider_id = 'credential'",
      [cifrada, id],
    );
    if (cambiadas.rowCount !== 1) throw new Aviso("Esa cuenta no tiene contraseña");
    // Quien administra el equipo responde por la cuenta: podrá ingresar sin confirmar el correo.
    await cliente.query('update "user" set email_verified = true where id = $1', [id]);
    await cliente.query("delete from session where user_id = $1", [id]);
    // También quita el bloqueo por demasiados intentos.
    await cliente.query("delete from intentos where clave = $1", [`ingreso:${correo}`]);
    await cliente.query("commit");
    console.log("Contraseña cambiada. Se cerraron las sesiones de la cuenta.");
  } finally {
    // Cerrar la conexión deshace una transacción que no llegó a confirmarse.
    await cliente.end();
  }
}

principal().catch((error) => {
  if (error.name === "AbortError") console.error("\nCancelado.");
  else console.error(error instanceof Aviso ? error.message : error);
  process.exitCode = 1;
});
