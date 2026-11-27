"use client";

import { clienteAuth } from "./cliente";

export function BotonSalir() {
  return (
    <button
      type="button"
      className="h-11 rounded-lg border border-foreground/25 px-4 text-sm font-medium"
      onClick={async () => {
        const { error } = await clienteAuth.signOut();
        if (error) window.alert("No se pudo cerrar la sesión. Inténtalo de nuevo.");
        // Carga completa para no conservar pantallas de la sesión cerrada.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        else window.location.assign("/ingresar");
      }}
    >
      Salir
    </button>
  );
}
