import { describe, expect, it } from "vitest";
import { feriadoEm, feriadosDoAno, pascoa, textoFeriado } from "./feriados";

describe("feriados nacionais", () => {
  it("Páscoa de cada ano", () => {
    expect([2024, 2025, 2026, 2027].map(pascoa)).toEqual(["2024-03-31", "2025-04-20", "2026-04-05", "2027-03-28"]);
  });

  it("fixos e móveis, com o facultativo marcado", () => {
    expect(feriadoEm("2026-12-25")).toEqual({ data: "2026-12-25", nome: "Natal" });
    expect(feriadoEm("2027-01-01")?.nome).toBe("Confraternização Universal");
    expect(feriadoEm("2027-03-26")?.nome).toBe("Sexta-feira Santa");
    expect(feriadoEm("2027-02-08")).toMatchObject({ nome: "Carnaval", facultativo: true });
    expect(feriadoEm("2027-02-09")?.facultativo).toBe(true);
    expect(feriadoEm("2026-06-04")).toMatchObject({ nome: "Corpus Christi", facultativo: true });
    expect(feriadoEm("2026-12-24")).toBeUndefined();
    expect(feriadosDoAno(2027).filter((f) => !f.facultativo)).toHaveLength(10);
  });

  it("texto do aviso", () => {
    expect(textoFeriado(feriadoEm("2026-12-25")!)).toBe("Feriado: Natal");
    expect(textoFeriado(feriadoEm("2027-02-09")!)).toBe("Ponto facultativo: Carnaval");
  });
});
