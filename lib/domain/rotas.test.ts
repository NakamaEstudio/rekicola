import { describe, expect, it } from "vitest";
import {
  aconteceEm, choque, comRegra, dividirEmDuas, mudarData, origemDe, proximaData, semanaDoMesDe, semanasDoMes, textoRepeticao,
  type Repeticao,
} from "./rotas";

/** As datas da rota de `de` até `ate`. */
function datas(r: Repeticao, de: string, ate: string) {
  const l: string[] = [];
  for (let d = proximaData(r, de); d && d <= ate; d = proximaData(r, proximoDia(d))) l.push(d);
  return l;
}
const proximoDia = (d: string) => new Date(Date.parse(d) + 86_400_000).toISOString().slice(0, 10);

describe("repetição das rotas (R03)", () => {
  const quinta: Repeticao = { cada: "semana", intervalo: 1, dias: [4], inicio: "2026-02-05" };
  const quinzenal: Repeticao = { cada: "semana", intervalo: 2, dias: [3], inicio: "2026-12-09" };
  const segQua: Repeticao = { cada: "semana", intervalo: 3, dias: [1, 3], inicio: "2026-12-07" };
  const sexta2: Repeticao = { cada: "mes", intervalo: 1, dias: [5], semana: 2, inicio: "2026-02-13" };
  const ultimaSexta: Repeticao = { cada: "mes", intervalo: 1, dias: [5], semana: "ultima", inicio: "2026-12-01" };

  it("toda semana e a cada 15 dias", () => {
    expect(aconteceEm(quinta, "2026-12-17")).toBe(true);
    expect(aconteceEm(quinta, "2026-12-18")).toBe(false);
    expect(aconteceEm(quinta, "2026-01-29")).toBe(false); // antes de começar
    expect(aconteceEm(quinzenal, "2026-12-16")).toBe(false);
    expect(proximaData(quinzenal, "2026-12-10")).toBe("2026-12-23");
  });

  it("mais de um dia, a cada N semanas contadas da semana de início", () => {
    expect(datas(segQua, "2026-12-01", "2027-01-31")).toEqual(["2026-12-07", "2026-12-09", "2026-12-28", "2026-12-30", "2027-01-18", "2027-01-20"]);
    // Começou na quarta: a segunda daquela semana fica de fora
    expect(datas({ ...segQua, inicio: "2026-12-09" }, "2026-12-01", "2026-12-31")).toEqual(["2026-12-09", "2026-12-28", "2026-12-30"]);
  });

  it("todo mês pela semana e pelo dia da semana, nunca pelo dia fixo", () => {
    // "Itajaí e BC, dia 9" caía no sábado 9/1; a 2ª sexta é dia 8
    expect(datas(sexta2, "2026-12-01", "2027-03-31")).toEqual(["2026-12-11", "2027-01-08", "2027-02-12", "2027-03-12"]);
    expect(datas(ultimaSexta, "2026-12-01", "2027-02-28")).toEqual(["2026-12-25", "2027-01-29", "2027-02-26"]);
    expect(datas({ ...sexta2, intervalo: 3 }, "2026-12-01", "2027-06-30")).toEqual(["2027-02-12", "2027-05-14"]);
    expect([semanaDoMesDe("2027-01-08"), semanaDoMesDe("2027-01-29")]).toEqual([2, "ultima"]);
  });

  it("fim numa data ou depois de N vezes", () => {
    const ate: Repeticao = { ...quinta, fim: { tipo: "data", ate: "2026-12-24" } };
    expect(datas(ate, "2026-12-17", "2027-01-31")).toEqual(["2026-12-17", "2026-12-24"]);
    const vezes: Repeticao = { ...segQua, fim: { tipo: "vezes", n: 3 } };
    expect(datas(vezes, "2026-12-01", "2027-12-31")).toEqual(["2026-12-07", "2026-12-09", "2026-12-28"]);
    expect(proximaData(vezes, "2026-12-29")).toBeUndefined(); // acabou: não fica procurando para sempre
  });

  it("texto em português simples", () => {
    expect([quinta, quinzenal, segQua, sexta2, ultimaSexta].map(textoRepeticao)).toEqual([
      "toda quinta", "quarta, a cada 2 semanas", "a cada 3 semanas, segunda e quarta", "2ª sexta do mês", "última sexta do mês",
    ]);
    expect(textoRepeticao({ ...quinta, dias: [6] })).toBe("todo sábado");
    expect(textoRepeticao({ ...quinta, dias: [3, 1] })).toBe("toda segunda e quarta");
    expect(textoRepeticao({ ...sexta2, dias: [6] })).toBe("2º sábado do mês");
    expect(textoRepeticao({ ...ultimaSexta, dias: [0], intervalo: 2 })).toBe("último domingo, a cada 2 meses");
    expect(textoRepeticao({ ...quinta, fim: { tipo: "vezes", n: 10 } })).toBe("toda quinta, 10 vezes");
    expect(textoRepeticao({ ...quinta, fim: { tipo: "data", ate: "2027-06-30" } })).toBe("toda quinta, até 30/06/27");
  });

  it("choque de datas", () => {
    expect(choque(quinta, { ...ultimaSexta, dias: [4] }, "2026-12-17")).toBe("2026-12-31");
    expect(choque(quinta, quinzenal, "2026-12-17")).toBeUndefined();
  });

  it("mudar só esta data, pular e voltar atrás", () => {
    // Natal cai na última sexta: passa para a quarta
    const mudada = mudarData(ultimaSexta, "2026-12-25", "2026-12-23", "so");
    expect(datas(mudada, "2026-12-01", "2027-01-31")).toEqual(["2026-12-23", "2027-01-29"]);
    expect(origemDe(mudada, "2026-12-23")).toBe("2026-12-25");
    // Mudar de novo a que já foi mudada continua sendo uma exceção só
    const outra = mudarData(mudada, "2026-12-23", "2026-12-22", "so");
    expect(outra.excecoes).toEqual([{ de: "2026-12-25", para: "2026-12-22" }]);
    expect(mudarData(outra, "2026-12-22", "2026-12-25", "so").excecoes).toBeUndefined();
    const pulada = mudarData(ultimaSexta, "2026-12-25", undefined, "so");
    expect(datas(pulada, "2026-12-01", "2027-01-31")).toEqual(["2027-01-29"]);
    expect(choque(quinta, mudada, "2026-12-17")).toBeUndefined();
  });

  it("esta e as próximas: o que vem antes fica como estava", () => {
    const r = mudarData(quinta, "2026-12-31", "2027-01-02", "proximas");
    expect(datas(r, "2026-12-17", "2027-01-17")).toEqual(["2026-12-17", "2026-12-24", "2027-01-02", "2027-01-09", "2027-01-16"]);
    expect(textoRepeticao(r)).toBe("todo sábado");
    expect(r.anteriores).toEqual([{ ...quinta, fim: { tipo: "data", ate: "2026-12-30" } }]);
    // Só o dia tocado muda quando a rota tem mais de um
    const dois = mudarData({ ...quinta, dias: [1, 4] }, "2026-12-31", "2027-01-01", "proximas");
    expect(datas(dois, "2026-12-28", "2027-01-10")).toEqual(["2026-12-28", "2027-01-01", "2027-01-04", "2027-01-08"]);
    // Data nova na outra semana: a segunda do meio do caminho continua
    const longe = mudarData({ ...quinta, dias: [1, 4] }, "2026-12-31", "2027-01-06", "proximas");
    expect(datas(longe, "2026-12-28", "2027-01-14")).toEqual(["2026-12-28", "2027-01-04", "2027-01-06", "2027-01-11", "2027-01-13"]);
    // Com "N vezes", as que já passaram saem da conta
    const vezes = mudarData({ ...quinta, inicio: "2026-12-17", fim: { tipo: "vezes", n: 4 } }, "2026-12-31", "2027-01-01", "proximas");
    expect(datas(vezes, "2026-12-01", "2027-12-31")).toEqual(["2026-12-17", "2026-12-24", "2027-01-01", "2027-01-08"]);
    // No mês, a regra nova sai da data escolhida
    expect(textoRepeticao(mudarData(sexta2, "2027-01-08", "2027-01-12", "proximas"))).toBe("2ª terça do mês");
  });

  it("todas: troca o dia na regra inteira e solta o que foi mudado à mão", () => {
    const comExcecao = mudarData(quinta, "2026-12-24", "2026-12-23", "so");
    const r = mudarData(comExcecao, "2026-12-31", "2027-01-01", "todas");
    expect(datas(r, "2026-12-17", "2027-01-08")).toEqual(["2026-12-18", "2026-12-25", "2027-01-01", "2027-01-08"]);
    expect(r.excecoes).toBeUndefined();
    expect(r.inicio).toBe("2026-02-05");
    // Rota que ainda vai começar: a segunda da primeira semana não some
    const futura = mudarData({ ...quinta, dias: [1, 4], inicio: "2027-01-04" }, "2027-01-14", "2027-01-15", "todas");
    expect(datas(futura, "2026-12-17", "2027-01-15")).toEqual(["2027-01-04", "2027-01-08", "2027-01-11", "2027-01-15"]);
    const q = mudarData(quinzenal, "2027-01-06", "2027-01-07", "todas");
    expect(datas(q, "2026-12-09", "2027-01-08")).toEqual(["2026-12-10", "2026-12-24", "2027-01-07"]);
  });

  it("formulário: o primeiro dia vira a primeira data da regra e as exceções válidas ficam", () => {
    const mudada = mudarData(quinta, "2026-12-24", "2026-12-23", "so");
    // Mesmo dia da semana: a data mudada continua
    expect(comRegra({ ...quinta, inicio: "2026-12-01" }, mudada)).toMatchObject({ inicio: "2026-12-03", excecoes: mudada.excecoes });
    // Mudou para sexta: 24/12 nem é mais dia de rota
    expect(comRegra({ ...quinta, dias: [5] }, mudada).excecoes).toBeUndefined();
    expect(comRegra({ ...sexta2, inicio: "2027-01-10" }).inicio).toBe("2027-02-12");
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
