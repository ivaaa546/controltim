import { describe, expect, it } from "vitest";
import type { Venta } from "../domain/venta";
import type { UnidadDeTrabajo, VentaRegistrada } from "./puertos";
import {
  registrarVenta as registrar,
  type NuevaVenta,
  type Vendedor,
} from "./registrar-venta";

const PRODUCTO = "0198a000-0000-7000-8000-000000000001";
const CLIENTE = "0198a000-0000-7000-8000-000000000002";
const CLAVE = "0198a000-0000-7000-8000-000000000003";

const TURNO = "turno-1";

const admin: Vendedor = { rol: "admin" };
const vendedor: Vendedor = { rol: "vendedor" };

const registrarVenta = (datos: NuevaVenta, unidad: UnidadDeTrabajo, quien = admin) =>
  registrar(datos, quien, unidad);

function enMemoria({ caja = TURNO as string | null, tope = 0 } = {}) {
  type Guardada = { venta: Venta; registro: VentaRegistrada; turnoId: string | null };
  const guardadas = new Map<string, Guardada>();
  const unidad: UnidadDeTrabajo = (trabajo) =>
    trabajo({
      bloquearCaja: async () => caja,
      topeDeDescuento: async () => tope,
      bloquearProductos: async () => [
        { id: PRODUCTO, nombre: "Café", precio: 1250, costo: 800, existencias: 5000 },
      ],
      buscarVentaPorClave: async (clave) => guardadas.get(clave)?.registro ?? null,
      existeCliente: async (id) => id === CLIENTE,
      guardarVenta: async (venta, clave, turnoId) => {
        const numero = guardadas.size + 1;
        const registro = { id: `venta-${numero}`, numero, total: venta.total };
        guardadas.set(clave, { venta, registro, turnoId });
        return registro;
      },
    });
  return { unidad, guardadas };
}

const venta = (cambios: Partial<NuevaVenta> = {}): NuevaVenta => ({
  claveIdempotencia: CLAVE,
  items: [{ productoId: PRODUCTO, cantidad: "2" }],
  pagos: [{ metodo: "efectivo", monto: "25.00" }],
  ...cambios,
});

