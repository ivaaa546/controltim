import type { Metadata } from "next";
import { Suspense } from "react";
import { turnoAbierto } from "@/modules/caja/infrastructure/consultas";
import { AvisoDeCajaCerrada } from "@/modules/caja/ui/aviso-cerrada";
import { exigirMiembro } from "@/modules/usuarios/infrastructure/sesion";
import { obtenerTope } from "@/modules/ventas/infrastructure/topes";
import { PuntoDeVenta } from "@/modules/ventas/ui/punto-de-venta";

export const metadata: Metadata = { title: "Vender · ControlTim" };

async function Venta() {
  const { negocioId, rol } = await exigirMiembro();
  const [caja, tope] = await Promise.all([
    turnoAbierto(negocioId),
    rol === "admin" ? null : obtenerTope(negocioId),
  ]);

  return (
    <div className="flex flex-col gap-4">
      {!caja && <AvisoDeCajaCerrada />}
      {/* La clave descarta el carrito si cambia el negocio de la sesión. */}
      <PuntoDeVenta key={negocioId} tope={tope} />
    </div>
  );
}

export default function PaginaVender() {
  return (
    <Suspense fallback={<p>Cargando…</p>}>
      <Venta />
    </Suspense>
  );
}
