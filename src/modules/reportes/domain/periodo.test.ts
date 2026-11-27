import { describe, expect, it } from "vitest";
import { resolverPeriodo } from "./periodo";

describe("periodo de un reporte", () => {
  it.each([
    ["hoy", "2026-03-01", "2026-03-01"],
    ["ayer", "2026-02-28", "2026-02-28"],
    ["semana", "2026-02-23", "2026-03-01"],
    ["mes", "2026-03-01", "2026-03-01"],
    ["mes-pasado", "2026-02-01", "2026-02-28"],
  ])("%s", (periodo, desde, hasta) => {
    expect(resolverPeriodo({ periodo }, "2026-03-01")).toEqual({ clave: periodo, desde, hasta });
  });

  it("toma diciembre como mes pasado en enero", () => {
    expect(resolverPeriodo({ periodo: "mes-pasado" }, "2027-01-15")).toMatchObject({
      desde: "2026-12-01",
      hasta: "2026-12-31",
    });
  });

  it("acepta un rango de un solo día o de varios", () => {
    const pedido = { desde: "2026-01-05", hasta: "2026-02-10" };
    expect(resolverPeriodo(pedido, "2026-03-01")).toEqual({ clave: "rango", ...pedido });
  });

  it.each([
    ["al revés", { desde: "2026-02-10", hasta: "2026-02-09" }],
    ["incompleto", { desde: "2026-02-10" }],
    ["con un día que no existe", { desde: "2026-02-30", hasta: "2026-03-01" }],
    ["con texto", { desde: "ayer", hasta: "2026-03-01" }],
    ["repetido en la dirección", { desde: ["2026-01-01", "2026-01-02"], hasta: "2026-03-01" }],
  ])("avisa si el rango está %s y muestra hoy", (_, pedido) => {
    const periodo = resolverPeriodo(pedido, "2026-03-01");
    expect(periodo).toMatchObject({ clave: "hoy", desde: "2026-03-01", hasta: "2026-03-01" });
    expect(periodo.error).toBeDefined();
  });

  it.each([undefined, "siglo", "toString"])("muestra hoy si el atajo es %s", (periodo) => {
    expect(resolverPeriodo({ periodo }, "2026-03-01")).toEqual({
      clave: "hoy",
      desde: "2026-03-01",
      hasta: "2026-03-01",
    });
  });
});