describe("registrarVenta", () => {
  it("calcula el total con el precio del catálogo", async () => {
    const { unidad } = enMemoria();
    await expect(registrarVenta(venta(), unidad)).resolves.toMatchObject({ total: 2500 });
  });

  it("no duplica la venta al reintentar con la misma clave", async () => {
    const { unidad, guardadas } = enMemoria();
    const primera = await registrarVenta(venta(), unidad);
    const segunda = await registrarVenta(venta(), unidad);
    expect(segunda).toEqual(primera);
    expect(guardadas.size).toBe(1);
  });

  it("suma las líneas repetidas al comprobar existencias", async () => {
    const { unidad } = enMemoria();
    const items = [
      { productoId: PRODUCTO, cantidad: "3" },
      { productoId: PRODUCTO, cantidad: "2.001" },
    ];
    await expect(registrarVenta(venta({ items }), unidad)).rejects.toThrow("existencias");
  });

  it("exige cliente en una venta al crédito", async () => {
    const { unidad } = enMemoria();
    await expect(registrarVenta(venta({ pagos: [] }), unidad)).rejects.toThrow("cliente");
  });

  it("registra el saldo pendiente de una venta al crédito", async () => {
    const { unidad, guardadas } = enMemoria();
    await registrarVenta(
      venta({ clienteId: CLIENTE, pagos: [{ metodo: "efectivo", monto: "10" }] }),
      unidad,
    );
    expect(guardadas.get(CLAVE)?.venta.saldo).toBe(1500);
  });

  it("registra al crédito sin cobrar nada", async () => {
    const { unidad, guardadas } = enMemoria();
    await registrarVenta(venta({ clienteId: CLIENTE, pagos: [] }), unidad);
    expect(guardadas.get(CLAVE)?.venta).toMatchObject({ clienteId: CLIENTE, saldo: 2500 });
  });

  it("rechaza un cliente de otro negocio o inexistente", async () => {
    const { unidad, guardadas } = enMemoria();
    const ajeno = "0198a000-0000-7000-8000-000000000009";
    await expect(registrarVenta(venta({ clienteId: ajeno }), unidad)).rejects.toThrow(
      "No se encontró el cliente",
    );
    expect(guardadas.size).toBe(0);
  });

  it("rechaza la venta si el precio cambió desde que se mostró", async () => {
    const { unidad, guardadas } = enMemoria();
    await expect(registrarVenta(venta({ totalEsperado: "24.00" }), unidad)).rejects.toThrow(
      "precio",
    );
    expect(guardadas.size).toBe(0);
  });

  it("deja el efectivo en el turno de caja abierto", async () => {
    const { unidad, guardadas } = enMemoria();
    await registrarVenta(venta(), unidad);
    expect(guardadas.get(CLAVE)?.turnoId).toBe(TURNO);
  });

  it("no cobra en efectivo con la caja cerrada", async () => {
    const { unidad, guardadas } = enMemoria({ caja: null });
    await expect(registrarVenta(venta(), unidad)).rejects.toThrow("caja está cerrada");
    expect(guardadas.size).toBe(0);
  });

  it("con la caja cerrada sí cobra con tarjeta o vende al crédito", async () => {
    const { unidad, guardadas } = enMemoria({ caja: null });
    await registrarVenta(venta({ pagos: [{ metodo: "tarjeta", monto: "25" }] }), unidad);
    await registrarVenta(
      venta({ claveIdempotencia: CLIENTE, clienteId: CLIENTE, pagos: [] }),
      unidad,
    );
    expect(guardadas.size).toBe(2);
  });

  it("cobra una venta con varias formas de pago", async () => {
    const { unidad, guardadas } = enMemoria();
    const pagos = [
      { metodo: "efectivo" as const, monto: "10" },
      { metodo: "tarjeta" as const, monto: "15" },
    ];
    await registrarVenta(venta({ pagos }), unidad);
    expect(guardadas.get(CLAVE)).toMatchObject({ turnoId: TURNO, venta: { saldo: 0 } });
  });

  it("no admite repetir una forma de pago", async () => {
    const { unidad, guardadas } = enMemoria();
    const pagos = [
      { metodo: "tarjeta" as const, monto: "10" },
      { metodo: "tarjeta" as const, monto: "15" },
    ];
    await expect(registrarVenta(venta({ pagos }), unidad)).rejects.toThrow("una sola vez");
    expect(guardadas.size).toBe(0);
  });

  const conDescuento = (valor: string, total: string): Partial<NuevaVenta> => ({
    descuento: { tipo: "porcentaje", valor, motivo: " Cliente frecuente " },
    totalEsperado: total,
    pagos: [{ metodo: "efectivo", monto: total }],
  });

  it("resta el descuento del total y guarda el motivo", async () => {
    const { unidad, guardadas } = enMemoria();
    await registrarVenta(venta(conDescuento("10", "22.50")), unidad);
    expect(guardadas.get(CLAVE)?.venta).toMatchObject({
      descuento: 250,
      motivoDescuento: "Cliente frecuente",
      total: 2250,
      saldo: 0,
    });
  });

  it("limita el descuento del vendedor al tope del negocio", async () => {
    const { unidad, guardadas } = enMemoria({ tope: 500 });
    await expect(
      registrarVenta(venta(conDescuento("10", "22.50")), unidad, vendedor),
    ).rejects.toThrow("máximo");
    expect(guardadas.size).toBe(0);

    await registrarVenta(venta(conDescuento("5", "23.75")), unidad, vendedor);
    expect(guardadas.get(CLAVE)?.venta.total).toBe(2375);
  });

  it("al reintentar no vuelve a comprobar un tope que cambió", async () => {
    const { unidad } = enMemoria({ tope: 1000 });
    const datos = venta(conDescuento("10", "22.50"));
    const primera = await registrarVenta(datos, unidad, vendedor);
    await expect(registrarVenta(datos, unidad, vendedor)).resolves.toEqual(primera);
  });

  it("rechaza un total que no corresponde al descuento", async () => {
    const { unidad } = enMemoria();
    await expect(
      registrarVenta(venta(conDescuento("10", "20.00")), unidad),
    ).rejects.toThrow("precio");
  });

  it("rechaza pagos mayores que el total", async () => {
    const { unidad } = enMemoria();
    const pagos = [{ metodo: "tarjeta" as const, monto: "25.01" }];
    await expect(registrarVenta(venta({ pagos }), unidad)).rejects.toThrow("superan");
  });
});
