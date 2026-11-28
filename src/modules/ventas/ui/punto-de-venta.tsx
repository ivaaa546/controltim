"use client";

import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { aMilesimas, deCentavos } from "../../../shared/decimal";
import { campo, enlace, lista, tarjeta } from "../../../shared/ui/estilos";
import { Aviso, Boton } from "../../../shared/ui/formulario";
import { Insignia, SinDatos } from "../../../shared/ui/pagina";
import { Icono } from "../../../shared/ui/simbolos";
import { nivelDeExistencias } from "../../inventario/domain/movimiento";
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

const botonDeCantidad = "size-11 text-xl disabled:opacity-40";
const franja = "flex justify-between gap-3 rounded-lg px-3 py-2 font-semibold";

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
  const [enCobro, setEnCobro] = useState(false);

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

  // Al ensanchar la ventana se ven los dos lados: ya no hay segundo paso.
  useEffect(() => {
    const ancha = window.matchMedia("(min-width: 64rem)");
    const volver = () => ancha.matches && setEnCobro(false);
    ancha.addEventListener("change", volver);
    return () => ancha.removeEventListener("change", volver);
  }, []);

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
    // Tocando la lista en el celular, enfocar abriría el teclado en cada producto.
    if (window.matchMedia("(min-width: 768px)").matches) buscador.current?.focus();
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
    setEnCobro(false);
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
      <div
        role="status"
        className={`${tarjeta} mx-auto flex w-full max-w-sm flex-col items-center gap-3 px-6 py-10 text-center`}
      >
        <span className="flex size-16 items-center justify-center rounded-full bg-exito-fondo text-exito">
          <Icono nombre="listo" className="size-8" />
        </span>
        <h2 className="text-lg font-semibold">Venta #{vendida.numero} registrada</h2>
        <p className="text-5xl font-bold tabular-nums">{deCentavos(vendida.total)}</p>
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
        <Boton type="button" autoFocus onClick={() => setVendida(undefined)} className="mt-3 w-full">
          Nueva venta
        </Boton>
        <Link href={`/ventas/${vendida.id}`} className={`${enlace} py-2`}>
          Ver comprobante
        </Link>
      </div>
    );
  }

  const encontrados = resultados?.lista ?? [];
  // En pantallas angostas el cobro es un segundo paso; sin productos no hay qué cobrar.
  const enSegundoPaso = enCobro && lineas.length > 0;

  function pasarA(cobro: boolean) {
    setEnCobro(cobro);
    window.scrollTo(0, 0);
  }

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
      <section
        aria-label="Productos"
        className={`min-w-0 flex-col gap-3 lg:flex ${enSegundoPaso ? "hidden" : "flex"}`}
      >
        <div className="flex flex-wrap items-center gap-2">
          <form
            className="min-w-0 flex-1"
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
                if (!paso || encontrados.length === 0) return;
                evento.preventDefault();
                setMarcado((m) => (m + paso + encontrados.length) % encontrados.length);
              }}
              placeholder="Buscar o escanear"
              aria-label="Buscar o escanear un producto"
              enterKeyHint="search"
              autoComplete="off"
              className={`${campo} h-13`}
            />
          </form>
          <Escaner compacto onCodigo={agregarEscaneado} disabled={bloqueado || enSegundoPaso} />
        </div>
        <Aviso error={avisoBusqueda} />

        {encontrados.length > 0 && (
          <ul className={lista}>
            {encontrados.map((p, indice) => {
              const existencias = aMilesimas(p.existencias);
              const nivel = nivelDeExistencias(existencias, aMilesimas(p.stockMinimo ?? "0"));
              const enCarrito = lineas.find((l) => l.producto.id === p.id);
              const cantidad = `${verCantidad(p.existencias)} ${p.unidad}`;
              const estado =
                nivel === "agotado" ? (
                  <Insignia tono="error">Agotado</Insignia>
                ) : nivel === "bajo" ? (
                  <Insignia tono="aviso">{cantidad} · bajo</Insignia>
                ) : (
                  <span className="text-sm text-apagado">{cantidad}</span>
                );
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    disabled={bloqueado || nivel === "agotado"}
                    onClick={() => elegir(p)}
                    className={`grid min-h-16 w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-2 text-left hover:bg-resalte disabled:opacity-60 sm:grid-cols-[minmax(0,1fr)_9rem_6rem] ${
                      enCarrito ? "bg-elegido" : ""
                    } ${texto && indice === marcado ? "ring-2 ring-elegido-borde ring-inset" : ""}`}
                  >
                    {/* En el celular, cuántas van en la venta. */}
                    <span
                      className={`flex h-8 min-w-8 items-center justify-center rounded-lg px-1 text-sm font-bold sm:hidden ${
                        enCarrito ? "bg-marca text-sobre-marca" : "bg-resalte"
                      }`}
                    >
                      {enCarrito ? enCarrito.cantidad : "+"}
                    </span>
                    <span className="min-w-0">
                      <span className="block font-medium break-words">{p.nombre}</span>
                      <span className="block font-mono text-xs text-apagado">{p.codigo}</span>
                      <span className="mt-0.5 block sm:hidden">{estado}</span>
                    </span>
                    <span className="hidden sm:block">{estado}</span>
                    <span className="text-right font-semibold tabular-nums">{p.precio}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {resultados && encontrados.length === 0 && (
          <SinDatos>{resultados.de ? "Sin coincidencias." : "Aún no hay productos."}</SinDatos>
        )}

        {lineas.length > 0 && (
          <div className="sticky bottom-(--barra) z-10 bg-fondo py-2 lg:hidden">
            <button
              type="button"
              onClick={() => pasarA(true)}
              className="flex h-14 w-full items-center justify-between gap-3 rounded-xl bg-marca px-5 font-semibold text-sobre-marca"
            >
              <span>
                Cobrar {lineas.length} {lineas.length === 1 ? "producto" : "productos"}
              </span>
              <span className="text-xl tabular-nums">{deCentavos(total)} →</span>
            </button>
          </div>
        )}
      </section>

      <section
        aria-label="Venta actual"
        className={`${tarjeta} min-w-0 flex-col lg:flex ${enSegundoPaso ? "flex" : "hidden"}`}
      >
        {lineas.length === 0 ? (
          <p className="px-6 py-12 text-center text-sm text-apagado">
            Agrega productos para empezar la venta.
          </p>
        ) : (
          <>
            <button
              type="button"
              onClick={() => pasarA(false)}
              className={`${enlace} min-h-11 self-start px-4 lg:hidden`}
            >
              ← Seguir agregando
            </button>
            <ul className="divide-y divide-linea border-b border-linea">
              {lineas.map((l) => {
                const { id, nombre, precio, unidad } = l.producto;
                const falla = problema(l);
                return (
                  <li key={id} className="flex flex-col gap-2 px-4 py-3">
                    <div className="flex justify-between gap-3">
                      <p className="min-w-0 font-medium break-words">{nombre}</p>
                      <p className="shrink-0 font-semibold tabular-nums">
                        {deCentavos(subtotal(l))}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center rounded-xl border border-borde">
                        <button
                          type="button"
                          className={botonDeCantidad}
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
                          className="h-11 w-14 bg-transparent text-center text-base font-semibold aria-invalid:text-error"
                        />
                        <button
                          type="button"
                          className={botonDeCantidad}
                          disabled={bloqueado}
                          onClick={() => setLineas((a) => sumar(a, id, 1))}
                          aria-label={`Sumar uno de ${nombre}`}
                        >
                          +
                        </button>
                      </div>
                      <span className="min-w-0 flex-1 truncate text-sm text-apagado">
                        {unidad} × {precio}
                      </span>
                      <button
                        type="button"
                        className="flex size-11 shrink-0 items-center justify-center rounded-xl text-apagado hover:bg-resalte disabled:opacity-50"
                        disabled={bloqueado}
                        onClick={() => setLineas((a) => a.filter((x) => x.producto.id !== id))}
                        aria-label={`Quitar ${nombre}`}
                        title="Quitar"
                      >
                        <Icono nombre="quitar" />
                      </button>
                    </div>
                    <Aviso error={falla} />
                  </li>
                );
              })}
            </ul>

            <div className="flex flex-col gap-3 p-4">
              <SelectorDeCliente cliente={cliente} onElegir={elegirCliente} disabled={bloqueado} />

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

              {cliente && (
                <div className="flex flex-col gap-1">
                  <p className="text-sm font-medium">¿Cuánto paga ahora?</p>
                  <Opciones
                    etiqueta="Cuánto paga ahora"
                    opciones={opcionesDeCobro}
                    valor={cobrar}
                    onElegir={setCobrar}
                    disabled={bloqueado}
                    variante="segmentos"
                  />
                </div>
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
                            className={campo}
                          />
                        </label>
                      )}
                    </>
                  )}
                  <button
                    type="button"
                    disabled={bloqueado}
                    onClick={() => combinar(!combinado)}
                    className={`${enlace} min-h-11 self-start text-sm disabled:opacity-50`}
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
                    className={campo}
                  />
                </label>
              )}
            </div>

            {/* Total y cobro siempre a la vista. */}
            <div className="sticky bottom-(--barra) flex flex-col gap-2 rounded-b-2xl border-t border-linea bg-superficie p-4">
              {/* En una línea: en el celular este bloque tapa lo que está detrás. */}
              {descuento.monto > 0 && (
                <p className="flex justify-between gap-3 text-sm text-apagado">
                  <span className="tabular-nums">Subtotal {deCentavos(sumaDeProductos)}</span>
                  <span className="font-medium tabular-nums">
                    Descuento -{deCentavos(descuento.monto)}
                  </span>
                </p>
              )}
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-semibold">Total</span>
                <span className="text-4xl font-bold tracking-tight tabular-nums">
                  {deCentavos(total)}
                </span>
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
                <p className={`${franja} bg-aviso-fondo text-aviso`}>
                  <span>Queda a deber</span>
                  <span className="tabular-nums">{deCentavos(saldo)}</span>
                </p>
              )}
              {conCambio && recibido && (
                <p
                  className={`${franja} ${
                    cambio === null || cambio < 0
                      ? "bg-error-fondo text-error"
                      : "bg-exito-fondo text-exito"
                  }`}
                >
                  {cambio === null ? (
                    "El monto recibido no es válido"
                  ) : (
                    <>
                      <span>{cambio < 0 ? "Falta" : "Cambio"}</span>
                      <span className="tabular-nums">{deCentavos(Math.abs(cambio))}</span>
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
              <Boton
                type="button"
                disabled={!listo || cobrando}
                onClick={registrar}
                className="min-h-14 text-lg"
              >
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
