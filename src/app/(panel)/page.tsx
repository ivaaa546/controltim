import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { obtenerTurno, turnoAbierto } from "@/modules/caja/infrastructure/consultas";
import { efectivoEsperado } from "@/modules/caja/domain/caja";
import { nivelDeExistencias } from "@/modules/inventario/domain/movimiento";
import { listarProductos } from "@/modules/inventario/infrastructure/repositorio";
import { verCantidad } from "@/modules/inventario/ui/formato";
import { resolverPeriodo } from "@/modules/reportes/domain/periodo";
import { resumirInventario } from "@/modules/reportes/domain/reporte";
import { obtenerReporte } from "@/modules/reportes/infrastructure/consultas";
import { exigirMiembro } from "@/modules/usuarios/infrastructure/sesion";
import { agruparPorCliente } from "@/modules/ventas/domain/cuenta";
import { listarPendientes, listarVentas } from "@/modules/ventas/infrastructure/consultas";
import { nombreDeMetodo } from "@/modules/ventas/ui/metodos";
import { aMilesimas, deCentavos, deMilesimas } from "@/shared/decimal";
import { botonPrimario, enlace, subtitulo, tarjeta } from "@/shared/ui/estilos";
import { diaDeHoy, verDiaLargo, verFecha, zonaHoraria } from "@/shared/ui/fecha";
import { Cargando, Encabezado, Insignia } from "@/shared/ui/pagina";

export const metadata: Metadata = { title: "Inicio · ControlTim" };

/** Ventas y productos por agotarse que caben en el resumen. */
const ULTIMAS = 6;
const POR_AGOTARSE = 5;

function Cifra({
  titulo,
  valor,
  detalle,
  href,
  principal,
}: {
  titulo: string;
  valor: string;
  detalle: string;
  href: string;
  principal?: boolean;
}) {
  return (
    <Link
      href={href}
      className={`flex min-w-0 flex-col gap-1 rounded-2xl border p-4 sm:p-5 ${
        principal
          ? "border-panel bg-panel text-panel-tinta"
          : "border-linea bg-superficie hover:bg-resalte"
      }`}
    >
      <span className={`text-sm font-medium ${principal ? "text-panel-apagado" : "text-apagado"}`}>
        {titulo}
      </span>
      <span className="text-2xl font-bold break-words tabular-nums sm:text-3xl">{valor}</span>
      <span className={`text-sm ${principal ? "text-panel-apagado" : "text-apagado"}`}>
        {detalle}
      </span>
    </Link>
  );
}

type Reponer = { id: string; nombre: string; agotado: boolean; cantidad: string };

