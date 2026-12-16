import { describe, expect, it } from "vitest";
import {
  dataCurta,
  diasEntre,
  somarMeses,
  vencimentoPadrao,
} from "./datas";
import { calcularVenda, margemItem, precoSugerido } from "./preco";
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
  it("R17: custo + margem, + imposto, + taxa", () => {
    // 10 × 1,2 × 1,1 × 1,15
    expect(precoSugerido(10)).toBe(15.18);
  });

  it("R20/R18: no cartão a taxa sai do lucro", () => {
    const r = calcularVenda([{ qtd: 1, preco: 115, custo: 50 }], {
      impostoOn: false,
      taxaOn: true,
      forma: "cartao",
    });
    expect(r.taxa).toBe(15);
    expect(r.lucro).toBe(50);
  });

  it("R18: fora do cartão a taxa vira lucro extra", () => {
    const r = calcularVenda([{ qtd: 1, preco: 115, custo: 50 }], {
      impostoOn: false,
      taxaOn: true,
      forma: "pix_pf",
    });
    expect(r.taxa).toBe(0);
    expect(r.lucro).toBe(65);
  });

  it("R19: desconto em % e em R$", () => {
    const base = { impostoOn: false, taxaOn: false, forma: "dinheiro" as const };
    const itens = [{ qtd: 2, preco: 50, custo: 30 }];
    expect(
      calcularVenda(itens, { ...base, desconto: { tipo: "pct", valor: 10 } })
        .total,
    ).toBe(90);
    expect(
      calcularVenda(itens, { ...base, desconto: { tipo: "reais", valor: 5 } })
        .total,
    ).toBe(95);
  });

  it("R15: margem negativa quando o preço fica abaixo do custo", () => {
    expect(margemItem(10, 12, false, false)).toBeLessThan(0);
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
