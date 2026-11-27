import type { Metadata } from "next";
import { Suspense } from "react";
import { exigirMiembro } from "@/modules/usuarios/infrastructure/sesion";
import { PuntoDeVenta } from "@/modules/ventas/ui/punto-de-venta";

export const metadata: Metadata = { title: "Vender · ControlTim" };

async function Venta() {
  const { negocioId } = await exigirMiembro();
  // La clave descarta el carrito si cambia el negocio de la sesión.
  return <PuntoDeVenta key={negocioId} />;
}

export default function PaginaVender() {
  return (
    <Suspense fallback={<p>Cargando…</p>}>
      <Venta />
    </Suspense>
  );
}
