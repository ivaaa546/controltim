"use client";

import { unstable_rethrow } from "next/navigation";
import { useLayoutEffect, useState } from "react";
import { Aviso, Boton, Campo } from "../../../shared/ui/formulario";
import { accionAnularAbono, accionAnularVenta, type Anulacion } from "./acciones";

type Props = {
  titulo: string;
  advertencia: string;
  anular: (motivo: string) => Promise<Anulacion>;
};

/** Primero un botón; al abrirlo pide el motivo y confirma. */
function FormularioAnulacion({ titulo, advertencia, anular }: Props) {
  const [abierto, setAbierto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  function cerrar() {
    setAbierto(false);
    setMotivo("");
    setError(null);
  }

  // La página se conserva al navegar: no debe volver con la anulación a medias.
  useLayoutEffect(() => cerrar, []);

  async function confirmar() {
    if (enviando || !motivo.trim()) return;
    setEnviando(true);
    setError(null);
    try {
      const resultado = await anular(motivo);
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
        <Boton disabled={enviando || !motivo.trim()}>
          {enviando ? "Anulando…" : "Confirmar"}
        </Boton>
      </div>
    </form>
  );
}

export function AnularVenta({ ventaId, devolucion }: { ventaId: string; devolucion: string }) {
  const dinero =
    devolucion === "0.00"
      ? "No hay dinero que devolver."
      : `Hay que devolver ${devolucion} al cliente.`;

  return (
    <FormularioAnulacion
      titulo="Anular venta"
      advertencia={`Los productos vuelven al inventario. ${dinero} No se puede deshacer.`}
      anular={(motivo) =>
        accionAnularVenta({ ventaId, motivo, devolucionEsperada: devolucion })
      }
    />
  );
}

export function AnularAbono(props: { ventaId: string; abonoId: string; monto: string }) {
  const { ventaId, abonoId, monto } = props;

  return (
    <FormularioAnulacion
      titulo="Anular abono"
      advertencia={`El abono de ${monto} deja de contar y vuelve a deberse. No se puede deshacer.`}
      anular={(motivo) => accionAnularAbono({ ventaId, abonoId, motivo })}
    />
  );
}
