import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { verCantidad } from "@/modules/inventario/ui/formato";
import { exigirMiembro } from "@/modules/usuarios/infrastructure/sesion";
import { obtenerVenta } from "@/modules/ventas/infrastructure/consultas";
import { AccionesDeComprobante } from "@/modules/ventas/ui/acciones-comprobante";
import { FormularioAbono } from "@/modules/ventas/ui/formulario-abono";
import { nombreDeMetodo } from "@/modules/ventas/ui/metodos";
import { verDia, verFecha } from "@/shared/ui/fecha";

export const metadata: Metadata = { title: "Comprobante · ControlTim" };

async function Comprobante({ params }: Pick<PageProps<"/ventas/[id]">, "params">) {
  const quien = await exigirMiembro();
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();

  const venta = await obtenerVenta(quien, id.data);
  if (!venta) notFound();

  const titulo = `Venta #${venta.numero}${venta.estado === "anulada" ? " (anulada)" : ""}`;
  // El saldo solo tiene sentido en ventas vigentes con cliente.
  const conSaldo = venta.clienteId !== null && venta.estado === "completada";
  const texto = [
    quien.negocio,
    `${titulo} · ${verFecha(venta.creadoEn)}`,
    ...(venta.cliente ? [`Cliente: ${venta.cliente}`] : []),
    "",
    ...venta.items.map((i) => `${verCantidad(i.cantidad)} x ${i.nombre}: ${i.subtotal}`),
    "",
    `Total: ${venta.total}`,
    ...(conSaldo ? [`Saldo pendiente: ${venta.saldo}`] : []),
    "Este comprobante no es una factura.",
  ].join("\n");

  return (
    <article className="mx-auto flex max-w-sm flex-col gap-4">
      <header className="text-center">
        <p className="font-semibold">{quien.negocio}</p>
        <h1 className="font-medium">{titulo}</h1>
        <p className="text-sm opacity-70">
          {verFecha(venta.creadoEn)} · Atendió {venta.vendedor}
        </p>
        {venta.clienteId && (
          <p className="text-sm break-words">
            Cliente:{" "}
            <Link href={`/clientes/${venta.clienteId}`} className="underline print:no-underline">
              {venta.cliente}
            </Link>
          </p>
        )}
      </header>

      <ul className="divide-y divide-foreground/15 border-y border-foreground/15">
        {venta.items.map((i) => (
          <li key={i.id} className="flex justify-between gap-3 py-2">
            <div className="min-w-0">
              <p className="break-words">{i.nombre}</p>
              <p className="text-sm opacity-70">
                {verCantidad(i.cantidad)} {i.unidad} × {i.precioUnitario}
              </p>
            </div>
            <p className="shrink-0 tabular-nums">{i.subtotal}</p>
          </li>
        ))}
      </ul>

      <dl className="flex flex-col gap-1">
        <div className="flex justify-between text-xl font-semibold">
          <dt>Total</dt>
          <dd className="tabular-nums">{venta.total}</dd>
        </div>
        {venta.pagos.map((p) => (
          <div key={p.id} className="flex justify-between gap-3 text-sm">
            <dt>
              {nombreDeMetodo[p.metodo]}
              {/* Con crédito puede haber varios pagos: la fecha los distingue. */}
              {venta.clienteId && ` · ${verDia(p.creadoEn)}`}
            </dt>
            <dd className="tabular-nums">{p.monto}</dd>
          </div>
        ))}
        {conSaldo && (
          <div className="flex justify-between border-t border-foreground/15 pt-1 font-semibold">
            <dt>Saldo pendiente</dt>
            <dd className="tabular-nums">{venta.saldo}</dd>
          </div>
        )}
      </dl>

      <p className="text-center text-xs opacity-70">Este comprobante no es una factura.</p>

      {conSaldo && <FormularioAbono key={venta.id} ventaId={venta.id} saldo={venta.saldo} />}

      <AccionesDeComprobante texto={texto} />
      <Link href="/ventas/nueva" className="py-2 text-center font-medium underline print:hidden">
        Nueva venta
      </Link>
    </article>
  );
}

export default function PaginaComprobante({ params }: PageProps<"/ventas/[id]">) {
  return (
    <Suspense fallback={<p>Cargando…</p>}>
      <Comprobante params={params} />
    </Suspense>
  );
}
