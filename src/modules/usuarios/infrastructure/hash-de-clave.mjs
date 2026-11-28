/**
 * Hash de las contraseñas: las nuevas con Argon2id, y las guardadas antes con
 * scrypt (el de Better Auth) siguen sirviendo para ingresar.
 *
 * Es JavaScript porque `scripts/restablecer-clave.mjs` lo importa con Node, sin
 * compilar: por eso tampoco admite imports sin extensión ni `server-only`.
 */
import { argon2, randomBytes, timingSafeEqual } from "node:crypto";
import { verifyPassword as verificarScrypt } from "better-auth/crypto";

/** Una de las configuraciones que recomienda OWASP; `memory` va en KiB (46 MiB). */
const COSTO = { memory: 47104, passes: 1, parallelism: 1 };
const LARGO_SAL = 16;
const LARGO_HASH = 32;

/** El formato estándar (PHC): lleva el costo, así que subirlo no invalida los anteriores. */
const FORMATO =
  /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$([A-Za-z0-9+/]+)\$([A-Za-z0-9+/]+)$/;

/** @param {Buffer} datos */
const base64 = (datos) => datos.toString("base64").replace(/=+$/, "");

/**
 * @param {string} clave
 * @param {Buffer} sal
 * @param {typeof COSTO} costo
 * @param {number} largo
 * @returns {Promise<Buffer>}
 */
function derivar(clave, sal, costo, largo) {
  const parametros = {
    ...costo,
    // Igual que scrypt en Better Auth: una misma clave escrita en otro equipo coincide.
    message: clave.normalize("NFKC"),
    nonce: sal,
    tagLength: largo,
  };
  return new Promise((listo, fallo) => {
    argon2("argon2id", parametros, (error, hash) => (error ? fallo(error) : listo(hash)));
  });
}

/** @param {string} clave */
export async function hashDeClave(clave) {
  const sal = randomBytes(LARGO_SAL);
  const hash = await derivar(clave, sal, COSTO, LARGO_HASH);
  const { memory, passes, parallelism } = COSTO;
  return `$argon2id$v=19$m=${memory},t=${passes},p=${parallelism}$${base64(sal)}$${base64(hash)}`;
}

/** @param {{ hash: string, password: string }} datos */
export async function claveCoincide({ hash, password }) {
  if (!hash.startsWith("$argon2id$")) return verificarScrypt({ hash, password });

  const partes = FORMATO.exec(hash);
  if (!partes) throw new Error("Hash de contraseña no válido");
  const [, memory, passes, parallelism, sal, esperado] = partes;
  const guardado = Buffer.from(esperado, "base64");
  const calculado = await derivar(
    password,
    Buffer.from(sal, "base64"),
    { memory: Number(memory), passes: Number(passes), parallelism: Number(parallelism) },
    guardado.length,
  );
  return timingSafeEqual(calculado, guardado);
}
