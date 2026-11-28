// Copia de seguridad de la base de datos:  npm run respaldo
// No usa librerías ni otros archivos: la tarea diaria ejecuta una copia de este.
import { spawn } from "node:child_process";
import { createReadStream, createWriteStream, existsSync } from "node:fs";
import { mkdir, readdir, rename, rm } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { finished } from "node:stream/promises";
import { pathToFileURL } from "node:url";

/** Error con un mensaje para quien ejecuta el comando. */
export class Aviso extends Error {}

const buscarDocker = () =>
  [
    "/usr/local/bin/docker",
    "/opt/homebrew/bin/docker",
    "/Applications/Docker.app/Contents/Resources/bin/docker",
  ].find((ruta) => existsSync(ruta)) ?? "docker";

export function ajustes(entorno = process.env) {
  const valores = {
    docker: entorno.RESPALDO_DOCKER || buscarDocker(),
    contenedor: entorno.RESPALDO_CONTENEDOR || "postgres",
    base: entorno.RESPALDO_BASE || "ventas",
    usuario: entorno.RESPALDO_USUARIO || "postgres",
    carpeta: entorno.RESPALDO_CARPETA || join(homedir(), "RespaldosControlTim"),
    conservar: Number(entorno.RESPALDO_CONSERVAR || 30),
  };
  if (!Number.isInteger(valores.conservar) || valores.conservar < 1) {
    throw new Aviso("RESPALDO_CONSERVAR debe ser un número entero mayor que cero");
  }
  return valores;
}

/** Ejecuta un comando de Docker. La entrada y la salida pueden ser archivos. */
export async function docker({ docker: programa }, argumentos, { entrada, salida } = {}) {
  const proceso = spawn(programa, argumentos, {
    stdio: [entrada ? "pipe" : "ignore", "pipe", "pipe"],
  });
  let texto = "";
  let errores = "";
  proceso.stderr.on("data", (parte) => (errores += parte));

  const archivo = salida && createWriteStream(salida, { flags: "wx", mode: 0o600 });
  if (archivo) proceso.stdout.pipe(archivo);
  else proceso.stdout.on("data", (parte) => (texto += parte));

  if (entrada) {
    // Si el comando termina antes de leerlo todo, el motivo llega por los errores.
    proceso.stdin.on("error", () => {});
    createReadStream(entrada).pipe(proceso.stdin);
  }

  const codigo = await new Promise((resolver, rechazar) => {
    proceso.on("error", () => rechazar(new Aviso("No se encontró Docker")));
    proceso.on("close", resolver);
  });
  if (archivo) await finished(archivo);
  if (codigo !== 0) throw new Aviso(errores.trim() || `Docker terminó con el código ${codigo}`);
  return texto;
}

const dos = (numero) => String(numero).padStart(2, "0");

const marca = (fecha) =>
  `${fecha.getFullYear()}${dos(fecha.getMonth() + 1)}${dos(fecha.getDate())}-` +
  `${dos(fecha.getHours())}${dos(fecha.getMinutes())}${dos(fecha.getSeconds())}`;

export async function respaldar(opciones = ajustes(), ahora = new Date()) {
  const { contenedor, usuario, base, carpeta, conservar } = opciones;
  await mkdir(carpeta, { recursive: true, mode: 0o700 });

  const destino = join(carpeta, `controltim-${base}-${marca(ahora)}.dump`);
  // Se escribe aparte y se renombra al final: nunca queda una copia a medias con nombre válido.
  const parcial = `${destino}.parcial`;
  try {
    await docker(opciones, ["exec", contenedor, "pg_dump", "-U", usuario, "-d", base, "-Fc"], {
      salida: parcial,
    });
    const indice = await docker(opciones, ["exec", "-i", contenedor, "pg_restore", "--list"], {
      entrada: parcial,
    });
    if (!indice.includes("TABLE DATA public negocios")) {
      throw new Aviso(`La base "${base}" no parece ser la de ControlTim`);
    }
    await rename(parcial, destino);
  } finally {
    await rm(parcial, { force: true });
  }

  // Solo tras una copia correcta se borran las más antiguas, y solo las creadas aquí.
  const propia = new RegExp(`^controltim-${base}-\\d{8}-\\d{6}\\.dump$`);
  const copias = (await readdir(carpeta)).filter((nombre) => propia.test(nombre)).sort();
  for (const vieja of copias.slice(0, -conservar)) await rm(join(carpeta, vieja));

  return destino;
}

/** La tarea diaria no tiene pantalla: un fallo se avisa con una notificación de macOS. */
function notificar() {
  if (process.env.RESPALDO_AVISAR !== "1" || process.platform !== "darwin") return;
  const texto = "No se pudo copiar la base de datos. Comprueba que Docker esté abierto.";
  spawn("/usr/bin/osascript", [
    "-e",
    `display notification "${texto}" with title "ControlTim"`,
  ]).on("error", () => {});
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    console.log(`${new Date().toISOString()} Copia guardada en ${await respaldar()}`);
  } catch (error) {
    console.error(new Date().toISOString(), error instanceof Aviso ? error.message : error);
    notificar();
    process.exitCode = 1;
  }
}
