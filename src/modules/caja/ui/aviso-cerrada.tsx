import Link from "next/link";

/** Se muestra donde se cobra, cuando no hay turno abierto. */
export function AvisoDeCajaCerrada() {
  return (
    <p className="rounded-lg border border-foreground/25 p-3 text-sm print:hidden">
      La caja está cerrada: no se puede cobrar en efectivo.{" "}
      <Link href="/caja" className="font-medium underline">
        Abrir caja
      </Link>
    </p>
  );
}
