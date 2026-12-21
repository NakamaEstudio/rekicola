import { describe, expect, it } from "vitest";
import {
  dataCurta,
  diasEntre,
  somarMeses,
  vencimentoPadrao,
} from "./datas";
import { calcularVenda, margemDoPreco, precoSugerido } from "./preco";
import { alocarFIFO, situacaoFiado, ultimoZerado } from "./fiado";
import { situacaoCliente } from "./clientes";
import { lerEntradaRapida, statusEstoque } from "./estoque";
import { DESGASTE_CARRO, fecharDia } from "./rota";

describe("datas", () => {
  it("R22: fiado vence no dia 5 do mês seguinte", () => {
    expect(vencimentoPadrao("2026-11-20")).toBe("2026-12-05");
    expect(vencimentoPadrao("2026-12-31")).toBe("2027-01-05");
  });
  it("conta dias e soma meses", () => {
    expect(diasEntre("2026-12-05", "2026-12-17")).toBe(12);
    expect(somarMeses("2026-01-31", 1)).toBe("2026-02-28");
  });
  it("formata em pt-BR sem depender do fuso", () => {
    expect(dataCurta("2026-12-17")).toBe("qui, 17 dez");
  });
});

describe("preço e lucro", () => {
  const semNada = { forma: "dinheiro", documento: "sem_nota", taxa: 0.15 } as const;

  // O mesmo exemplo do README: se mudar aqui, mude lá.
  it("a conta inteira, na ordem da tela", () => {
    const preco = precoSugerido(10, 0.2);
    expect(preco).toBe(12);
    const r = calcularVenda([{ qtd: 10, preco, custo: 10 }], {
      forma: "cartao",
      documento: "nf",
      desconto: { tipo: "pct", valor: 10 },
      taxa: 0.15,
    });
    expect(r).toEqual({
      produtos: 120,
      desconto: 12,
      base: 108,
      imposto: 10.8, // 108 × 10%
      taxa: 17.82, // 118,80 × 15%
      total: 136.62,
      custo: 100,
      lucro: 8, // 108 − 100
      margem: 0.08,
    });
  });

  it("imposto e taxa nunca mudam o lucro nem a margem", () => {
    const itens = [{ qtd: 3, preco: 74.4, custo: 62 }];
    const formas = ["dinheiro", "pix_pf", "pix_pj", "cheque", "cartao", "boleto", "fiado"] as const;
    for (const forma of formas)
      for (const documento of ["sem_nota", "nf", "cupom"] as const) {
        const r = calcularVenda(itens, { forma, documento, taxa: 0.15 });
        expect(r.lucro).toBe(37.2);
        expect(r.margem).toBeCloseTo(0.2, 10);
        expect(r.total).toBeCloseTo(r.base + r.imposto + r.taxa, 10);
      }
  });

  it("reunião de 18/12: margem de 100% aparece como 100%, não 133%", () => {
    const r = calcularVenda([{ qtd: 1, preco: precoSugerido(10, 1), custo: 10 }], semNada);
    expect(r.margem).toBe(1);
  });

  it("R18: a taxa é somada no cartão e no boleto, igual, e em mais nenhuma", () => {
    const total = (forma: Parameters<typeof calcularVenda>[1]["forma"], taxa = 0.15) =>
      calcularVenda([{ qtd: 1, preco: 100, custo: 50 }], { forma, documento: "sem_nota", taxa }).total;
    expect(total("cartao")).toBe(115);
    expect(total("boleto")).toBe(115);
    expect(total("boleto", 0.0399)).toBe(103.99);
    for (const f of ["fiado", "pix_pj", "pix_pf", "dinheiro", "cheque"] as const) expect(total(f)).toBe(100);
  });

  it("NF e cupom somam o imposto", () => {
    const itens = [{ qtd: 1, preco: 100, custo: 50 }];
    expect(calcularVenda(itens, { ...semNada, documento: "nf" }).total).toBe(110);
    expect(calcularVenda(itens, { ...semNada, documento: "cupom" }).total).toBe(110);
  });

  it("R19: desconto em % e em R$, sem passar do valor dos produtos", () => {
    const total = (tipo: "pct" | "reais", valor: number) =>
      calcularVenda([{ qtd: 2, preco: 50, custo: 30 }], { ...semNada, desconto: { tipo, valor } }).total;
    expect(total("pct", 10)).toBe(90);
    expect(total("reais", 10)).toBe(90);
    expect(total("reais", 5)).toBe(95);
    expect(total("reais", 500)).toBe(0);
  });

  it("R15: margem do preço é o inverso do preço sugerido, e fica negativa abaixo do custo", () => {
    expect(margemDoPreco(12, 10)).toBeCloseTo(0.2, 10);
    expect(margemDoPreco(10, 12)).toBeLessThan(0);
    expect(margemDoPreco(10, 0)).toBe(0);
  });
});

