"use client";

import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { aMilesimas, deCentavos } from "../../../shared/decimal";
import { Aviso, Boton } from "../../../shared/ui/formulario";
import { SelectorDeCliente, type ClienteElegido } from "../../clientes/ui/selector-de-cliente";
import { verCantidad } from "../../inventario/ui/formato";
import type { MetodoPago } from "../domain/venta";
import { accionCobrar } from "./acciones";
import {
  agregar,
  calcularCambio,
  cambiar,
  leerCantidad,
  leerDescuento,
  pagosAlVender,
  pagosCombinados,
  problema,
  sinMontos,
  subtotal,
  sumar,
  totalDelCarrito,
  type Cobrar,
  type Linea,
  type ProductoEnVenta,
} from "./carrito";
import { Descuento, sinDescuento } from "./descuento";
import { PagoCombinado } from "./pago-combinado";
import { nuevaClave } from "../../../shared/ui/clave";
import { Escaner } from "../../../shared/ui/escaner";
import { nombreDeMetodo } from "./metodos";
import { Opciones } from "../../../shared/ui/opciones";

const opcionesDeCobro: Record<Cobrar, string> = {
  todo: "Todo",
  parte: "Una parte",
  nada: "Nada",
};

const boton = "h-11 rounded-lg border border-foreground/25 text-sm font-medium";

async function buscar(texto: string, signal?: AbortSignal): Promise<ProductoEnVenta[]> {
  const respuesta = await fetch(`/api/productos?q=${encodeURIComponent(texto)}`, { signal });
  // Una sesión vencida responde con una redirección a la pantalla de ingreso.
  if (!respuesta.ok || respuesta.redirected) throw new Error("No se pudo buscar");
  return respuesta.json();
}

