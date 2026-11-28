// Programa una copia diaria en macOS:
//   npm run respaldo:programar               cada día a las 13:00
//   npm run respaldo:programar -- --hora 20:30
//   npm run respaldo:programar -- --quitar
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { copyFile, mkdir, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { ajustes, Aviso } from "./respaldo.mjs";

const NOMBRE = "com.controltim.respaldo";

const escapar = (texto) =>
  String(texto).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Homebrew cambia la ruta con cada versión: se prefiere el enlace que se mantiene. */
const node = () =>
  process.execPath.includes("/Cellar/")
    ? (["/opt/homebrew/bin/node", "/usr/local/bin/node"].find((ruta) => existsSync(ruta)) ??
      process.execPath)
    : process.execPath;

function tarea({ guion, registro, hora, minuto, opciones }) {
  const variables = {
    RESPALDO_DOCKER: opciones.docker,
    RESPALDO_CONTENEDOR: opciones.contenedor,
    RESPALDO_BASE: opciones.base,
    RESPALDO_USUARIO: opciones.usuario,
    RESPALDO_CARPETA: opciones.carpeta,
    RESPALDO_CONSERVAR: opciones.conservar,
    RESPALDO_AVISAR: "1",
  };
  const entorno = Object.entries(variables)
    .map(([clave, valor]) => `    <key>${clave}</key><string>${escapar(valor)}</string>`)
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>${NOMBRE}</string>
  <key>ProgramArguments</key>
  <array>
    <string>${escapar(node())}</string>
    <string>${escapar(guion)}</string>
  </array>
  <key>EnvironmentVariables</key>
  <dict>
${entorno}
  </dict>
  <key>StartCalendarInterval</key>
  <dict><key>Hour</key><integer>${hora}</integer><key>Minute</key><integer>${minuto}</integer></dict>
  <key>StandardOutPath</key><string>${escapar(registro)}</string>
  <key>StandardErrorPath</key><string>${escapar(registro)}</string>
</dict>
</plist>
`;
}

async function principal() {
  const { values } = parseArgs({
    options: {
      hora: { type: "string", default: "13:00" },
      quitar: { type: "boolean" },
      simular: { type: "boolean" },
    },
  });
  if (process.platform !== "darwin") {
    throw new Aviso("Solo para macOS. En otro sistema programa `npm run respaldo` a diario.");
  }

  // Fuera de Documentos: macOS impide a las tareas programadas leer esa carpeta.
  const soporte = join(homedir(), "Library", "Application Support", "ControlTim");
  const guion = join(soporte, "respaldo.mjs");
  const registro = join(homedir(), "Library", "Logs", "ControlTim-respaldo.log");
  const plist = join(homedir(), "Library", "LaunchAgents", `${NOMBRE}.plist`);
  const sesion = `gui/${process.getuid()}`;
  const launchctl = (...argumentos) =>
    execFileSync("/bin/launchctl", argumentos, { stdio: "pipe" });
  const descargar = () => {
    try {
      launchctl("bootout", `${sesion}/${NOMBRE}`);
    } catch {
      // No estaba programada.
    }
  };

  if (values.quitar) {
    descargar();
    await rm(plist, { force: true });
    await rm(guion, { force: true });
    console.log("Copia diaria desactivada. Las copias guardadas se conservan.");
    return;
  }

  const partes = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(values.hora);
  if (!partes) throw new Aviso("Escribe la hora como 13:00");
  const [, hora, minuto] = partes.map(Number);
  const opciones = ajustes();
  const contenido = tarea({ guion, registro, hora, minuto, opciones });

  if (values.simular) {
    process.stdout.write(contenido);
    return;
  }

  await mkdir(soporte, { recursive: true });
  await mkdir(join(homedir(), "Library", "LaunchAgents"), { recursive: true });
  await copyFile(fileURLToPath(new URL("./respaldo.mjs", import.meta.url)), guion);
  await writeFile(plist, contenido, { mode: 0o600 });
  descargar();
  launchctl("bootstrap", sesion, plist);
  // Una copia ahora mismo, tal como la hará la tarea: así un fallo se ve hoy.
  launchctl("kickstart", `${sesion}/${NOMBRE}`);

  console.log(`Copia diaria programada a las ${values.hora}.`);
  console.log(`Copias: ${opciones.carpeta}`);
  console.log(`Se está haciendo una ahora. Compruébala en: ${registro}`);
}

principal().catch((error) => {
  console.error(error instanceof Aviso ? error.message : error);
  process.exitCode = 1;
});
