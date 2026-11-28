"use client";

import { unstable_rethrow } from "next/navigation";
import { useLayoutEffect, useRef, useState } from "react";
import { nuevaClave } from "../../../shared/ui/clave";
import { botonSecundario } from "../../../shared/ui/estilos";
import { Aviso, Boton, Campo } from "../../../shared/ui/formulario";
import { Opciones } from "../../../shared/ui/opciones";
import type { TipoDeMovimiento } from "../domain/caja";
import {
  accionAbrirCaja,
  accionCerrarCaja,
  accionMovimientoDeCaja,
  type ResultadoDeCaja,
} from "./acciones";

/** Estado común de un envío. La clave se conserva mientras no se sepa si se guardó. */
function useEnvio() {
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const clave = useRef<string | null>(null);

  // La página se conserva al navegar: un error viejo no debe reaparecer.
  useLayoutEffect(() => () => setError(null), []);

  /** `true` si quedó guardado. */
  async function enviar(accion: (clave: string) => Promise<ResultadoDeCaja>) {
    clave.current ??= nuevaClave();
    setEnviando(true);
    setError(null);
    try {
      const resultado = await accion(clave.current);
      if (!resultado.incierto) clave.current = null;
      setError(resultado.error ?? null);
      return !resultado.error;
    } catch (fallo) {
      unstable_rethrow(fallo);
      setError("Se perdió la conexión. Reintenta: no se duplica.");
      return false;
    } finally {
      setEnviando(false);
    }
  }

  return { error, setError, enviando, enviar };
}

export function FormularioApertura() {
  const [fondo, setFondo] = useState("");
  const { error, enviando, enviar } = useEnvio();

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={async (evento) => {
        evento.preventDefault();
        if (enviando) return;
        if (await enviar((claveIdempotencia) => accionAbrirCaja({ claveIdempotencia, fondo }))) {
          setFondo("");
        }
      }}
    >
      <Campo
        etiqueta="Efectivo con el que abre (puede ser 0)"
        value={fondo}
        onChange={(e) => setFondo(e.target.value)}
        disabled={enviando}
        inputMode="decimal"
        autoComplete="off"
      />
      <Aviso error={error} />
      <Boton disabled={enviando || !fondo.trim()} className="sm:self-start">
        {enviando ? "Abriendo…" : "Abrir caja"}
      </Boton>
    </form>
  );
}

const tipos: Record<TipoDeMovimiento, string> = { salida: "Salida", entrada: "Entrada" };

export function FormularioMovimientoDeCaja({ turnoId }: { turnoId: string }) {
  const [tipo, setTipo] = useState<TipoDeMovimiento>("salida");
  const [monto, setMonto] = useState("");
  const [motivo, setMotivo] = useState("");
  const [exito, setExito] = useState(false);
  const { error, setError, enviando, enviar } = useEnvio();

  // La página se conserva al navegar: el aviso de éxito no debe reaparecer al volver.
  useLayoutEffect(() => () => setExito(false), []);

  function escribir(guardar: (texto: string) => void) {
    return (e: { target: { value: string } }) => {
      guardar(e.target.value);
      setError(null);
      setExito(false);
    };
  }

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={async (evento) => {
        evento.preventDefault();
        if (enviando) return;
        setExito(false);
        const guardado = await enviar((claveIdempotencia) =>
          accionMovimientoDeCaja({ claveIdempotencia, turnoId, tipo, monto, motivo }),
        );
        if (guardado) {
          setMonto("");
          setMotivo("");
          setExito(true);
        }
      }}
    >
      <Opciones
        etiqueta="Tipo de movimiento"
        opciones={tipos}
        valor={tipo}
        onElegir={setTipo}
        disabled={enviando}
        variante="segmentos"
      />
      <div className="grid gap-3 sm:grid-cols-[9rem_minmax(0,1fr)]">
        <Campo
          etiqueta="Monto"
          value={monto}
          onChange={escribir(setMonto)}
          disabled={enviando}
          inputMode="decimal"
          autoComplete="off"
        />
        <Campo
          etiqueta="Motivo"
          value={motivo}
          onChange={escribir(setMotivo)}
          disabled={enviando}
          maxLength={200}
          autoComplete="off"
        />
      </div>
      <Aviso error={error} exito={exito && "Movimiento registrado"} />
      <Boton disabled={enviando || !monto.trim() || !motivo.trim()} className="sm:self-start">
        {enviando
          ? "Guardando…"
          : tipo === "salida"
            ? "Registrar salida"
            : "Registrar entrada"}
      </Boton>
    </form>
  );
}

/** Primero se cuenta el efectivo; cerrar pide confirmación. */
export function FormularioCierre({ turnoId }: { turnoId: string }) {
  const [contado, setContado] = useState("");
  const [nota, setNota] = useState("");
  const [confirmando, setConfirmando] = useState(false);
  const { error, setError, enviando, enviar } = useEnvio();

  // Al volver a la página no debe quedar un cierre a medio confirmar.
  useLayoutEffect(() => () => setConfirmando(false), []);

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={async (evento) => {
        evento.preventDefault();
        if (enviando || !contado.trim()) return;
        if (!confirmando) {
          setError(null);
          setConfirmando(true);
          return;
        }
        if (!(await enviar(() => accionCerrarCaja({ turnoId, contado, nota })))) {
          setConfirmando(false);
        }
      }}
    >
      <Campo
        etiqueta="Efectivo contado en la caja"
        value={contado}
        onChange={(e) => {
          setContado(e.target.value);
          setConfirmando(false);
          setError(null);
        }}
        disabled={enviando}
        inputMode="decimal"
        autoComplete="off"
      />
      <Campo
        etiqueta="Nota (opcional)"
        value={nota}
        onChange={(e) => setNota(e.target.value)}
        required={false}
        disabled={enviando}
        maxLength={200}
        autoComplete="off"
      />
      <Aviso error={error} />
      {confirmando && (
        <p role="status" className="text-sm">
          Se cerrará con {contado.trim()}. No se puede deshacer.
        </p>
      )}
      <div className="flex gap-2">
        {confirmando && (
          <button
            type="button"
            disabled={enviando}
            onClick={() => setConfirmando(false)}
            className={botonSecundario}
          >
            Cancelar
          </button>
        )}
        <Boton disabled={enviando || !contado.trim()} className="flex-1">
          {enviando ? "Cerrando…" : confirmando ? "Confirmar cierre" : "Cerrar caja"}
        </Boton>
      </div>
    </form>
  );
}