/** `tope`: máximo de descuento en centésimas de porcentaje; `null` si no hay límite. */
export function PuntoDeVenta({ tope }: { tope: number | null }) {
  const [texto, setTexto] = useState("");
  const [resultados, setResultados] = useState<{ de: string; lista: ProductoEnVenta[] }>();
  const [marcado, setMarcado] = useState(0);
  const [avisoBusqueda, setAvisoBusqueda] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  const [lineas, setLineas] = useState<Linea[]>([]);
  const [metodo, setMetodo] = useState<MetodoPago>("efectivo");
  const [recibido, setRecibido] = useState("");
  const [cliente, setCliente] = useState<ClienteElegido | null>(null);
  const [cobrarElegido, setCobrar] = useState<Cobrar>("todo");
  const [parte, setParte] = useState("");
  const [combinado, setCombinado] = useState(false);
  const [montos, setMontos] = useState(sinMontos);
  const [rebaja, setRebaja] = useState(sinDescuento);
  const [error, setError] = useState<string | null>(null);
  const [cobrando, setCobrando] = useState(false);
  const [incierto, setIncierto] = useState(false);
  const [vendida, setVendida] = useState<{
    id: string;
    numero: number;
    total: number;
    cambio: number;
    saldo: number;
    cliente: string | null;
  }>();

  // Identifica este cobro: si se reintenta, el servidor no lo registra dos veces.
  const clave = useRef<string | null>(null);
  const buscador = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const control = new AbortController();
    const espera = setTimeout(async () => {
      const termino = texto.trim();
      try {
        const lista = await buscar(termino, control.signal);
        setResultados({ de: termino, lista });
        setMarcado(0);
      } catch {
        if (!control.signal.aborted) setAvisoBusqueda("No se pudo buscar. Recarga la página.");
      }
    }, 250);
    return () => {
      clearTimeout(espera);
      control.abort();
    };
  }, [texto, version]);

  // En PC el cursor queda en el buscador; en celular no, para no abrir el teclado.
  useEffect(() => {
    if (!vendida && window.matchMedia("(min-width: 768px)").matches) buscador.current?.focus();
  }, [vendida]);

  // La venta se conserva al navegar, pero un error viejo (la caja cerrada) ya puede no valer.
  useLayoutEffect(() => () => setError(null), []);

  const bloqueado = cobrando || incierto;
  const sumaDeProductos = totalDelCarrito(lineas);
  const descuento = leerDescuento(sumaDeProductos, rebaja.tipo, rebaja.valor, tope);
  const total = sumaDeProductos - descuento.monto;
  // Sin cliente no hay crédito: se cobra todo.
  const cobrar = cliente ? cobrarElegido : "todo";
  const pagos = combinado
    ? pagosCombinados(cobrar, total, montos)
    : pagosAlVender(cobrar, total, parte, metodo);
  const saldo = pagos && total - pagos.reduce((suma, pago) => suma + pago.monto, 0);
  const efectivo = pagos?.find((pago) => pago.metodo === "efectivo")?.monto ?? 0;
  // Al combinar, el cambio sale de la parte en efectivo.
  const conCambio = combinado ? efectivo > 0 : cobrar === "todo" && metodo === "efectivo";
  const cambio = conCambio ? calcularCambio(combinado ? efectivo : total, recibido) : 0;
  const listo =
    lineas.length > 0 &&
    !lineas.some(problema) &&
    !descuento.problema &&
    pagos !== null &&
    cambio !== null &&
    cambio >= 0;

  function elegir(producto: ProductoEnVenta) {
    if (bloqueado) return;
    if (aMilesimas(producto.existencias) <= 0) {
      setAvisoBusqueda(`${producto.nombre} está agotado`);
      return;
    }
    setLineas((actuales) => agregar(actuales, producto));
    setError(null);
    setAvisoBusqueda(null);
    setTexto("");
    buscador.current?.focus();
  }

  /** Enter: lo usa quien escribe y también el lector de códigos. */
  async function confirmarBusqueda() {
    const termino = texto.trim();
    if (!termino || bloqueado) return;

    const vigentes = resultados?.de === termino;
    // Se limpia ya, para que el siguiente escaneo no se mezcle con este.
    setTexto("");
    setAvisoBusqueda(null);
    try {
      const lista = vigentes ? resultados.lista : await buscar(termino);
      const exacto = lista.find(
        (p) => p.codigoBarras === termino || p.codigo.toLowerCase() === termino.toLowerCase(),
      );
      // Un código de barras desconocido no debe agregar un producto parecido.
      const esCodigoDeBarras = /^\d{6,}$/.test(termino);
      const elegido = exacto ?? (esCodigoDeBarras ? undefined : lista[vigentes ? marcado : 0]);

      if (elegido) elegir(elegido);
      else {
        setAvisoBusqueda(`No se encontró "${termino}"`);
        setTexto((actual) => actual || termino);
      }
    } catch {
      setAvisoBusqueda("No se pudo buscar. Inténtalo de nuevo.");
      setTexto((actual) => actual || termino);
    }
  }

  /** Lo que lee la cámara solo agrega el producto de ese código exacto. */
  async function agregarEscaneado(codigo: string) {
    try {
      const lista = await buscar(codigo);
      const producto = lista.find(
        (p) => p.codigoBarras === codigo || p.codigo.toLowerCase() === codigo.toLowerCase(),
      );
      if (!producto) return `No hay un producto con el código ${codigo}`;
      if (aMilesimas(producto.existencias) <= 0) return `${producto.nombre} está agotado`;
      // Sin enfocar el buscador: en el celular abriría el teclado sobre la cámara.
      setLineas((actuales) => agregar(actuales, producto));
      setError(null);
      return `Agregado: ${producto.nombre}`;
    } catch {
      return "No se pudo buscar. Inténtalo de nuevo.";
    }
  }

  function vaciar() {
    clave.current = null;
    setTexto("");
    setAvisoBusqueda(null);
    setLineas([]);
    setRecibido("");
    setMetodo("efectivo");
    setCombinado(false);
    setMontos(sinMontos);
    setRebaja(sinDescuento);
    elegirCliente(null);
    setError(null);
    setIncierto(false);
    setVersion((v) => v + 1);
  }

  function elegirCliente(elegido: ClienteElegido | null) {
    setCliente(elegido);
    setCobrar("todo");
    setParte("");
    setError(null);
  }

  function combinar(activo: boolean) {
    setCombinado(activo);
    setMontos(sinMontos);
    setRecibido("");
    setError(null);
  }

  async function registrar() {
    if (!listo || pagos === null || saldo === null || cambio === null || cobrando) return;
    clave.current ??= nuevaClave();
    setCobrando(true);
    setError(null);
    try {
      const resultado = await accionCobrar({
        claveIdempotencia: clave.current,
        totalEsperado: deCentavos(total),
        descuento:
          descuento.monto > 0
            ? {
                tipo: rebaja.tipo,
                valor: rebaja.valor.trim().replace(",", "."),
                motivo: rebaja.motivo,
              }
            : undefined,
        items: lineas.map((l) => ({
          productoId: l.producto.id,
          cantidad: l.cantidad.trim().replace(",", "."),
        })),
        clienteId: cliente?.id,
        pagos: pagos.map((p) => ({ metodo: p.metodo, monto: deCentavos(p.monto) })),
      });

      if ("venta" in resultado) {
        setVendida({ ...resultado.venta, cambio, saldo, cliente: cliente?.nombre ?? null });
        vaciar();
      } else {
        setError(resultado.error);
        setIncierto(Boolean(resultado.incierto));
        setVersion((v) => v + 1);
      }
    } catch (fallo) {
      unstable_rethrow(fallo);
      setError("Se perdió la conexión al cobrar.");
      setIncierto(true);
    } finally {
      setCobrando(false);
    }
  }

  if (vendida) {
    return (
      <div role="status" className="mx-auto flex max-w-sm flex-col gap-4 py-6 text-center">
        <h1 className="text-lg font-medium">Venta #{vendida.numero} registrada</h1>
        <p className="text-3xl font-semibold tabular-nums">{deCentavos(vendida.total)}</p>
        {vendida.saldo > 0 && (
          <p className="text-xl break-words">
            {vendida.cliente} queda debiendo{" "}
            <strong className="tabular-nums">{deCentavos(vendida.saldo)}</strong>
          </p>
        )}
        {vendida.cambio > 0 && (
          <p className="text-xl">
            Cambio: <strong className="tabular-nums">{deCentavos(vendida.cambio)}</strong>
          </p>
        )}
        <Boton type="button" autoFocus onClick={() => setVendida(undefined)}>
          Nueva venta
        </Boton>
        <Link href={`/ventas/${vendida.id}`} className="py-2 font-medium underline">
          Ver comprobante
        </Link>
      </div>
    );
  }

  const lista = resultados?.lista ?? [];

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <section className="flex min-w-0 flex-col gap-2">
        <form
          onSubmit={(evento) => {
            evento.preventDefault();
            confirmarBusqueda();
          }}
        >
          <input
            ref={buscador}
            type="search"
            value={texto}
            disabled={bloqueado}
            onChange={(evento) => {
              setTexto(evento.target.value);
              setAvisoBusqueda(null);
            }}
            onKeyDown={(evento) => {
              const paso = { ArrowDown: 1, ArrowUp: -1 }[evento.key];
              if (!paso || lista.length === 0) return;
              evento.preventDefault();
              setMarcado((m) => (m + paso + lista.length) % lista.length);
            }}
            placeholder="Buscar o escanear"
            aria-label="Buscar o escanear un producto"
            enterKeyHint="search"
            autoComplete="off"
            className="h-12 w-full rounded-lg border border-foreground/25 bg-transparent px-3 text-base disabled:opacity-50"
          />
        </form>
        <Aviso error={avisoBusqueda} />
        <Escaner onCodigo={agregarEscaneado} disabled={bloqueado} />
        {/* En celular, con productos en el carrito la lista solo aparece al buscar. */}
        <ul
          className={`divide-y divide-foreground/15 md:block ${
            lineas.length > 0 && !texto ? "hidden" : ""
          }`}
        >
          {lista.map((p, indice) => {
            const agotado = aMilesimas(p.existencias) <= 0;
            return (
              <li key={p.id}>
                <button
                  type="button"
                  disabled={bloqueado || agotado}
                  onClick={() => elegir(p)}
                  className={`flex min-h-14 w-full items-center justify-between gap-3 px-2 py-2 text-left hover:bg-foreground/5 disabled:opacity-50 ${
                    texto && indice === marcado ? "bg-foreground/10" : ""
                  }`}
                >
                  <span className="min-w-0">
                    <span className="block font-medium break-words">{p.nombre}</span>
                    <span className="block text-sm opacity-70">
                      {p.codigo} ·{" "}
                      {agotado ? "Agotado" : `${verCantidad(p.existencias)} ${p.unidad}`}
                    </span>
                  </span>
                  <span className="shrink-0 font-medium tabular-nums">{p.precio}</span>
                </button>
              </li>
            );
          })}
        </ul>
        {resultados && lista.length === 0 && (
          <p className="text-sm opacity-70">
            {resultados.de ? "Sin coincidencias." : "Aún no hay productos."}
          </p>
        )}
      </section>

      <section className="flex min-w-0 flex-col gap-4" aria-label="Venta actual">
        {lineas.length === 0 ? (
          <p className="text-sm opacity-70">Agrega productos para empezar la venta.</p>
        ) : (
          <ul className="divide-y divide-foreground/15">
            {lineas.map((l) => {
              const { id, nombre, precio, unidad } = l.producto;
              const falla = problema(l);
              return (
                <li key={id} className="flex flex-col gap-2 py-3">
                  <div className="flex justify-between gap-3">
                    <p className="min-w-0 font-medium break-words">{nombre}</p>
                    <p className="shrink-0 font-medium tabular-nums">{deCentavos(subtotal(l))}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className={`${boton} w-11`}
                      disabled={bloqueado || (leerCantidad(l.cantidad) ?? 0) <= 1000}
                      onClick={() => setLineas((a) => sumar(a, id, -1))}
                      aria-label={`Restar uno de ${nombre}`}
                    >
                      −
                    </button>
                    <input
                      value={l.cantidad}
                      disabled={bloqueado}
                      onChange={(e) => setLineas((a) => cambiar(a, id, e.target.value))}
                      onFocus={(e) => e.target.select()}
                      inputMode="decimal"
                      aria-label={`Cantidad de ${nombre}`}
                      aria-invalid={Boolean(falla)}
                      className="h-11 w-16 rounded-lg border border-foreground/25 bg-transparent text-center text-base aria-invalid:border-red-600"
                    />
                    <button
                      type="button"
                      className={`${boton} w-11`}
                      disabled={bloqueado}
                      onClick={() => setLineas((a) => sumar(a, id, 1))}
                      aria-label={`Sumar uno de ${nombre}`}
                    >
                      +
                    </button>
                    <span className="min-w-0 flex-1 truncate text-sm opacity-70">
                      {unidad} × {precio}
                    </span>
                    <button
                      type="button"
                      className="h-11 px-1 text-sm underline"
                      disabled={bloqueado}
                      onClick={() => setLineas((a) => a.filter((x) => x.producto.id !== id))}
                    >
                      Quitar
                    </button>
                  </div>
                  <Aviso error={falla} />
                </li>
              );
            })}
          </ul>
        )}

        {lineas.length > 0 && (
          <>
            <SelectorDeCliente cliente={cliente} onElegir={elegirCliente} disabled={bloqueado} />

            {cliente && (
              <div className="flex flex-col gap-1">
                <p className="text-sm font-medium">¿Cuánto paga ahora?</p>
                <Opciones
                  etiqueta="Cuánto paga ahora"
                  opciones={opcionesDeCobro}
                  valor={cobrar}
                  onElegir={setCobrar}
                  disabled={bloqueado}
                />
              </div>
            )}

            {/* Sin permiso de descuento no se muestra. */}
            {tope !== 0 && (
              <Descuento
                valores={rebaja}
                onCambiar={(nuevos) => {
                  setRebaja(nuevos);
                  setError(null);
                }}
                problema={descuento.problema}
                tope={tope}
                disabled={bloqueado}
              />
            )}

            {cobrar !== "nada" && (
              <div className="flex flex-col gap-2">
                {combinado ? (
                  <PagoCombinado
                    total={total}
                    montos={montos}
                    onCambiar={(nuevos) => {
                      setMontos(nuevos);
                      setError(null);
                    }}
                    disabled={bloqueado}
                  />
                ) : (
                  <>
                    <Opciones
                      etiqueta="Forma de pago"
                      opciones={nombreDeMetodo}
                      valor={metodo}
                      onElegir={setMetodo}
                      disabled={bloqueado}
                    />
                    {cobrar === "parte" && (
                      <label className="flex flex-col gap-1 text-sm font-medium">
                        Monto que paga ahora
                        <input
                          value={parte}
                          disabled={bloqueado}
                          onChange={(e) => setParte(e.target.value)}
                          inputMode="decimal"
                          autoComplete="off"
                          className="h-12 rounded-lg border border-foreground/25 bg-transparent px-3 text-base font-normal"
                        />
                      </label>
                    )}
                  </>
                )}
                <button
                  type="button"
                  disabled={bloqueado}
                  onClick={() => combinar(!combinado)}
                  className="self-start py-2 text-sm font-medium underline disabled:opacity-50"
                >
                  {combinado ? "Pagar con una sola forma" : "Pagar con varias formas"}
                </button>
              </div>
            )}

            {conCambio && (
              <label className="flex flex-col gap-1 text-sm font-medium">
                {combinado
                  ? `Efectivo recibido por los ${deCentavos(efectivo)} (vacío si es exacto)`
                  : "Efectivo recibido (vacío si es exacto)"}
                <input
                  value={recibido}
                  disabled={bloqueado}
                  onChange={(e) => setRecibido(e.target.value)}
                  inputMode="decimal"
                  autoComplete="off"
                  className="h-12 rounded-lg border border-foreground/25 bg-transparent px-3 text-base font-normal"
                />
              </label>
            )}

            {/* Total y cobro siempre a la vista. */}
            <div className="sticky bottom-0 flex flex-col gap-2 border-t border-foreground/15 bg-background py-3">
              {/* En una línea: en el celular este bloque tapa lo que está detrás. */}
              {descuento.monto > 0 && (
                <p className="flex justify-between gap-3 text-sm">
                  <span className="tabular-nums">Subtotal {deCentavos(sumaDeProductos)}</span>
                  <span className="font-medium tabular-nums">
                    Descuento -{deCentavos(descuento.monto)}
                  </span>
                </p>
              )}
              <div className="flex items-baseline justify-between">
                <span className="font-medium">Total</span>
                <span className="text-2xl font-semibold tabular-nums">{deCentavos(total)}</span>
              </div>
              {!combinado && cobrar === "parte" && parte && pagos === null && (
                <p className="text-sm">Escribe un monto mayor que cero y hasta el total.</p>
              )}
              {combinado && cobrar !== "nada" && pagos === null && (
                <p className="text-sm">
                  {cobrar === "todo"
                    ? "Las formas de pago deben sumar el total."
                    : "Las formas de pago deben sumar más que cero y hasta el total."}
                </p>
              )}
              {cobrar !== "todo" && saldo !== null && (
                <p className="flex justify-between text-sm">
                  <span>Queda a deber</span>
                  <span className="font-medium tabular-nums">{deCentavos(saldo)}</span>
                </p>
              )}
              {conCambio && recibido && (
                <p className="flex justify-between text-sm">
                  {cambio === null ? (
                    "El monto recibido no es válido"
                  ) : (
                    <>
                      <span>{cambio < 0 ? "Falta" : "Cambio"}</span>
                      <span className="font-medium tabular-nums">
                        {deCentavos(Math.abs(cambio))}
                      </span>
                    </>
                  )}
                </p>
              )}
              <Aviso error={error} />
              {incierto && (
                <p className="text-sm">
                  Puede que la venta sí se haya guardado. Reintentar no la duplica.
                </p>
              )}
              <Boton type="button" disabled={!listo || cobrando} onClick={registrar}>
                {cobrando
                  ? "Guardando…"
                  : incierto
                    ? "Reintentar cobro"
                    : cobrar === "nada"
                      ? "Registrar al crédito"
                      : "Cobrar"}
              </Boton>
              {incierto && (
                <button
                  type="button"
                  className="py-2 text-sm underline"
                  disabled={cobrando}
                  onClick={() => {
                    if (window.confirm("Revisa primero en Ventas. ¿Vaciar esta venta?")) vaciar();
                  }}
                >
                  Ya revisé en Ventas: vaciar
                </button>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
