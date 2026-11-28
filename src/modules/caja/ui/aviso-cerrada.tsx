import Link from "next/link";

/** Se muestra donde se cobra, cuando no hay turno abierto. */
export function AvisoDeCajaCerrada() {
  return (
    <p className="rounded-xl bg-aviso-fondo p-3 text-sm text-aviso print:hidden">
      La caja está cerrada: no se puede cobrar en efectivo.{" "}
      <Link href="/caja" className="font-semibold underline">
        Abrir caja
      </Link>
    </p>
  );
}
