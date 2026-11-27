import type { ComponentProps } from "react";

export function Campo({ etiqueta, ...entrada }: ComponentProps<"input"> & { etiqueta: string }) {
  return (
    <label className="flex flex-col gap-1 text-sm font-medium">
      {etiqueta}
      {/* text-base evita que el celular haga zoom al escribir */}
      <input
        className="h-12 rounded-lg border border-foreground/25 bg-transparent px-3 text-base font-normal"
        required
        {...entrada}
      />
    </label>
  );
}

export function Boton({ className = "", ...props }: ComponentProps<"button">) {
  return (
    <button
      className={`h-12 rounded-lg bg-foreground px-4 font-medium text-background disabled:opacity-50 ${className}`}
      {...props}
    />
  );
}

export function Aviso({ error, exito }: { error?: string | null; exito?: string | false }) {
  if (error) {
    return (
      <p role="alert" className="text-sm text-red-700 dark:text-red-400">
        {error}
      </p>
    );
  }
  if (exito) {
    return (
      <p role="status" className="text-sm text-green-700 dark:text-green-400">
        {exito}
      </p>
    );
  }
  return null;
}
