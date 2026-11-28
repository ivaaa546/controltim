import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { turnoAbierto } from "@/modules/caja/infrastructure/consultas";
import { AvisoDeCajaCerrada } from "@/modules/caja/ui/aviso-cerrada";
import { verCantidad } from "@/modules/inventario/ui/formato";
import { exigirMiembro } from "@/modules/usuarios/infrastructure/sesion";
import { obtenerVenta } from "@/modules/ventas/infrastructure/consultas";
import { AccionesDeComprobante } from "@/modules/ventas/ui/acciones-comprobante";
import { FormularioAbono } from "@/modules/ventas/ui/formulario-abono";
import { AnularAbono, AnularVenta } from "@/modules/ventas/ui/formulario-anulacion";
import { nombreDeMetodo } from "@/modules/ventas/ui/metodos";
import { verDia, verFecha } from "@/shared/ui/fecha";
import { botonPrimario, tarjeta } from "@/shared/ui/estilos";
import { Cargando } from "@/shared/ui/pagina";

export const metadata: Metadata = { title: "Comprobante · ControlTim" };

async function Comprobante({ params }: Pick<PageProps<"/ventas/[id]">, "params">) {
  const quien = await exigirMiembro();
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();

  const [venta, caja] = await Promise.all([
    obtenerVenta(quien, id.data),
    turnoAbierto(quien.negocioId),
  ]);
  if (!venta) notFound();

  const anulada = venta.estado === "anulada";
  const titulo = `Venta #${venta.numero}${anulada ? " (anulada)" : ""}`;
  // El saldo solo tiene sentido en ventas vigentes con cliente.
  const conSaldo = venta.clienteId !== null && !anulada;
  const puedeAnular = quien.rol === "admin" && !anulada;
  const hayDevolucion = venta.devuelto !== "0.00";
  const hayDescuento = venta.descuento !== "0.00";
  const texto = [
    quien.negocio,
    `${titulo} · ${verFecha(venta.creadoEn)}`,
    ...(venta.cliente ? [`Cliente: ${venta.cliente}`] : []),
    "",
    ...venta.items.map((i) => `${verCantidad(i.cantidad)} x ${i.nombre}: ${i.subtotal}`),
    "",
    ...(hayDescuento ? [`Subtotal: ${venta.subtotal}`, `Descuento: -${venta.descuento}`] : []),
    `Total: ${venta.total}`,
    ...(conSaldo ? [`Saldo pendiente: ${venta.saldo}`] : []),
    ...(anulada ? ["VENTA ANULADA"] : []),
    ...(hayDevolucion ? [`Devolución al cliente: ${venta.devuelto}`] : []),
    "Este comprobante no es una factura.",
  ].join("\n");

  return (
    <article
      className={`${tarjeta} mx-auto flex w-full max-w-md flex-col gap-4 p-5 print:max-w-sm print:border-0 print:p-0`}
    >
      <header className="text-center">
        <p className="font-semibold">{quien.negocio}</p>
        <h1 className="text-lg font-semibold">{titulo}</h1>
        <p className="text-sm text-apagado">
          {verFecha(venta.creadoEn)} · Atendió {venta.vendedor}
        </p>
        {venta.clienteId && (
          <p className="text-sm break-words">
            Cliente:{" "}
            <Link href={`/clientes/${venta.clienteId}`} className="font-semibold text-enlace underline print:text-tinta print:no-underline">
              {venta.cliente}
            </Link>
          </p>
        )}
      </header>

      {venta.anuladaEn && (
        <div className="rounded-xl border border-error bg-error-fondo p-3 text-center text-sm text-error">
          <p className="font-semibold">Anulada el {verFecha(venta.anuladaEn)}</p>
          {/* El motivo es interno: no sale en el comprobante impreso. */}
          <p className="break-words print:hidden">
            Por {venta.anuladaPor}: {venta.motivoAnulacion}
          </p>
        </div>
      )}

      <ul className="divide-y divide-linea border-y border-linea">
        {venta.items.map((i) => (
          <li key={i.id} className="flex justify-between gap-3 py-2">
            <div className="min-w-0">
              <p className="break-words">{i.nombre}</p>
              <p className="text-sm text-apagado">
                {verCantidad(i.cantidad)} {i.unidad} × {i.precioUnitario}
              </p>
            </div>
            <p className="shrink-0 tabular-nums">{i.subtotal}</p>
          </li>
        ))}
      </ul>

      <dl className="flex flex-col gap-1">
        {hayDescuento && (
          <>
            <div className="flex justify-between text-sm">
              <dt>Subtotal</dt>
              <dd className="tabular-nums">{venta.subtotal}</dd>
            </div>
            <div className="flex flex-wrap justify-between gap-x-3 text-sm">
              <dt>Descuento</dt>
              <dd className="tabular-nums">-{venta.descuento}</dd>
              {/* El motivo es interno: no sale en el comprobante impreso. */}
              {venta.motivoDescuento && (
                <dd className="w-full break-words text-apagado print:hidden">
                  {venta.motivoDescuento}
                </dd>
              )}
            </div>
          </>
        )}
        <div className="flex justify-between text-xl font-semibold">
          <dt>Total</dt>
          <dd className="tabular-nums">{venta.total}</dd>
        </div>
        {venta.pagos.map((p) => (
          <div key={p.id} className="flex flex-wrap justify-between gap-x-3 text-sm">
            <dt className={p.anuladoEn ? "line-through opacity-60" : undefined}>
              {nombreDeMetodo[p.metodo]}
              {/* Con crédito puede haber varios pagos: la fecha los distingue. */}
              {venta.clienteId && ` · ${verDia(p.creadoEn)}`}
            </dt>
            <dd className={`tabular-nums ${p.anuladoEn ? "line-through opacity-60" : ""}`}>
              {p.monto}
            </dd>
            {/* Los anulados con la venta ya se explican arriba. */}
            {p.anuladoEn && !p.porVenta && (
              <dd className="w-full break-words text-apagado">
                Anulado
                <span className="print:hidden">
                  {" "}
                  el {verDia(p.anuladoEn)} por {p.anuladoPor}: {p.motivoAnulacion}
                </span>
              </dd>
            )}
            {puedeAnular && p.esAbono && !p.anuladoEn && (
              <dd className="flex w-full flex-col items-end py-1 print:hidden">
                <AnularAbono
                  ventaId={venta.id}
                  abonoId={p.id}
                  monto={p.monto}
                  // El efectivo de este mismo turno se descuenta solo.
                  preguntaEfectivo={
                    p.metodo === "efectivo" && (caja === null || p.turnoId !== caja.id)
                  }
                />
              </dd>
            )}
          </div>
        ))}
        {hayDevolucion && (
          <div className="flex justify-between border-t border-linea pt-1 font-semibold">
            <dt>Devolución al cliente</dt>
            <dd className="tabular-nums">{venta.devuelto}</dd>
          </div>
        )}
        {conSaldo && (
          <div className="flex justify-between border-t border-linea pt-1 font-semibold">
            <dt>Saldo pendiente</dt>
            <dd className="tabular-nums">{venta.saldo}</dd>
          </div>
        )}
      </dl>

      <p className="text-center text-xs text-apagado">Este comprobante no es una factura.</p>

      {conSaldo && venta.saldo !== "0.00" && !caja && <AvisoDeCajaCerrada />}
      {conSaldo && <FormularioAbono key={venta.id} ventaId={venta.id} saldo={venta.saldo} />}

      <AccionesDeComprobante texto={texto} />
      <Link href="/ventas/nueva" className={`${botonPrimario} print:hidden`}>
        Nueva venta
      </Link>
      {puedeAnular && (
        <div className="flex flex-col border-t border-linea pt-4 print:hidden">
          <AnularVenta
            key={venta.id}
            ventaId={venta.id}
            devolucion={venta.cobrado}
            efectivo={venta.efectivo}
          />
        </div>
      )}
    </article>
  );
}

export default function PaginaComprobante({ params }: PageProps<"/ventas/[id]">) {
  return (
    <Suspense fallback={<Cargando />}>
      <Comprobante params={params} />
    </Suspense>
  );
}
