import Form from "next/form";
import Link from "next/link";
import { atajos, type Periodo } from "../domain/periodo";

const campo =
  "h-12 w-full min-w-0 rounded-lg border border-foreground/25 bg-transparent px-2 text-base font-normal";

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
            className="flex h-11 items-center rounded-lg border border-foreground/25 px-3 text-sm font-medium aria-[current=page]:bg-foreground aria-[current=page]:text-background"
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
        <button className="h-12 shrink-0 rounded-lg bg-foreground px-4 font-medium text-background">
          Ver
        </button>
      </Form>
      {periodo.error && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-400">
          {periodo.error}
        </p>
      )}
    </div>
  );
}