describe("fiado", () => {
  const compras = [
    { id: "a", data: "2026-10-10", total: 300, vencimento: "2026-11-05" },
    { id: "b", data: "2026-11-12", total: 200, vencimento: "2026-12-05" },
  ];

  it("R31: pagamento parcial abate a compra mais antiga", () => {
    const r = alocarFIFO(compras, [{ id: "p", data: "2026-11-20", valor: 350 }]);
    expect(r.map((c) => c.aberto)).toEqual([0, 150]);
  });

  it("R32: atrasado quando passou do dia 5 sem pagar", () => {
    const s = situacaoFiado(
      compras,
      [{ id: "p", data: "2026-11-20", valor: 350 }],
      "2026-12-17",
    );
    expect(s.saldo).toBe(150);
    expect(s.status).toBe("atrasado");
    expect(s.diasAtraso).toBe(12);
  });

  it("R32: em aberto antes do vencimento", () => {
    const s = situacaoFiado(
      [{ id: "c", data: "2026-12-03", total: 80, vencimento: "2027-01-05" }],
      [],
      "2026-12-17",
    );
    expect(s.status).toBe("em_aberto");
  });

  it("R30: guarda a data do último zerado", () => {
    expect(
      ultimoZerado(compras, [
        { id: "p1", data: "2026-10-30", valor: 300 },
        { id: "p2", data: "2026-12-01", valor: 100 },
      ]),
    ).toBe("2026-10-30");
  });
});

describe("clientes", () => {
  it("R41: chamar de volta depois de 45 dias", () => {
    expect(situacaoCliente("2026-10-20", 0, "2026-12-17").chamarDeVolta).toBe(
      true,
    );
  });
  it("R40: avisa antes de inativar e inativa em 5 meses sem fiado", () => {
    expect(situacaoCliente("2026-07-30", 0, "2026-12-17").inativaEm).toBe(13);
    expect(situacaoCliente("2026-07-01", 0, "2026-12-17").inativo).toBe(true);
    expect(situacaoCliente("2026-07-01", 90, "2026-12-17").inativo).toBe(false);
  });
});

describe("estoque", () => {
  it("R46: repor, no limite e ok", () => {
    expect(statusEstoque(3, 5)).toBe("repor");
    expect(statusEstoque(6, 5)).toBe("no_limite");
    expect(statusEstoque(20, 5)).toBe("ok");
  });
  it("R13: lê quantidade x código", () => {
    expect(lerEntradaRapida("6x57")).toEqual({ qtd: 6, codigo: "57" });
    expect(lerEntradaRapida(" 12 X 3 ")).toEqual({ qtd: 12, codigo: "3" });
    expect(lerEntradaRapida("x57")).toBeNull();
  });
});

describe("fechar o dia", () => {
  it("R11: lucro líquido = lucro das vendas − custos", () => {
    const r = fecharDia(
      [
        { resultado: "comprou", vendido: 500, lucro: 180 },
        { resultado: "visitado" },
        { resultado: "a_visitar" },
      ],
      { gasolina: 90, almoco: 30, outros: 0 },
    );
    expect(r.visitados).toBe(2);
    expect(r.totalCustos).toBe(90 + DESGASTE_CARRO + 30);
    expect(r.lucroLiquido).toBe(180 - 160);
  });
});
