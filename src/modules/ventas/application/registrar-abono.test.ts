import { describe, expect, it } from "vitest";
import type { EstadoDeVenta } from "../domain/cuenta";
import type { AbonoRegistrado, UnidadDeCobro } from "./puertos";
import { registrarAbono, type Cobrador, type NuevoAbono } from "./registrar-abono";

const VENTA = "0198a000-0000-7000-8000-000000000001";
const CLAVE = "0198a000-0000-7000-8000-000000000002";
const OTRA_CLAVE = "0198a000-0000-7000-8000-000000000003";

const admin: Cobrador = { miembroId: "dueño", rol: "admin" };

/** Venta de 25.00 vendida por "ana", con 10.00 pagados al venderla. */
function enMemoria(
  estado: EstadoDeVenta = "completada",
  anulados = new Set<string>(),
  caja: { turno: string | null } = { turno: "turno-1" },
) {
  const abonos = new Map<string, AbonoRegistrado & { turnoId: string | null }>();
  const unidad: UnidadDeCobro = (trabajo) =>
    trabajo({
      bloquearVenta: async (id) =>
        id === VENTA
          ? {
              miembroId: "ana",
              estado,
              total: 2500,
              pagado: 1000 + [...abonos.values()].reduce((suma, a) => suma + a.monto, 0),
            }
          : null,
      buscarAbonoPorClave: async (clave) => {
        const abono = abonos.get(clave);
        return abono ? { ...abono, anulado: anulados.has(clave) } : null;
      },
      bloquearCaja: async () => caja.turno,
      guardarAbono: async ({ claveIdempotencia, ...abono }) => {
        abonos.set(claveIdempotencia, abono);
      },
    });
  return { unidad, abonos };
}

const abono = (cambios: Partial<NuevoAbono> = {}): NuevoAbono => ({
  claveIdempotencia: CLAVE,
  ventaId: VENTA,
  metodo: "efectivo",
  monto: "5",
  ...cambios,
});

describe("registrarAbono", () => {
  it("guarda el abono y devuelve lo que falta", async () => {
    const { unidad, abonos } = enMemoria();
    await expect(registrarAbono(abono({ monto: "5,50" }), admin, unidad)).resolves.toEqual({
      saldo: 950,
    });
    expect(abonos.get(CLAVE)).toMatchObject({ ventaId: VENTA, monto: 550 });
  });

  it("no duplica el abono al reintentar con la misma clave", async () => {
    const { unidad, abonos } = enMemoria();
    await registrarAbono(abono(), admin, unidad);
    await expect(registrarAbono(abono(), admin, unidad)).resolves.toEqual({ saldo: 1000 });
    expect(abonos.size).toBe(1);
  });

  it("responde bien al reintentar el abono que saldó la cuenta", async () => {
    const { unidad } = enMemoria();
    await registrarAbono(abono({ monto: "15" }), admin, unidad);
    await expect(registrarAbono(abono({ monto: "15" }), admin, unidad)).resolves.toEqual({
      saldo: 0,
    });
  });

  it("rechaza reutilizar la clave con otro monto", async () => {
    const { unidad, abonos } = enMemoria();
    await registrarAbono(abono(), admin, unidad);
    await expect(registrarAbono(abono({ monto: "6" }), admin, unidad)).rejects.toThrow(
      "otros datos",
    );
    expect(abonos.size).toBe(1);
  });

  it("no permite pagar más del saldo entre varios abonos", async () => {
    const { unidad, abonos } = enMemoria();
    await registrarAbono(abono({ monto: "10" }), admin, unidad);
    await expect(
      registrarAbono(abono({ claveIdempotencia: OTRA_CLAVE, monto: "5.01" }), admin, unidad),
    ).rejects.toThrow("supera el saldo");
    expect(abonos.size).toBe(1);
  });

  it("avisa al reintentar un abono que después se anuló, sin registrarlo otra vez", async () => {
    const anulados = new Set<string>();
    const { unidad, abonos } = enMemoria("completada", anulados);
    await registrarAbono(abono(), admin, unidad);
    anulados.add(CLAVE);

    await expect(registrarAbono(abono(), admin, unidad)).rejects.toThrow("se anuló");
    expect(abonos.size).toBe(1);
  });

  it("no recibe efectivo con la caja cerrada, pero sí una transferencia", async () => {
    const { unidad, abonos } = enMemoria("completada", new Set(), { turno: null });
    await expect(registrarAbono(abono(), admin, unidad)).rejects.toThrow("caja está cerrada");
    expect(abonos.size).toBe(0);

    await registrarAbono(abono({ metodo: "transferencia" }), admin, unidad);
    expect(abonos.get(CLAVE)).toMatchObject({ turnoId: null });
  });

  it("al reintentar responde bien aunque la caja ya se haya cerrado", async () => {
    const caja: { turno: string | null } = { turno: "turno-1" };
    const { unidad, abonos } = enMemoria("completada", new Set(), caja);
    await registrarAbono(abono(), admin, unidad);
    caja.turno = null;

    await expect(registrarAbono(abono(), admin, unidad)).resolves.toEqual({ saldo: 1000 });
    expect(abonos.size).toBe(1);
  });

  it("rechaza abonos a una venta anulada", async () => {
    const { unidad, abonos } = enMemoria("anulada");
    await expect(registrarAbono(abono(), admin, unidad)).rejects.toThrow("anulada");
    expect(abonos.size).toBe(0);
  });

  it("permite al vendedor cobrar sus ventas, no las ajenas", async () => {
    const { unidad, abonos } = enMemoria();
    const ajeno: Cobrador = { miembroId: "luis", rol: "vendedor" };
    await expect(registrarAbono(abono(), ajeno, unidad)).rejects.toThrow("No se encontró");
    expect(abonos.size).toBe(0);

    await registrarAbono(abono(), { miembroId: "ana", rol: "vendedor" }, unidad);
    expect(abonos.size).toBe(1);
  });

  it("rechaza una venta de otro negocio o inexistente", async () => {
    const { unidad } = enMemoria();
    await expect(
      registrarAbono(abono({ ventaId: OTRA_CLAVE }), admin, unidad),
    ).rejects.toThrow("No se encontró");
  });

  it("rechaza montos con más de dos decimales", async () => {
    const { unidad } = enMemoria();
    await expect(registrarAbono(abono({ monto: "1.005" }), admin, unidad)).rejects.toThrow(
      "2 decimales",
    );
  });
});
