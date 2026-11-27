import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { verCantidad } from "@/modules/inventario/ui/formato";
import { resolverPeriodo } from "@/modules/reportes/domain/periodo";
import { resumirInventario, resumirProductos } from "@/modules/reportes/domain/reporte";
import { obtenerReporte } from "@/modules/reportes/infrastructure/consultas";
import { BotonImprimir } from "@/modules/reportes/ui/boton-imprimir";
import { Cifras, Seccion } from "@/modules/reportes/ui/secciones";
import { SelectorDePeriodo } from "@/modules/reportes/ui/selector-de-periodo";
import { exigirAdmin } from "@/modules/usuarios/infrastructure/sesion";
import { nombreDeMetodo } from "@/modules/ventas/ui/metodos";
import { deCentavos, deMilesimas } from "@/shared/decimal";
import { diaDeHoy, verDiaDeCalendario, zonaHoraria } from "@/shared/ui/fecha";

export const metadata: Metadata = { title: "Reportes · ControlTim" };

/** Filas que se muestran de cada lista. */
const LIMITE = 20;

async function Reporte({ searchParams }: Pick<PageProps<"/reportes">, "searchParams">) {
  const { negocioId, negocio } = await exigirAdmin();
  const periodo = resolverPeriodo(await searchParams, diaDeHoy());
  const reporte = await obtenerReporte(negocioId, periodo, zonaHoraria());

  const { ventas } = reporte;
  const productos = resumirProductos(reporte.productos, ventas.descuentos);
  const inventario = resumirInventario(reporte.inventario);
  const metodos = Object.entries(nombreDeMetodo).map(([metodo, nombre]) => ({
    nombre,
    monto: reporte.cobrado[metodo] ?? 0,
  }));

  return (
    <div className="flex flex-col gap-4">
      <SelectorDePeriodo periodo={periodo} />
      <header>
        {/* En pantalla el nombre ya está arriba; en papel hace falta. */}
        <p className="hidden font-semibold print:block">{negocio}</p>
        <h1 className="text-lg font-medium">
          {periodo.desde === periodo.hasta
            ? `Reporte del ${verDiaDeCalendario(periodo.desde)}`
            : `Reporte del ${verDiaDeCalendario(periodo.desde)} al ${verDiaDeCalendario(periodo.hasta)}`}
        </h1>
      </header>

      <div className="grid gap-x-8 gap-y-4 md:grid-cols-2">
        <Seccion titulo="Ventas">
          <Cifras
            filas={[
              { nombre: "Total vendido", monto: ventas.total, destacado: true },
              { nombre: "Por cobrar de estas ventas", monto: ventas.pendiente },
              ...(ventas.descuentos > 0
                ? [{ nombre: "Descuentos dados", monto: ventas.descuentos }]
                : []),
            ]}
          />
          <p className="text-sm opacity-70">
            {ventas.cantidad} {ventas.cantidad === 1 ? "venta" : "ventas"}
            {ventas.anuladas > 0 &&
              ` · Anuladas, sin contar: ${ventas.anuladas} por ${deCentavos(ventas.totalAnulado)}`}
          </p>
        </Seccion>

        <Seccion titulo="Dinero cobrado">
          <Cifras
            filas={[
              ...metodos,
              {
                nombre: "Total cobrado",
                monto: metodos.reduce((suma, m) => suma + m.monto, 0),
                destacado: true,
              },
            ]}
          />
          <p className="text-sm opacity-70">
            Lo recibido en estas fechas, con abonos de ventas anteriores. No resta gastos.
          </p>
        </Seccion>

        <Seccion titulo="Ganancia">
          <Cifras
            filas={[
              { nombre: "Total vendido", monto: productos.vendido },
              { nombre: "Costo de lo vendido", monto: productos.costo },
              { nombre: "Ganancia", monto: productos.ganancia, destacado: true },
            ]}
          />
          {productos.margen !== null && (
            <p className="text-sm opacity-70">Margen: {productos.margen}% de lo vendido.</p>
          )}
          {productos.sinCosto > 0 && (
            <p className="text-sm text-amber-700 dark:text-amber-400 print:text-foreground">
              Productos vendidos sin costo registrado: {productos.sinCosto}. La ganancia real es
              menor.
            </p>
          )}
        </Seccion>

        <Seccion titulo="Productos más vendidos">
          {productos.descuentos > 0 && (
            <p className="text-sm opacity-70">Importes y ganancias antes de los descuentos.</p>
          )}
          {productos.masVendidos.length === 0 ? (
            <p className="text-sm opacity-70">Sin ventas en estas fechas.</p>
          ) : (
            <ol className="divide-y divide-foreground/15">
              {productos.masVendidos.slice(0, LIMITE).map((p, i) => (
                <li key={i} className="flex justify-between gap-3 py-2 break-inside-avoid">
                  <div className="min-w-0">
                    <p className="break-words">{p.nombre}</p>
                    <p className="text-sm opacity-70">
                      {verCantidad(deMilesimas(p.cantidad))} {p.unidad}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-medium tabular-nums">{deCentavos(p.vendido)}</p>
                    <p className="text-sm tabular-nums opacity-70">
                      Ganancia {deCentavos(p.ganancia)}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          )}
          {productos.masVendidos.length > LIMITE && (
            <p className="text-sm opacity-70">
              Los {LIMITE} de mayor importe, de {productos.masVendidos.length} vendidos.
            </p>
          )}
        </Seccion>

        <Seccion titulo="Inventario actual">
          <Cifras
            filas={[
              { nombre: "Existencias al costo", monto: inventario.alCosto, destacado: true },
              { nombre: "A precio de venta", monto: inventario.alPrecio },
            ]}
          />
          <p className="text-sm opacity-70">Es lo que hay hoy: no cambia con las fechas.</p>
        </Seccion>

        <Seccion titulo="Productos por agotarse">
          {inventario.porAgotarse.length === 0 ? (
            <p className="text-sm opacity-70">Ninguno.</p>
          ) : (
            <ul className="divide-y divide-foreground/15">
              {inventario.porAgotarse.slice(0, LIMITE).map((p) => (
                <li key={p.id} className="break-inside-avoid">
                  <Link
                    href={`/productos/${p.id}`}
                    className="flex justify-between gap-3 py-2 hover:bg-foreground/5"
                  >
                    <span className="min-w-0 break-words">{p.nombre}</span>
                    <span className="shrink-0 tabular-nums text-amber-700 dark:text-amber-400 print:text-foreground">
                      {p.existencias <= 0
                        ? "Agotado"
                        : `${verCantidad(deMilesimas(p.existencias))} ${p.unidad}`}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {inventario.porAgotarse.length > LIMITE && (
            <p className="text-sm opacity-70">
              Se muestran {LIMITE} de {inventario.porAgotarse.length}.{" "}
              <Link href="/productos?bajos=1" className="underline print:hidden">
                Ver productos
              </Link>
            </p>
          )}
        </Seccion>
      </div>

      <BotonImprimir />
    </div>
  );
}

export default function PaginaReportes({ searchParams }: PageProps<"/reportes">) {
  return (
    <Suspense fallback={<p>Cargando…</p>}>
      <Reporte searchParams={searchParams} />
    </Suspense>
  );
}
