import { describe, expect, it } from "vitest";
import {
  abrirCaja,
  cerrarCaja,
  registrarMovimientoDeCaja,
  type NuevoMovimientoDeCaja,
} from "./caja";
import type { MovimientoDeCaja, UnidadDeCaja } from "./puertos";

const TURNO = "0198a000-0000-7000-8000-000000000001";
const CLAVE = "0198a000-0000-7000-8000-000000000002";
const OTRA_CLAVE = "0198a000-0000-7000-8000-000000000003";

/** Sin turnos al empezar; `conTurno` deja uno abierto con 100.00. */
function enMemoria({ conTurno = true } = {}) {
  type Turno = { clave: string; fondo: number; contado: number | null; esperado: number | null };
  const turnos = new Map<string, Turno>();
  if (conTurno) turnos.set(TURNO, { clave: "", fondo: 10000, contado: null, esperado: null });
  const movimientos = new Map<string, MovimientoDeCaja>();
  const notas: (string | null)[] = [];

  const unidad: UnidadDeCaja = (trabajo) =>
    trabajo({
      abrirTurno: async ({ fondo, claveIdempotencia }) => {
        const ocupada = [...turnos.values()].some(
          (t) => t.contado === null || t.clave === claveIdempotencia,
        );
        if (ocupada) return false;
        turnos.set(TURNO, { clave: claveIdempotencia, fondo, contado: null, esperado: null });
        return true;
      },
      buscarAperturaPorClave: async (clave) =>
        [...turnos.values()].find((t) => t.clave === clave) ?? null,
      bloquearTurno: async (id) => {
        const turno = turnos.get(id);
        if (!turno) return null;
        const efectivo = [...movimientos.values()].reduce(
          (suma, m) => suma + (m.tipo === "entrada" ? m.monto : -m.monto),
          turno.fondo,
        );
        return { cerrado: turno.contado !== null, contado: turno.contado, efectivo };
      },
      buscarMovimientoPorClave: async (clave) => movimientos.get(clave) ?? null,
      guardarMovimiento: async ({ claveIdempotencia, ...movimiento }) => {
        movimientos.set(claveIdempotencia, movimiento);
      },
      cerrarTurno: async (id, { contado, esperado, nota }) => {
        Object.assign(turnos.get(id)!, { contado, esperado });
        notas.push(nota);
      },
    });
  return { unidad, turnos, movimientos, notas };
}

const movimiento = (cambios: Partial<NuevoMovimientoDeCaja> = {}): NuevoMovimientoDeCaja => ({
  claveIdempotencia: CLAVE,
  turnoId: TURNO,
  tipo: "salida",
  monto: "25",
  motivo: "Compra de bolsas",
  ...cambios,
});

describe("abrirCaja", () => {
  it("abre un turno con su fondo", async () => {
    const { unidad, turnos } = enMemoria({ conTurno: false });
    await abrirCaja({ claveIdempotencia: CLAVE, fondo: "100,50" }, unidad);
    expect(turnos.get(TURNO)).toMatchObject({ fondo: 10050 });
  });

  it("admite abrir sin dinero", async () => {
    const { unidad, turnos } = enMemoria({ conTurno: false });
    await abrirCaja({ claveIdempotencia: CLAVE, fondo: "0" }, unidad);
    expect(turnos.size).toBe(1);
  });

  it("no falla al reintentar la misma apertura", async () => {
    const { unidad, turnos } = enMemoria({ conTurno: false });
    await abrirCaja({ claveIdempotencia: CLAVE, fondo: "100" }, unidad);
    await abrirCaja({ claveIdempotencia: CLAVE, fondo: "100" }, unidad);
    expect(turnos.size).toBe(1);
  });

  it("no abre una segunda caja", async () => {
    const { unidad } = enMemoria();
    await expect(
      abrirCaja({ claveIdempotencia: OTRA_CLAVE, fondo: "100" }, unidad),
    ).rejects.toThrow("ya está abierta");
  });
});

describe("registrarMovimientoDeCaja", () => {
  it("registra una salida una sola vez", async () => {
    const { unidad, movimientos } = enMemoria();
    await registrarMovimientoDeCaja(movimiento(), unidad);
    await registrarMovimientoDeCaja(movimiento(), unidad);
    expect([...movimientos.values()]).toEqual([
      { turnoId: TURNO, tipo: "salida", monto: 2500, motivo: "Compra de bolsas" },
    ]);
  });

  it("rechaza reutilizar la clave con otros datos", async () => {
    const { unidad } = enMemoria();
    await registrarMovimientoDeCaja(movimiento(), unidad);
    await expect(registrarMovimientoDeCaja(movimiento({ monto: "30" }), unidad)).rejects.toThrow(
      "otros datos",
    );
  });

  it("no deja salir más de lo que hay, contando movimientos anteriores", async () => {
    const { unidad, movimientos } = enMemoria();
    await registrarMovimientoDeCaja(movimiento({ monto: "80" }), unidad);
    await expect(
      registrarMovimientoDeCaja(
        movimiento({ claveIdempotencia: OTRA_CLAVE, monto: "20.01" }),
        unidad,
      ),
    ).rejects.toThrow("No hay tanto efectivo");
    expect(movimientos.size).toBe(1);
  });

  it.each([
    ["sin motivo", { motivo: " " }, "motivo"],
    ["por cero", { monto: "0" }, "mayor que cero"],
  ])("rechaza un movimiento %s", async (_, cambios, mensaje) => {
    const { unidad, movimientos } = enMemoria();
    await expect(registrarMovimientoDeCaja(movimiento(cambios), unidad)).rejects.toThrow(mensaje);
    expect(movimientos.size).toBe(0);
  });

  it("no registra en una caja cerrada", async () => {
    const { unidad, movimientos } = enMemoria();
    await cerrarCaja({ turnoId: TURNO, contado: "100", nota: "" }, unidad);
    await expect(registrarMovimientoDeCaja(movimiento(), unidad)).rejects.toThrow("cerró");
    expect(movimientos.size).toBe(0);
  });
});

describe("cerrarCaja", () => {
  it("guarda lo contado y lo esperado", async () => {
    const { unidad, turnos, notas } = enMemoria();
    await registrarMovimientoDeCaja(movimiento(), unidad);
    await cerrarCaja({ turnoId: TURNO, contado: "70", nota: " Faltó vuelto " }, unidad);
    expect(turnos.get(TURNO)).toMatchObject({ contado: 7000, esperado: 7500 });
    expect(notas).toEqual(["Faltó vuelto"]);
  });

  it("no cierra dos veces al reintentar, ni cambia lo contado", async () => {
    const { unidad, turnos, notas } = enMemoria();
    await cerrarCaja({ turnoId: TURNO, contado: "100", nota: "" }, unidad);
    await cerrarCaja({ turnoId: TURNO, contado: "100", nota: "" }, unidad);
    await expect(
      cerrarCaja({ turnoId: TURNO, contado: "90", nota: "" }, unidad),
    ).rejects.toThrow("otro monto");
    expect(turnos.get(TURNO)).toMatchObject({ contado: 10000 });
    expect(notas).toHaveLength(1);
  });

  it("rechaza un turno de otro negocio o inexistente", async () => {
    const { unidad } = enMemoria();
    await expect(
      cerrarCaja({ turnoId: OTRA_CLAVE, contado: "1", nota: "" }, unidad),
    ).rejects.toThrow("No se encontró");
  });
});
