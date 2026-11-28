// Restaura una copia en una base NUEVA, sin tocar la actual:
//   npm run restaurar -- ruta/de/la/copia.dump [--base nombre_nuevo]
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { ajustes, Aviso, docker } from "./respaldo.mjs";

const ROLES = ["ventas_admin", "app_ventas"];

async function principal() {
  const { values, positionals } = parseArgs({
    options: { base: { type: "string" } },
    allowPositionals: true,
  });
  const opciones = ajustes();
  const { contenedor, usuario, base } = opciones;
  const nueva = values.base ?? `${base}_restaurada`;
  const archivo = positionals[0] && resolve(positionals[0]);

  if (!archivo) throw new Aviso("Uso: npm run restaurar -- copia.dump [--base nombre_nuevo]");
  if (!existsSync(archivo)) throw new Aviso(`No existe el archivo ${archivo}`);
  if (!/^[a-z_][a-z0-9_]{0,62}$/.test(nueva)) {
    throw new Aviso("El nombre de la base solo admite minúsculas, números y guion bajo");
  }

  const consultar = async (sql, enBase = "postgres") => {
    const salida = await docker(opciones, [
      "exec", contenedor, "psql", "-U", usuario, "-d", enBase, "-v", "ON_ERROR_STOP=1", "-Atc", sql,
    ]);
    return salida.trim().split("\n").filter(Boolean);
  };

  const roles = await consultar("select rolname from pg_roles");
  const faltan = ROLES.filter((rol) => !roles.includes(rol));
  if (faltan.length > 0) {
    const crear = faltan.map((rol) => `CREATE ROLE ${rol} LOGIN PASSWORD 'ELIGE_UNA';`);
    throw new Aviso(
      `Faltan usuarios de la base de datos. Créalos con psql y repite:\n${crear.join("\n")}`,
    );
  }
  if ((await consultar(`select 1 from pg_database where datname = '${nueva}'`)).length > 0) {
    throw new Aviso(`Ya existe la base "${nueva}". Elige otro nombre con --base`);
  }

  await docker(opciones, ["exec", contenedor, "createdb", "-U", usuario, "-O", ROLES[0], nueva]);
  try {
    await docker(
      opciones,
      ["exec", "-i", contenedor, "pg_restore", "-U", usuario, "-d", nueva, "--exit-on-error"],
      { entrada: archivo },
    );
  } catch (error) {
    // La base la acaba de crear este comando: se retira para poder reintentar.
    await docker(opciones, ["exec", contenedor, "dropdb", "-U", usuario, nueva]);
    throw error;
  }

  const [resumen] = await consultar(
    "select (select count(*) from negocios) || ' negocios, ' || (select count(*) from ventas) || ' ventas'",
    nueva,
  );
  console.log(`Copia restaurada en la base "${nueva}": ${resumen}.`);
  console.log(`La base "${base}" no se modificó. Para usar la restaurada, con la aplicación`);
  console.log(`detenida, ejecuta en psql (conectado a la base "postgres"):`);
  console.log(`  ALTER DATABASE ${base} RENAME TO ${base}_anterior;`);
  console.log(`  ALTER DATABASE ${nueva} RENAME TO ${base};`);
}

principal().catch((error) => {
  console.error(error instanceof Aviso ? error.message : error);
  process.exitCode = 1;
});
