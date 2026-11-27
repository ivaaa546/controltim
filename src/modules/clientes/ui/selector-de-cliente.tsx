"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Aviso } from "../../../shared/ui/formulario";

export type ClienteElegido = {
  id: string;
  nombre: string;
  identificacionFiscal: string | null;
  telefono: string | null;
};

type Props = {
  cliente: ClienteElegido | null;
  onElegir: (cliente: ClienteElegido | null) => void;
  disabled: boolean;
};

const detalle = (c: ClienteElegido) =>
  [c.identificacionFiscal, c.telefono].filter(Boolean).join(" · ");

export function SelectorDeCliente({ cliente, onElegir, disabled }: Props) {
  const [texto, setTexto] = useState("");
  const [resultados, setResultados] = useState<{ de: string; lista: ClienteElegido[] }>();
  const [falla, setFalla] = useState<string | null>(null);
  const termino = texto.trim();

  useEffect(() => {
    if (!termino) return;
    const control = new AbortController();
    const espera = setTimeout(async () => {
      try {
        const respuesta = await fetch(`/api/clientes?q=${encodeURIComponent(termino)}`, {
          signal: control.signal,
        });
        // Una sesión vencida responde con una redirección a la pantalla de ingreso.
        if (!respuesta.ok || respuesta.redirected) throw new Error("No se pudo buscar");
        setResultados({ de: termino, lista: await respuesta.json() });
        setFalla(null);
      } catch {
        if (!control.signal.aborted) setFalla("No se pudo buscar el cliente. Recarga la página.");
      }
    }, 250);
    return () => {
      clearTimeout(espera);
      control.abort();
    };
  }, [termino]);

  if (cliente) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-lg border border-foreground/25 px-3 py-2">
        <div className="min-w-0">
          <p className="text-sm opacity-70">Cliente</p>
          <p className="font-medium break-words">{cliente.nombre}</p>
        </div>
        <button
          type="button"
          className="h-11 shrink-0 px-1 text-sm underline disabled:opacity-50"
          disabled={disabled}
          onClick={() => onElegir(null)}
        >
          Quitar cliente
        </button>
      </div>
    );
  }

  const lista = resultados && resultados.de === termino ? resultados.lista : null;

  return (
    <div className="flex flex-col gap-1">
      <input
        type="search"
        value={texto}
        disabled={disabled}
        onChange={(evento) => {
          setTexto(evento.target.value);
          setFalla(null);
        }}
        placeholder="Cliente (opcional)"
        aria-label="Buscar un cliente"
        autoComplete="off"
        className="h-12 w-full rounded-lg border border-foreground/25 bg-transparent px-3 text-base disabled:opacity-50"
      />
      <Aviso error={falla} />
      {termino && lista && (
        <>
          <ul className="divide-y divide-foreground/15">
            {lista.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    onElegir(c);
                    setTexto("");
                  }}
                  className="flex min-h-12 w-full flex-col justify-center px-2 py-1 text-left hover:bg-foreground/5"
                >
                  <span className="font-medium break-words">{c.nombre}</span>
                  {detalle(c) && <span className="text-sm opacity-70">{detalle(c)}</span>}
                </button>
              </li>
            ))}
          </ul>
          {lista.length === 0 && (
            <p className="text-sm opacity-70">
              Sin coincidencias.{" "}
              <Link href="/clientes/nuevo" className="underline">
                Crear cliente
              </Link>
            </p>
          )}
        </>
      )}
    </div>
  );
}
