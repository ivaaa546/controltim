"use client";

type Props<T extends string> = {
  etiqueta: string;
  opciones: Record<T, string>;
  /** `null`: aún no se ha elegido. */
  valor: T | null;
  onElegir: (valor: T) => void;
  disabled: boolean;
};

/** Dos o tres opciones en fila. Son botones: React no los reinicia como a los radios. */
export function Opciones<T extends string>({
  etiqueta,
  opciones,
  valor,
  onElegir,
  disabled,
}: Props<T>) {
  return (
    <div
      role="group"
      aria-label={etiqueta}
      className={`grid gap-2 ${Object.keys(opciones).length === 2 ? "grid-cols-2" : "grid-cols-3"}`}
    >
      {(Object.entries(opciones) as [T, string][]).map(([opcion, nombre]) => (
        <button
          key={opcion}
          type="button"
          disabled={disabled}
          aria-pressed={valor === opcion}
          onClick={() => onElegir(opcion)}
          className="h-11 rounded-lg border border-foreground/25 px-1 text-sm font-medium disabled:opacity-50 aria-pressed:bg-foreground aria-pressed:text-background"
        >
          {nombre}
        </button>
      ))}
    </div>
  );
}