/** El administrador ve las cifras del negocio; el vendedor, solo lo suyo. */
async function Resumen() {
  const quien = await exigirMiembro();
  const { negocioId, rol } = quien;
  const esAdmin = rol === "admin";
  const hoy = diaDeHoy();

  const [turno, ventas, pendientes, reporte, bajos] = await Promise.all([
    turnoAbierto(negocioId),
    listarVentas(quien),
    listarPendientes(quien),
    // Incluye costos: solo para administradores.
    esAdmin ? obtenerReporte(negocioId, resolverPeriodo({}, hoy), zonaHoraria()) : null,
    esAdmin ? null : listarProductos(negocioId, { soloBajos: true }),
  ]);
  // El vendedor cuenta la caja sin ver cuánto debería haber.
  const totales = esAdmin && turno ? await obtenerTurno(negocioId, turno.id) : null;

  const deudores = agruparPorCliente(pendientes);
  const deuda = deudores.reduce((suma, deudor) => suma + deudor.saldo, 0);
  const conSaldo = new Set(pendientes.map((venta) => venta.ventaId));
  const metodos = Object.entries(nombreDeMetodo).map(([metodo, nombre]) => ({
    nombre,
    monto: reporte?.cobrado[metodo] ?? 0,
  }));
  const cobrado = metodos.reduce((suma, m) => suma + m.monto, 0);

  const reponer: Reponer[] = reporte
    ? resumirInventario(reporte.inventario).porAgotarse.map((p) => ({
        id: p.id,
        nombre: p.nombre,
        agotado: p.existencias <= 0,
        cantidad: `${verCantidad(deMilesimas(p.existencias))} ${p.unidad}`,
      }))
    : (bajos ?? []).map((p) => ({
        id: p.id,
        nombre: p.nombre,
        agotado:
          nivelDeExistencias(aMilesimas(p.existencias), aMilesimas(p.stockMinimo)) === "agotado",
        cantidad: `${verCantidad(p.existencias)} ${p.unidad}`,
      }));

  return (
    <div className="flex flex-col gap-4">
      <Encabezado titulo="Hoy" detalle={<span className="first-letter:uppercase">{verDiaLargo(hoy)}</span>}>
        <Link href="/ventas/nueva" className={botonPrimario}>
          + Nueva venta
        </Link>
      </Encabezado>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {reporte && (
          <>
            <Cifra
              principal
              titulo="Total vendido"
              valor={deCentavos(reporte.ventas.total)}
              detalle={`${reporte.ventas.cantidad} ${reporte.ventas.cantidad === 1 ? "venta" : "ventas"}`}
              href="/reportes"
            />
            <Cifra
              titulo="Dinero cobrado"
              valor={deCentavos(cobrado)}
              detalle="Incluye abonos de ventas anteriores"
              href="/reportes"
            />
          </>
        )}
        <Cifra
          titulo={esAdmin ? "Por cobrar" : "Por cobrar de mis ventas"}
          valor={deCentavos(deuda)}
          detalle={`${deudores.length} ${deudores.length === 1 ? "cliente" : "clientes"}`}
          href="/cobros"
        />
        <Cifra
          titulo={turno ? "Caja abierta" : "Caja cerrada"}
          valor={
            totales ? deCentavos(efectivoEsperado(totales.arqueo)) : turno ? "Abierta" : "Cerrada"
          }
          detalle={
            totales
              ? "Debe haber en efectivo"
              : turno
                ? `Desde ${verFecha(turno.abiertoEn)}`
                : "Ábrela para cobrar en efectivo"
          }
          href="/caja"
        />
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section className={`${tarjeta} overflow-hidden`}>
          <div className="flex items-center justify-between gap-3 border-b border-linea px-4 py-3">
            <h2 className={subtitulo}>{esAdmin ? "Últimas ventas" : "Mis últimas ventas"}</h2>
            <Link href="/ventas" className={`${enlace} text-sm`}>
              Ver todas
            </Link>
          </div>
          {ventas.length === 0 ? (
            <p className="px-4 py-6 text-sm text-apagado">Aún no hay ventas.</p>
          ) : (
            <ul className="divide-y divide-linea">
              {ventas.slice(0, ULTIMAS).map((v) => {
                const anulada = v.estado === "anulada";
                return (
                  <li key={v.id}>
                    <Link
                      href={`/ventas/${v.id}`}
                      className="flex min-h-16 items-center gap-3 px-4 py-2 hover:bg-resalte"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">Venta #{v.numero}</span>
                        <span className="block truncate text-sm text-apagado">
                          {verFecha(v.creadoEn)} · {v.vendedor}
                        </span>
                      </span>
                      <Insignia
                        tono={anulada ? "error" : conSaldo.has(v.id) ? "aviso" : "exito"}
                      >
                        {anulada ? "Anulada" : conSaldo.has(v.id) ? "Con saldo" : "Pagada"}
                      </Insignia>
                      <span
                        className={`min-w-20 text-right font-semibold tabular-nums ${anulada ? "line-through opacity-60" : ""}`}
                      >
                        {v.total}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <div className="flex flex-col gap-4">
          {reporte && (
            <section className={`${tarjeta} flex flex-col gap-3 p-4`}>
              <h2 className={subtitulo}>Cobrado por forma de pago</h2>
              {metodos.map((m) => (
                <div key={m.nombre} className="flex flex-col gap-1">
                  <p className="flex justify-between gap-3 text-sm">
                    <span>{m.nombre}</span>
                    <span className="font-semibold tabular-nums">{deCentavos(m.monto)}</span>
                  </p>
                  <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-resalte">
                    <div
                      className="h-full rounded-full bg-enlace"
                      style={{ width: cobrado > 0 ? `${(m.monto / cobrado) * 100}%` : 0 }}
                    />
                  </div>
                </div>
              ))}
            </section>
          )}

          <section className={`${tarjeta} flex flex-col p-4`}>
            <h2 className={subtitulo}>Por agotarse</h2>
            {reponer.length === 0 ? (
              <p className="pt-2 text-sm text-apagado">Ninguno.</p>
            ) : (
              <ul className="divide-y divide-linea">
                {reponer.slice(0, POR_AGOTARSE).map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <span className="min-w-0 break-words">{p.nombre}</span>
                    <Insignia tono={p.agotado ? "error" : "aviso"}>
                      {p.agotado ? "Agotado" : p.cantidad}
                    </Insignia>
                  </li>
                ))}
              </ul>
            )}
            <Link href="/productos?bajos=1" className={`${enlace} self-start pt-2 text-sm`}>
              Ver productos
            </Link>
          </section>
        </div>
      </div>
    </div>
  );
}

export default function Inicio() {
  return (
    <Suspense fallback={<Cargando />}>
      <Resumen />
    </Suspense>
  );
}
