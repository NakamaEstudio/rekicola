import { describe, expect, it } from "vitest";
import { aconteceEm, choque, dividirEmDuas, proximaData, semanasDoMes, textoRepeticao } from "./rotas";

describe("repetição das rotas (R03)", () => {
  const quinta = { tipo: "semanal", inicio: "2026-02-05" } as const;
  const quinzenal = { tipo: "quinzenal", inicio: "2026-12-09" } as const;
  const fim = { tipo: "mensal", inicio: "2026-12-31" } as const;

  it("semanal, a cada 15 dias e mensal", () => {
    expect(aconteceEm(quinta, "2026-12-17")).toBe(true);
    expect(aconteceEm(quinta, "2026-12-18")).toBe(false);
    expect(aconteceEm(quinta, "2026-01-29")).toBe(false); // antes de começar
    expect(aconteceEm(quinzenal, "2026-12-16")).toBe(false);
    expect(proximaData(quinzenal, "2026-12-10")).toBe("2026-12-23");
  });

  it("dia 31 cai no último dia dos meses curtos e volta ao 31", () => {
    expect(proximaData(fim, "2027-02-01")).toBe("2027-02-28");
    expect(proximaData(fim, "2027-03-01")).toBe("2027-03-31");
  });

  it("texto e choque de datas", () => {
    expect([quinta, quinzenal, fim].map(textoRepeticao)).toEqual(["toda quinta", "a cada 15 dias, quarta", "todo mês, dia 31"]);
    expect(textoRepeticao({ tipo: "semanal", inicio: "2026-12-19" })).toBe("todo sábado");
    expect(choque(quinta, fim, "2026-12-17")).toBe("2026-12-31");
    expect(choque(quinta, quinzenal, "2026-12-17")).toBeUndefined();
  });

  it("calendário do mês tem todos os dias, em semanas de 7", () => {
    const s = semanasDoMes("2026-12-17");
    expect(s.flat().filter(Boolean)).toHaveLength(31);
    expect(s.every((x) => x.length === 7)).toBe(true);
    expect(s[0][2]).toBe("2026-12-01"); // terça
  });

  it("R02: dividir separa pelo mapa e não perde ninguém", () => {
    const c = [-27.1, -26.9, -27.12, -26.91, -27.15].map((lat, i) => ({ lat, lng: -48.6 + i / 1000 }));
    const [um, dois] = dividirEmDuas(c);
    expect(um.map((x) => x.lat)).toEqual([-26.9, -26.91, -27.1]);
    expect(dois.map((x) => x.lat)).toEqual([-27.12, -27.15]);
  });
});
