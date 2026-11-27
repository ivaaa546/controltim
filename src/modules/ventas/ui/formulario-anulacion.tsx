"use client";

import { unstable_rethrow } from "next/navigation";
import { useLayoutEffect, useState } from "react";
import { Aviso, Boton, Campo } from "../../../shared/ui/formulario";
import { Opciones } from "../../../shared/ui/opciones";
import { accionAnularAbono, accionAnularVenta, type Anulacion } from "./acciones";

type Props = {
  titulo: string;
  advertencia: string;
  /** Pide decir si se entrega efectivo antes de confirmar. */
  preguntaEfectivo?: boolean;
  anular: (motivo: string, entregaEfectivo?: boolean) => Promise<Anulacion>;
};

const respuestas = { si: "Sí, lo entrego", no: "No" };

/** Primero un botón; al abrirlo pide el motivo y confirma. */
function FormularioAnulacion({ titulo, advertencia, preguntaEfectivo, anular }: Props) {
  const [abierto, setAbierto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [entrega, setEntrega] = useState<keyof typeof respuestas | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  function cerrar() {
    setAbierto(false);
    setMotivo("");
    setEntrega(null);
    setError(null);
  }

  const falta = !motivo.trim() || (preguntaEfectivo && !entrega);

  // La página se conserva al navegar: no debe volver con la anulación a medias.
  useLayoutEffect(() => cerrar, []);

  async function confirmar() {
    if (enviando || falta) return;
    setEnviando(true);
    setError(null);
    try {
      const resultado = await anular(motivo, entrega ? entrega === "si" : undefined);
      if (resultado.error) setError(resultado.error);
      else cerrar();
    } catch (fallo) {
      unstable_rethrow(fallo);
      setError("Se perdió la conexión. Reintenta: no se duplica.");
    } finally {
      setEnviando(false);
    }
  }

  if (!abierto) {
    return (
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="h-11 rounded-lg border border-red-700/50 px-4 text-sm font-medium text-red-700 print:hidden dark:border-red-400/50 dark:text-red-400"
      >
        {titulo}
      </button>
    );
  }

  return (
    <form
      aria-label={titulo}
      className="flex flex-col gap-3 rounded-lg border border-red-700/50 p-3 text-left print:hidden dark:border-red-400/50"
      onSubmit={(evento) => {
        evento.preventDefault();
        confirmar();
      }}
    >
      <p className="text-sm">{advertencia}</p>
      {preguntaEfectivo && (
        <div className="flex flex-col gap-1">
          <p className="text-sm font-medium">¿Entregas el efectivo al cliente?</p>
          <Opciones
            etiqueta="Entrega de efectivo"
            opciones={respuestas}
            valor={entrega}
            onElegir={setEntrega}
            disabled={enviando}
          />
          <p className="text-sm opacity-70">
            Si lo entregas, sale de la caja abierta. Si el dinero nunca entró, elige No.
          </p>
        </div>
      )}
      <Campo
        etiqueta="Motivo de la anulación"
        value={motivo}
        onChange={(e) => setMotivo(e.target.value)}
        disabled={enviando}
        maxLength={200}
        autoComplete="off"
        autoFocus
      />
      <Aviso error={error} />
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={cerrar}
          disabled={enviando}
          className="h-12 rounded-lg border border-foreground/25 px-2 font-medium disabled:opacity-50"
        >
          Cancelar
        </button>
        <Boton disabled={enviando || falta}>
          {enviando ? "Anulando…" : "Confirmar"}
        </Boton>
      </div>
    </form>
  );
}

type DeVenta = { ventaId: string; devolucion: string; efectivo: string };

export function AnularVenta({ ventaId, devolucion, efectivo }: DeVenta) {
  const dinero =
    devolucion === "0.00"
      ? "No hay dinero que devolver."
      : `Hay que devolver ${devolucion} al cliente.`;
  const caja = efectivo === "0.00" ? "" : ` De la caja abierta salen ${efectivo} en efectivo.`;

  return (
    <FormularioAnulacion
      titulo="Anular venta"
      advertencia={`Los productos vuelven al inventario. ${dinero}${caja} No se puede deshacer.`}
      anular={(motivo) =>
        accionAnularVenta({ ventaId, motivo, devolucionEsperada: devolucion })
      }
    />
  );
}

type DeAbono = { ventaId: string; abonoId: string; monto: string; preguntaEfectivo: boolean };

export function AnularAbono({ ventaId, abonoId, monto, preguntaEfectivo }: DeAbono) {
  return (
    <FormularioAnulacion
      titulo="Anular abono"
      advertencia={`El abono de ${monto} deja de contar y vuelve a deberse. No se puede deshacer.`}
      preguntaEfectivo={preguntaEfectivo}
      anular={(motivo, entregaEfectivo) =>
        accionAnularAbono({ ventaId, abonoId, motivo, entregaEfectivo })
      }
    />
  );
}
