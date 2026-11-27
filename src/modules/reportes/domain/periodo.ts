/** Periodo de un reporte, en días del negocio ("AAAA-MM-DD"), incluidos ambos extremos. */

export const atajos = {
  hoy: "Hoy",
  ayer: "Ayer",
  semana: "7 días",
  mes: "Este mes",
  "mes-pasado": "Mes pasado",
} as const;

export type Atajo = keyof typeof atajos;
export type Rango = { desde: string; hasta: string };
export type Periodo = Rango & {
  clave: Atajo | "rango";
  /** Por qué no se pudo usar el rango pedido. */
  error?: string;
};

/** Cuenta los días en UTC para que el horario de verano no altere el calendario. */
function sumarDias(fecha: string, dias: number) {
  const nueva = new Date(`${fecha}T00:00:00Z`);
  nueva.setUTCDate(nueva.getUTCDate() + dias);
  return nueva.toISOString().slice(0, 10);
}

/** Rechaza también fechas que no existen, como el 30 de febrero. */
function esFecha(texto: string) {
  if (!/^20\d{2}-\d{2}-\d{2}$/.test(texto)) return false;
  const fecha = new Date(`${texto}T00:00:00Z`);
  return !Number.isNaN(fecha.getTime()) && fecha.toISOString().startsWith(texto);
}

function rangoDe(atajo: Atajo, hoy: string): Rango {
  const inicioDeMes = `${hoy.slice(0, 7)}-01`;
  switch (atajo) {
    case "hoy":
      return { desde: hoy, hasta: hoy };
    case "ayer":
      return { desde: sumarDias(hoy, -1), hasta: sumarDias(hoy, -1) };
    case "semana":
      // Hoy y los seis días anteriores.
      return { desde: sumarDias(hoy, -6), hasta: hoy };
    case "mes":
      return { desde: inicioDeMes, hasta: hoy };
    case "mes-pasado": {
      const ultimo = sumarDias(inicioDeMes, -1);
      return { desde: `${ultimo.slice(0, 7)}-01`, hasta: ultimo };
    }
  }
}

/** Lo que llega en la dirección. Si no sirve, se muestra el día de hoy. */
export function resolverPeriodo(
  pedido: { periodo?: unknown; desde?: unknown; hasta?: unknown },
  hoy: string,
): Periodo {
  const { periodo, desde, hasta } = pedido;

  if (desde !== undefined || hasta !== undefined) {
    const valido =
      typeof desde === "string" &&
      typeof hasta === "string" &&
      esFecha(desde) &&
      esFecha(hasta) &&
      desde <= hasta;
    if (valido) return { clave: "rango", desde, hasta };
    return {
      clave: "hoy",
      ...rangoDe("hoy", hoy),
      error: "Elige dos fechas; la inicial no puede ser posterior a la final.",
    };
  }

  const clave =
    typeof periodo === "string" && Object.hasOwn(atajos, periodo) ? (periodo as Atajo) : "hoy";
  return { clave, ...rangoDe(clave, hoy) };
}
