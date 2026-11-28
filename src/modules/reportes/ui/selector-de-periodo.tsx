import Form from "next/form";
import Link from "next/link";
import { atajos, type Periodo } from "../domain/periodo";
import { botonPrimario, campo } from "../../../shared/ui/estilos";

/** El periodo va en la dirección: se puede volver atrás, recargar o guardar el enlace. */
export function SelectorDePeriodo({ periodo }: { periodo: Periodo }) {
  return (
    <div className="flex flex-col gap-3 print:hidden">
      <nav aria-label="Periodo" className="flex flex-wrap gap-2">
        {Object.entries(atajos).map(([clave, nombre]) => (
          <Link
            key={clave}
            href={`/reportes?periodo=${clave}`}
            aria-current={periodo.clave === clave ? "page" : undefined}
            className="flex h-11 items-center rounded-xl border border-borde bg-superficie px-3 text-sm font-semibold aria-[current=page]:border-marca aria-[current=page]:bg-marca aria-[current=page]:text-sobre-marca"
          >
            {nombre}
          </Link>
        ))}
      </nav>
      {/* La clave reinicia las fechas cuando se elige un atajo. */}
      <Form
        key={`${periodo.desde}|${periodo.hasta}`}
        action="/reportes"
        className="flex items-end gap-2 sm:max-w-md"
      >
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm font-medium">
          Desde
          <input type="date" name="desde" defaultValue={periodo.desde} required className={campo} />
        </label>
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm font-medium">
          Hasta
          <input type="date" name="hasta" defaultValue={periodo.hasta} required className={campo} />
        </label>
        <button className={`${botonPrimario} shrink-0`}>
          Ver
        </button>
      </Form>
      {periodo.error && (
        <p role="alert" className="text-sm font-medium text-error">
          {periodo.error}
        </p>
      )}
    </div>
  );
}
