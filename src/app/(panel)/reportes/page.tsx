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
import { Cargando, Encabezado } from "@/shared/ui/pagina";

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
      {/* En pantalla el nombre ya está en el menú; en papel hace falta. */}
      <p className="hidden font-semibold print:block">{negocio}</p>
      <Encabezado
        titulo={
          periodo.desde === periodo.hasta
            ? `Reporte del ${verDiaDeCalendario(periodo.desde)}`
            : `Reporte del ${verDiaDeCalendario(periodo.desde)} al ${verDiaDeCalendario(periodo.hasta)}`
        }
      >
        <BotonImprimir />
      </Encabezado>
      <SelectorDePeriodo periodo={periodo} />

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
          <p className="text-sm text-apagado">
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
          <p className="text-sm text-apagado">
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
            <p className="text-sm text-apagado">Margen: {productos.margen}% de lo vendido.</p>
          )}
          {productos.sinCosto > 0 && (
            <p className="rounded-lg bg-aviso-fondo p-2 text-sm text-aviso">
              Productos vendidos sin costo registrado: {productos.sinCosto}. La ganancia real es
              menor.
            </p>
          )}
        </Seccion>

        <Seccion titulo="Productos más vendidos">
          {productos.descuentos > 0 && (
            <p className="text-sm text-apagado">Importes y ganancias antes de los descuentos.</p>
          )}
          {productos.masVendidos.length === 0 ? (
            <p className="text-sm text-apagado">Sin ventas en estas fechas.</p>
          ) : (
            <ol className="divide-y divide-linea">
              {productos.masVendidos.slice(0, LIMITE).map((p, i) => (
                <li key={i} className="flex justify-between gap-3 py-2 break-inside-avoid">
                  <div className="min-w-0">
                    <p className="break-words">{p.nombre}</p>
                    <p className="text-sm text-apagado">
                      {verCantidad(deMilesimas(p.cantidad))} {p.unidad}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-medium tabular-nums">{deCentavos(p.vendido)}</p>
                    <p className="text-sm tabular-nums text-apagado">
                      Ganancia {deCentavos(p.ganancia)}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          )}
          {productos.masVendidos.length > LIMITE && (
            <p className="text-sm text-apagado">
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
          <p className="text-sm text-apagado">Es lo que hay hoy: no cambia con las fechas.</p>
        </Seccion>

        <Seccion titulo="Productos por agotarse">
          {inventario.porAgotarse.length === 0 ? (
            <p className="text-sm text-apagado">Ninguno.</p>
          ) : (
            <ul className="divide-y divide-linea">
              {inventario.porAgotarse.slice(0, LIMITE).map((p) => (
                <li key={p.id} className="break-inside-avoid">
                  <Link
                    href={`/productos/${p.id}`}
                    className="flex justify-between gap-3 py-2 hover:bg-resalte"
                  >
                    <span className="min-w-0 break-words">{p.nombre}</span>
                    <span className="shrink-0 font-semibold tabular-nums text-aviso">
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
            <p className="text-sm text-apagado">
              Se muestran {LIMITE} de {inventario.porAgotarse.length}.{" "}
              <Link href="/productos?bajos=1" className="font-semibold text-enlace underline print:hidden">
                Ver productos
              </Link>
            </p>
          )}
        </Seccion>
      </div>
    </div>
  );
}

export default function PaginaReportes({ searchParams }: PageProps<"/reportes">) {
  return (
    <Suspense fallback={<Cargando />}>
      <Reporte searchParams={searchParams} />
    </Suspense>
  );
}
