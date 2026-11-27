"use client";

import { unstable_rethrow, useRouter } from "next/navigation";
import { useLayoutEffect, useRef, useState } from "react";
import { deCentavos } from "../../../shared/decimal";
import { Aviso, Boton } from "../../../shared/ui/formulario";
import type { MetodoPago } from "../domain/venta";
import { accionAbonar } from "./acciones";
import { nuevaClave } from "../../../shared/ui/clave";
import { nombreDeMetodo } from "./metodos";
import { Opciones } from "../../../shared/ui/opciones";

export function FormularioAbono({ ventaId, saldo }: { ventaId: string; saldo: string }) {
  const router = useRouter();
  const [monto, setMonto] = useState("");
  const [metodo, setMetodo] = useState<MetodoPago>("efectivo");
  const [error, setError] = useState<string | null>(null);
  // Se recuerda el saldo que dejó el abono: si luego cambia (una anulación), el aviso sobra.
  const [registrado, setRegistrado] = useState<{ saldo: string; texto: string } | null>(null);
  const exito = registrado?.saldo === saldo && registrado.texto;
  const [enviando, setEnviando] = useState(false);
  const [incierto, setIncierto] = useState(false);
  // Identifica este abono: si se reintenta, el servidor no lo registra dos veces.
  const clave = useRef<string | null>(null);

  // La página se conserva al navegar: el aviso de éxito no debe reaparecer al volver.
  useLayoutEffect(
    () => () => {
      setRegistrado(null);
      setError(null);
    },
    [],
  );

  const bloqueado = enviando || incierto;

  function limpiar() {
    clave.current = null;
    setMonto("");
    setIncierto(false);
  }

  async function abonar() {
    if (enviando || !monto.trim()) return;
    clave.current ??= nuevaClave();
    setEnviando(true);
    setError(null);
    setRegistrado(null);
    try {
      const resultado = await accionAbonar({
        claveIdempotencia: clave.current,
        ventaId,
        metodo,
        monto,
      });

      if ("saldo" in resultado) {
        limpiar();
        setRegistrado({
          saldo: deCentavos(resultado.saldo),
          texto:
            resultado.saldo > 0
              ? `Abono registrado. Falta ${deCentavos(resultado.saldo)}.`
              : "Abono registrado. La venta quedó pagada.",
        });
      } else {
        setError(resultado.error);
        setIncierto(Boolean(resultado.incierto));
        if (!resultado.incierto) clave.current = null;
      }
    } catch (fallo) {
      unstable_rethrow(fallo);
      setError("Se perdió la conexión al guardar el abono.");
      setIncierto(true);
    } finally {
      setEnviando(false);
    }
  }

  // Sigue montado al saldar la cuenta, para mostrar la confirmación o por qué no se abonó.
  if (saldo === "0.00" && !incierto) {
    return (
      <div className="print:hidden">
        <Aviso error={error} exito={exito} />
      </div>
    );
  }

  return (
    <form
      className="flex flex-col gap-3 border-t border-foreground/15 pt-4 print:hidden"
      onSubmit={(evento) => {
        evento.preventDefault();
        abonar();
      }}
    >
      <h2 className="font-medium">Registrar abono</h2>
      <Opciones
        etiqueta="Forma de pago del abono"
        opciones={nombreDeMetodo}
        valor={metodo}
        onElegir={setMetodo}
        disabled={bloqueado}
      />
      <div className="flex items-end gap-2">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm font-medium">
          Monto del abono
          <input
            value={monto}
            disabled={bloqueado}
            onChange={(e) => {
              setMonto(e.target.value);
              setError(null);
              setRegistrado(null);
            }}
            inputMode="decimal"
            autoComplete="off"
            required
            className="h-12 w-full rounded-lg border border-foreground/25 bg-transparent px-3 text-base font-normal disabled:opacity-50"
          />
        </label>
        <button
          type="button"
          disabled={bloqueado}
          onClick={() => {
            setMonto(saldo);
            setError(null);
            setRegistrado(null);
          }}
          className="h-12 shrink-0 rounded-lg border border-foreground/25 px-3 text-sm font-medium disabled:opacity-50"
        >
          Todo el saldo
        </button>
      </div>
      <Aviso error={error} exito={exito} />
      {incierto && (
        <p className="text-sm">Puede que el abono sí se haya guardado. Reintentar no lo duplica.</p>
      )}
      <Boton disabled={enviando || !monto.trim()}>
        {enviando ? "Guardando…" : incierto ? "Reintentar abono" : "Registrar abono"}
      </Boton>
      {incierto && (
        <button
          type="button"
          className="py-2 text-sm underline"
          disabled={enviando}
          onClick={() => {
            if (!window.confirm("¿Descartar y revisar el saldo actualizado?")) return;
            limpiar();
            setError(null);
            router.refresh();
          }}
        >
          Descartar y revisar el saldo
        </button>
      )}
    </form>
  );
}
