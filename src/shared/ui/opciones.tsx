"use client";

type Props<T extends string> = {
  etiqueta: string;
  opciones: Record<T, string>;
  /** `null`: aún no se ha elegido. */
  valor: T | null;
  onElegir: (valor: T) => void;
  disabled: boolean;
  /** `segmentos`: una sola pieza, para cambiar de modo. */
  variante?: "botones" | "segmentos";
};

const estilos = {
  botones: {
    grupo: "gap-2",
    boton:
      "h-12 rounded-xl border-2 border-borde bg-superficie aria-pressed:border-elegido-borde aria-pressed:bg-elegido",
  },
  segmentos: {
    grupo: "gap-1 rounded-xl bg-resalte p-1",
    boton: "h-10 rounded-lg aria-pressed:bg-superficie aria-pressed:shadow-sm",
  },
};

/** Dos o tres opciones en fila. Son botones: React no los reinicia como a los radios. */
export function Opciones<T extends string>({
  etiqueta,
  opciones,
  valor,
  onElegir,
  disabled,
  variante = "botones",
}: Props<T>) {
  return (
    <div
      role="group"
      aria-label={etiqueta}
      className={`grid ${estilos[variante].grupo} ${Object.keys(opciones).length === 2 ? "grid-cols-2" : "grid-cols-3"}`}
    >
      {(Object.entries(opciones) as [T, string][]).map(([opcion, nombre]) => (
        <button
          key={opcion}
          type="button"
          disabled={disabled}
          aria-pressed={valor === opcion}
          onClick={() => onElegir(opcion)}
          className={`min-w-0 truncate text-[0.8125rem] font-semibold disabled:opacity-50 sm:text-sm ${estilos[variante].boton}`}
        >
          {nombre}
        </button>
      ))}
    </div>
  );
}
