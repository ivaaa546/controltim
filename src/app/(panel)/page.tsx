import Link from "next/link";
import { Suspense } from "react";
import { exigirMiembro } from "@/modules/usuarios/infrastructure/sesion";

const modulos = [
  { nombre: "Vender", ruta: "/ventas/nueva" },
  { nombre: "Ventas", ruta: "/ventas" },
  { nombre: "Productos e inventario", ruta: "/productos" },
  { nombre: "Clientes", ruta: "/clientes" },
  { nombre: "Por cobrar", ruta: "/cobros" },
  { nombre: "Caja", ruta: "/caja" },
  { nombre: "Reportes", ruta: "/reportes", soloAdmin: true },
];

async function Modulos() {
  const { rol } = await exigirMiembro();
  const visibles = modulos.filter((modulo) => rol === "admin" || !modulo.soloAdmin);

  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {visibles.map(({ nombre, ruta }) => (
        <li key={nombre}>
          <Link
            href={ruta}
            className="block h-full rounded-lg border border-foreground/15 p-4 hover:bg-foreground/5"
          >
            <h2 className="font-medium">{nombre}</h2>
            <p className="text-sm underline">Abrir</p>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function Inicio() {
  return (
    <Suspense fallback={<p>Cargando…</p>}>
      <Modulos />
    </Suspense>
  );
}
