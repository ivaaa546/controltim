/** Iconos de línea. Son decorativos: el texto o `aria-label` dicen qué hace cada control. */

const trazos = {
  inicio: "M3 11l9-8 9 8M5 10v10h14V10",
  vender: "M3 4h2l2.5 12h11L21 7H6M9 20h.01M17 20h.01",
  ventas: "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6",
  caja: "M3 7h18v12H3zM3 11h18M7 15h3",
  productos: "M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9",
  clientes:
    "M9 11a4 4 0 100-8 4 4 0 000 8zM2 21c0-4 3-6 7-6s7 2 7 6M17 4a4 4 0 010 7M19 15c2 1 3 3 3 6",
  cobros: "M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2",
  reportes: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  usuarios: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z",
  mas: "M5 12h.01M12 12h.01M19 12h.01",
  camara: "M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3M8 9v6M11 9v6M14 9v6M17 9v6",
  quitar: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
  listo: "M5 12l5 5 9-10",
};

export type Simbolo = keyof typeof trazos;

export function Icono({ nombre, className = "size-5" }: { nombre: Simbolo; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={nombre === "mas" ? 2.4 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
    >
      <path d={trazos[nombre]} />
    </svg>
  );
}
