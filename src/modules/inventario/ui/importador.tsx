"use client";

import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { useLayoutEffect, useRef, useState } from "react";
import { readSheet } from "read-excel-file/browser";
import { aCentavos, deCentavos } from "../../../shared/decimal";
import { Aviso, Boton } from "../../../shared/ui/formulario";
import { LOTE_MAXIMO, revisarFilas, type Problema } from "../application/importar-productos";
import { leerHoja, type FilaImportada } from "../domain/importacion";
import { ReglaDeInventario } from "../domain/movimiento";
import { accionImportar } from "./acciones";
import { enlace } from "../../../shared/ui/estilos";

/** Más que eso no es una lista de productos. */
const TAMANO_MAXIMO = 5 * 1024 * 1024;
const MUESTRA = 20;

type Archivo = { filas: FilaImportada[] } & ReturnType<typeof revisarFilas>;

function Problemas({ lista }: { lista: Problema[] }) {
  if (lista.length === 0) return null;
  return (
    <div className="flex flex-col gap-1">
      <h2 className="font-semibold text-error">
        {lista.length === 1 ? "1 fila sin importar" : `${lista.length} filas sin importar`}
      </h2>
      <ul className="max-h-64 divide-y divide-linea overflow-y-auto text-sm">
        {lista.map((p) => (
          <li key={p.fila} className="py-1">
            Fila {p.fila}: {p.motivo}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Importador() {
  const [archivo, setArchivo] = useState<Archivo>();
  const [error, setError] = useState<string | null>(null);
  const [avance, setAvance] = useState<string | null>(null);
  const [resultado, setResultado] = useState<{ creados: number; problemas: Problema[] }>();
  const entrada = useRef<HTMLInputElement>(null);

  // La página se conserva al navegar: no debe volver con el archivo anterior.
  useLayoutEffect(
    () => () => {
      setArchivo(undefined);
      setResultado(undefined);
      setError(null);
      if (entrada.current) entrada.current.value = "";
    },
    [],
  );

  async function leer(elegido: File | undefined) {
    setArchivo(undefined);
    setResultado(undefined);
    setError(null);
    if (!elegido) return;
    if (elegido.size > TAMANO_MAXIMO) {
      setError("El archivo es demasiado grande");
      return;
    }
    try {
      const filas = leerHoja(await readSheet(elegido));
      setArchivo({ filas, ...revisarFilas(filas) });
    } catch (fallo) {
      setError(
        fallo instanceof ReglaDeInventario
          ? fallo.message
          : "No se pudo leer. Guarda el archivo desde Excel como .xlsx.",
      );
    }
  }

  async function importar() {
    if (!archivo || avance) return;
    const numeros = new Set(archivo.validas.map((v) => v.fila));
    const filas = archivo.filas.filter((f) => numeros.has(f.fila));
    const total = { creados: 0, problemas: [...archivo.problemas] };
    setError(null);
    try {
      for (let inicio = 0; inicio < filas.length; inicio += LOTE_MAXIMO) {
        setAvance(`Importando ${inicio} de ${filas.length}…`);
        const lote = await accionImportar(filas.slice(inicio, inicio + LOTE_MAXIMO));
        if ("error" in lote) {
          setError(lote.error);
          return;
        }
        total.creados += lote.creados;
        total.problemas.push(...lote.problemas);
      }
      setResultado({ ...total, problemas: total.problemas.sort((a, b) => a.fila - b.fila) });
      setArchivo(undefined);
      if (entrada.current) entrada.current.value = "";
    } catch (fallo) {
      unstable_rethrow(fallo);
      setError("Se perdió la conexión. Vuelve a importar: no duplica productos.");
    } finally {
      setAvance(null);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <label className="flex flex-col gap-1 text-sm font-medium">
        Archivo de Excel (.xlsx)
        <input
          ref={entrada}
          type="file"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          disabled={Boolean(avance)}
          onChange={(e) => leer(e.target.files?.[0])}
          className="rounded-xl border border-borde p-3 text-base font-normal file:mr-3 file:rounded-lg file:border-0 file:bg-marca file:px-3 file:py-1 file:text-sobre-marca"
        />
      </label>
      <Aviso error={error} />

      {archivo && (
        <>
          <p role="status" className="text-sm">
            {archivo.validas.length} de {archivo.filas.length} filas listas para importar.
          </p>
          <Problemas lista={archivo.problemas} />
          {archivo.validas.length > 0 && (
            <>
              <ul className="divide-y divide-linea">
                {archivo.validas.slice(0, MUESTRA).map(({ fila, producto }) => (
                  <li key={fila} className="flex justify-between gap-3 py-2">
                    <span className="min-w-0">
                      <span className="block break-words">{producto.nombre}</span>
                      <span className="block text-sm text-apagado">
                        {producto.codigo} · {producto.existenciasIniciales} {producto.unidad}
                      </span>
                    </span>
                    <span className="shrink-0 font-medium tabular-nums">
                      {deCentavos(aCentavos(producto.precio))}
                    </span>
                  </li>
                ))}
              </ul>
              {archivo.validas.length > MUESTRA && (
                <p className="text-sm text-apagado">
                  Y {archivo.validas.length - MUESTRA} productos más.
                </p>
              )}
              <Boton
                type="button"
                disabled={Boolean(avance)}
                onClick={importar}
                className="sm:self-start"
              >
                {avance ?? `Importar ${archivo.validas.length}`}
              </Boton>
            </>
          )}
        </>
      )}

      {resultado && (
        <>
          <p role="status" className="font-medium">
            {resultado.creados === 1
              ? "Se creó 1 producto."
              : `Se crearon ${resultado.creados} productos.`}{" "}
            <Link href="/productos" className={enlace}>
              Ver productos
            </Link>
          </p>
          <Problemas lista={resultado.problemas} />
        </>
      )}
    </div>
  );
}
