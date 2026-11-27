import { describe, expect, it } from "vitest";
import type { CobroDeVenta } from "../domain/anulacion";
import type { EstadoDeVenta } from "../domain/cuenta";
import { anularAbono, anularVenta, type AnulacionDeAbono, type AnulacionDeVenta } from "./anular";
import type { UnidadDeAnulacion } from "./puertos";

const VENTA = "0198a000-0000-7000-8000-000000000001";
const INICIAL = "0198a000-0000-7000-8000-000000000002";
const ABONO = "0198a000-0000-7000-8000-000000000003";
const OTRO = "0198a000-0000-7000-8000-000000000004";

/** Venta #7 de 25.00, con 10.00 recibidos al vender y un abono de 5.00. */
function enMemoria() {
  const venta = {
    numero: 7,
    estado: "completada" as EstadoDeVenta,
    total: 2500,
    cobros: [
      { id: INICIAL, monto: 1000, esAbono: false, anulado: false },
      { id: ABONO, monto: 500, esAbono: true, anulado: false },
    ] as CobroDeVenta[],
  };
  const registro = {
    motivos: [] as string[],
    revertidos: [] as { id: string; motivo: string; porVenta: boolean }[],
    devoluciones: [] as string[],
  };
  const unidad: UnidadDeAnulacion = (trabajo) =>
    trabajo({
      bloquearVenta: async (id) => (id === VENTA ? structuredClone(venta) : null),
      marcarAnulada: async (_, motivo) => {
        venta.estado = "anulada";
        registro.motivos.push(motivo);
      },
      anularCobros: async (ids, datos) => {
        for (const cobro of venta.cobros) if (ids.includes(cobro.id)) cobro.anulado = true;
        registro.revertidos.push(...ids.map((id) => ({ id, ...datos })));
      },
      devolverExistencias: async (_, nota) => {
        registro.devoluciones.push(nota);
      },
    });
  return { unidad, venta, registro };
}

const deVenta = (cambios: Partial<AnulacionDeVenta> = {}): AnulacionDeVenta => ({
  ventaId: VENTA,
  motivo: "Cobro equivocado",
  devolucionEsperada: "15.00",
  ...cambios,
});

const deAbono = (cambios: Partial<AnulacionDeAbono> = {}): AnulacionDeAbono => ({
  ventaId: VENTA,
  abonoId: ABONO,
  motivo: "Monto mal escrito",
  ...cambios,
});

describe("anularVenta", () => {
  it("guarda el motivo, revierte los cobros y devuelve las existencias", async () => {
    const { unidad, venta, registro } = enMemoria();
    await anularVenta(deVenta(), unidad);

    expect(venta.estado).toBe("anulada");
    expect(registro).toEqual({
      motivos: ["Cobro equivocado"],
      revertidos: [
        { id: INICIAL, motivo: "Cobro equivocado", porVenta: true },
        { id: ABONO, motivo: "Cobro equivocado", porVenta: true },
      ],
      devoluciones: ["Venta #7: Cobro equivocado"],
    });
  });

  it("no repite nada al reintentar", async () => {
    const { unidad, registro } = enMemoria();
    await anularVenta(deVenta(), unidad);
    await expect(anularVenta(deVenta(), unidad)).resolves.toBeUndefined();

    expect(registro.motivos).toHaveLength(1);
    expect(registro.revertidos).toHaveLength(2);
    expect(registro.devoluciones).toHaveLength(1);
  });

  it("solo devuelve lo que sigue vigente tras anular un abono", async () => {
    const { unidad, registro } = enMemoria();
    await anularAbono(deAbono(), unidad);
    await anularVenta(deVenta({ devolucionEsperada: "10.00" }), unidad);

    expect(registro.revertidos).toEqual([
      expect.objectContaining({ id: ABONO, porVenta: false }),
      expect.objectContaining({ id: INICIAL, porVenta: true }),
    ]);
  });

  it("se rechaza si los cobros cambiaron desde que se avisó la devolución", async () => {
    const { unidad, venta, registro } = enMemoria();
    await expect(
      anularVenta(deVenta({ devolucionEsperada: "10.00" }), unidad),
    ).rejects.toThrow("Cambiaron los cobros");
    expect(venta.estado).toBe("completada");
    expect(registro.devoluciones).toHaveLength(0);
  });

  it("exige un motivo", async () => {
    const { unidad, venta } = enMemoria();
    await expect(anularVenta(deVenta({ motivo: "   " }), unidad)).rejects.toThrow("motivo");
    expect(venta.estado).toBe("completada");
  });

  it("rechaza una venta de otro negocio o inexistente", async () => {
    const { unidad } = enMemoria();
    await expect(anularVenta(deVenta({ ventaId: OTRO }), unidad)).rejects.toThrow(
      "No se encontró la venta",
    );
  });
});

describe("anularAbono", () => {
  it("revierte el abono y devuelve el saldo que queda", async () => {
    const { unidad, venta, registro } = enMemoria();
    await expect(anularAbono(deAbono(), unidad)).resolves.toEqual({ saldo: 1500 });

    expect(registro.revertidos).toEqual([
      { id: ABONO, motivo: "Monto mal escrito", porVenta: false },
    ]);
    expect(venta.estado).toBe("completada");
    expect(registro.devoluciones).toHaveLength(0);
  });

  it("no lo revierte dos veces al reintentar", async () => {
    const { unidad, registro } = enMemoria();
    await anularAbono(deAbono(), unidad);
    await expect(anularAbono(deAbono(), unidad)).resolves.toEqual({ saldo: 1500 });
    expect(registro.revertidos).toHaveLength(1);
  });

  it("no hace nada si el abono ya se anuló con la venta", async () => {
    const { unidad, registro } = enMemoria();
    await anularVenta(deVenta(), unidad);
    await expect(anularAbono(deAbono(), unidad)).resolves.toEqual({ saldo: 0 });
    expect(registro.revertidos).toHaveLength(2);
  });

  it("no anula el dinero recibido al vender", async () => {
    const { unidad, registro } = enMemoria();
    await expect(anularAbono(deAbono({ abonoId: INICIAL }), unidad)).rejects.toThrow(
      "anulando la venta",
    );
    expect(registro.revertidos).toHaveLength(0);
  });

  it("rechaza un abono que no es de la venta", async () => {
    const { unidad } = enMemoria();
    await expect(anularAbono(deAbono({ abonoId: OTRO }), unidad)).rejects.toThrow(
      "No se encontró el abono",
    );
  });

  it("exige un motivo", async () => {
    const { unidad, registro } = enMemoria();
    await expect(anularAbono(deAbono({ motivo: "" }), unidad)).rejects.toThrow("motivo");
    expect(registro.revertidos).toHaveLength(0);
  });
});
