/** De las celdas de una hoja de cálculo a filas de productos, sin leer archivos. */
import { ReglaDeInventario } from "./movimiento";

export type Celda = string | number | boolean | Date | null | undefined;

export const MAXIMO_DE_FILAS = 2000;

export type CampoImportado =
  | "codigo"
  | "codigoBarras"
  | "nombre"
  | "categoria"
  | "unidad"
  | "costo"
  | "precio"
  | "stockMinimo"
  | "existenciasIniciales";

export type Columna = {
  campo: CampoImportado;
  titulo: string;
  obligatoria?: boolean;
  /** Cuántos decimales admite, si es un número. */
  decimales?: number;
  /** Valor si la columna o la celda están vacías. */
  vacio: string;
  /** Otros encabezados que significan lo mismo. */
  alias: string[];
};

export const columnas: Columna[] = [
  { campo: "codigo", titulo: "Código", obligatoria: true, vacio: "", alias: ["sku"] },
  {
    campo: "codigoBarras",
    titulo: "Código de barras",
    vacio: "",
    alias: ["codigo barras", "cod de barras", "cod barras", "barras"],
  },
  {
    campo: "nombre",
    titulo: "Nombre",
    obligatoria: true,
    vacio: "",
    alias: ["producto", "descripcion"],
  },
  { campo: "categoria", titulo: "Categoría", vacio: "", alias: [] },
  { campo: "unidad", titulo: "Unidad", vacio: "unidad", alias: ["medida"] },
  { campo: "costo", titulo: "Costo", decimales: 2, vacio: "0", alias: ["precio de costo"] },
  {
    campo: "precio",
    titulo: "Precio",
    obligatoria: true,
    decimales: 2,
    vacio: "",
    alias: ["precio de venta", "precio venta"],
  },
  {
    campo: "stockMinimo",
    titulo: "Mínimo",
    decimales: 3,
    vacio: "0",
    alias: ["stock minimo", "avisar cuando queden"],
  },
  {
    campo: "existenciasIniciales",
    titulo: "Existencias",
    decimales: 3,
    vacio: "0",
    alias: ["existencia", "stock", "cantidad", "existencias iniciales"],
  },
];

export type FilaImportada = {
  /** Número de fila en la hoja, para señalar dónde corregir. */
  fila: number;
  datos: Record<CampoImportado, string>;
};

/** Encabezados sin mayúsculas, acentos ni puntuación. */
const normalizar = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

function comoTexto(celda: Celda, decimales: number | undefined): string {
  if (celda === null || celda === undefined) return "";
  if (typeof celda !== "number" || decimales === undefined) return String(celda).trim();

  // Excel guarda 0.1 + 0.2 como 0.30000000000000004: se redondea ese ruido, no un dato.
  const redondeado = celda.toFixed(decimales);
  return Math.abs(celda - Number(redondeado)) < 1e-9
    ? redondeado.replace(/\.?0+$/, "") || "0"
    : String(celda);
}

/** La primera fila son los encabezados; las filas vacías se saltan. */
export function leerHoja(hoja: Celda[][]): FilaImportada[] {
  const [encabezados = [], ...resto] = hoja;
  const titulos = encabezados.map((celda) => normalizar(String(celda ?? "")));
  const posiciones = columnas.map((columna) => {
    const nombres = [columna.titulo, ...columna.alias].map(normalizar);
    return titulos.findIndex((titulo) => nombres.includes(titulo));
  });

  const faltan = columnas.filter((c, i) => c.obligatoria && posiciones[i] === -1);
  if (faltan.length > 0) {
    throw new ReglaDeInventario(
      `Faltan columnas en la primera fila: ${faltan.map((c) => c.titulo).join(", ")}`,
    );
  }

  const filas: FilaImportada[] = [];
  resto.forEach((celdas, indice) => {
    if (celdas.every((celda) => comoTexto(celda, undefined) === "")) return;
    const datos = Object.fromEntries(
      columnas.map((columna, i) => [
        columna.campo,
        comoTexto(celdas[posiciones[i]], columna.decimales) || columna.vacio,
      ]),
    ) as Record<CampoImportado, string>;
    filas.push({ fila: indice + 2, datos });
  });

  if (filas.length === 0) throw new ReglaDeInventario("La hoja no tiene productos");
  if (filas.length > MAXIMO_DE_FILAS) {
    throw new ReglaDeInventario(`Importa como máximo ${MAXIMO_DE_FILAS} productos por archivo`);
  }
  return filas;
}
