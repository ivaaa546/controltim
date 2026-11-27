"use client";

export function BotonImprimir() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="h-12 rounded-lg border border-foreground/25 px-4 font-medium print:hidden sm:self-start"
    >
      Imprimir
    </button>
  );
}
