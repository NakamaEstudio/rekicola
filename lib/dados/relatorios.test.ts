import { describe, expect, it } from "vitest";
import { fiadoDo, resumoFiado } from "./consultas";
import { redutor as redutorComIdem, type Acao, type Estado } from "./estado";
import { estadoInicial, HOJE } from "./exemplo";
import {
  chaveNF,
  filaNF,
  itensDaVenda,
  pedidosParaNF,
  sugerirItensNF,
  valoresDosItens,
} from "./fiscal";
import {
  custosDeRota,
  emAtraso,
  entradaPorForma,
  linhasDaPlanilha,
  mesDe,
  movimentacaoDoProduto,
  paraCSV,
  periodoDe,
  resumoDoPeriodo,
  serieMensal,
  topClientes,
  topProdutos,
  vendasNoPeriodo,
  vendasPorForma,
  vendasPorSemana,
} from "./relatorios";
import type { Venda } from "./tipos";

const redutor = (e: Estado, a: Acao) => redutorComIdem(e, a, "op-1");

const soma = (xs: number[]) => Math.round(xs.reduce((s, x) => s + x, 0) * 100) / 100;
const mes = mesDe(HOJE);

const comDesconto: Venda = {
  id: "v-desc",
  clienteId: "c-silva",
  data: HOJE,
  forma: "fiado",
  documento: "sem_nota",
  itens: [
    { produtoId: "pr-57", sku: "57", nome: "Cola", qtd: 2, preco: 96, custo: 62 },
    { produtoId: "pr-3", sku: "3", nome: "Fita", qtd: 5, preco: 7, custo: 4 },
    { produtoId: "pr-21", sku: "21", nome: "Spray", qtd: 1, preco: 18, custo: 9 },
  ],
  desconto: { tipo: "reais", valor: 5 },
  impostoOn: true,
  taxaOn: true,
  total: 240,
  custo: 173,
  lucro: 30,
  vencimento: "2027-01-05",
  status: "ativa",
};

describe("fiscal (G1, G2, B2)", () => {
  it("valor dos itens reparte o desconto e soma o total da venda", () => {
    const valores = valoresDosItens(comDesconto);
    expect(soma(valores)).toBe(240);
    expect(valores[0]).toBeLessThan(192);
  });

  it("a fila tem toda venda e recebimento com NF ou cupom, e nada sem nota", () => {
    const e = estadoInicial();
    const fila = filaNF(e);
    const vendasComDoc = e.vendas.filter((v) => v.status === "ativa" && v.documento !== "sem_nota");
    const pagsComDoc = e.pagamentos.filter((p) => p.documento && p.documento !== "sem_nota");
    expect(fila).toHaveLength(vendasComDoc.length + pagsComDoc.length);
    expect(fila.every((x) => x.documento === "nf" || x.documento === "cupom")).toBe(true);
    // Até novembro tudo emitido; dezembro na fila
    expect(fila.filter((x) => x.data < "2026-12-01").every((x) => x.status === "emitida")).toBe(true);
    expect(fila.filter((x) => x.data >= "2026-12-01").every((x) => x.status === "a_emitir")).toBe(true);
  });

  it("um item nunca vai para duas NFs (venda com NF + recebimento com NF)", () => {
    const e = estadoInicial();
    const chaves = filaNF(e).flatMap((x) => x.itens.map((i) => `${i.vendaId}:${i.indice}`));
    expect(new Set(chaves).size).toBe(chaves.length);
  });

  it("R35: o recebimento não oferece itens que já estão numa NF", () => {
    const e = estadoInicial();
    // Silva: pg-1 já levou o primeiro item da v-103 para a NF
    const pedidos = pedidosParaNF(e, "c-silva");
    const v103 = pedidos.find((p) => p.venda.id === "v-103");
    expect(v103?.itens.map((i) => i.indice)).toEqual([1]);
  });

  it("R35: recebimento com NF grava os itens, que saem dos próximos", () => {
    let e: Estado = redutor(estadoInicial(), { tipo: "salvar_venda", venda: comDesconto, faltou: [] });
    const pedidos = pedidosParaNF(e, "c-silva");
    const itens = pedidos.flatMap((p) => p.itens).filter((i) => i.vendaId === "v-desc");
    expect(itens).toHaveLength(3);
    e = redutor(e, {
      tipo: "receber",
      pagamento: { id: "pg-x", clienteId: "c-silva", data: HOJE, valor: 192, forma: "pix_pj", documento: "nf", itensNF: [itens[0]] },
    });
    const depois = pedidosParaNF(e, "c-silva").flatMap((p) => p.itens).filter((i) => i.vendaId === "v-desc");
    expect(depois.map((i) => i.indice)).toEqual([1, 2]);
    expect(filaNF(e).find((x) => x.chave === chaveNF("pagamento", "pg-x"))?.status).toBe("a_emitir");
  });

  it("sugestão de itens cobre o valor pago sem passar dele", () => {
    const e = redutor(estadoInicial(), { tipo: "salvar_venda", venda: { ...comDesconto, clienteId: "c-rio" }, faltou: [] });
    const pedidos = pedidosParaNF(e, "c-rio");
    const marcados = sugerirItensNF(pedidos, 200);
    const valor = soma(pedidos.flatMap((p) => p.itens).filter((i) => marcados.has(`${i.vendaId}:${i.indice}`)).map((i) => i.valor));
    expect(valor).toBeLessThanOrEqual(200);
    expect(valor).toBeGreaterThan(0);
  });

  it("R36: 'já emitida' nasce em Emitidas", () => {
    const e = redutor(estadoInicial(), {
      tipo: "receber",
      pagamento: { id: "pg-y", clienteId: "c-kraus", data: HOJE, valor: 100, forma: "cartao", documento: "cupom", nfJaEmitida: true },
    });
    expect(filaNF(e).find((x) => x.origemId === "pg-y")?.status).toBe("emitida");
  });

  it("R51: marcar emitida, dispensar e desfazer", () => {
    const e0 = estadoInicial();
    const alvo = filaNF(e0).find((x) => x.status === "a_emitir")!;
    const e1 = redutor(e0, { tipo: "marcar_nf", origem: alvo.origem, origemId: alvo.origemId, status: "emitida", numero: " 001234 ", data: HOJE });
    const marcada = filaNF(e1).find((x) => x.chave === alvo.chave)!;
    expect(marcada.status).toBe("emitida");
    expect(marcada.emissao?.numero).toBe("001234");
    const e2 = redutor(e1, { tipo: "marcar_nf", origem: alvo.origem, origemId: alvo.origemId, status: "dispensada", data: HOJE });
    expect(filaNF(e2).find((x) => x.chave === alvo.chave)?.status).toBe("dispensada");
    expect(e2.emissoes.filter((x) => x.origemId === alvo.origemId)).toHaveLength(1);
    const e3 = redutor(e2, { tipo: "desfazer_nf", origem: alvo.origem, origemId: alvo.origemId });
    expect(filaNF(e3).find((x) => x.chave === alvo.chave)?.status).toBe("a_emitir");
  });

  it("itensDaVenda numera pela posição", () => {
    expect(itensDaVenda(comDesconto).map((i) => i.indice)).toEqual([0, 1, 2]);
  });
});

describe("relatórios (E, F, H)", () => {
  it("vendido por forma soma as vendas do período", () => {
    const e = estadoInicial();
    for (const escala of ["dia", "semana", "mes", "ano"] as const) {
      const p = periodoDe(escala, HOJE);
      expect(soma(vendasPorForma(e, p).map((l) => l.valor))).toBe(resumoDoPeriodo(e, p).vendas);
    }
  });

  it("R50: recebido = vendas pagas na hora + fiado recebido = o que entrou por forma", () => {
    const e = estadoInicial();
    const r = resumoDoPeriodo(e, mes);
    expect(r.recebido).toBe(soma([r.recebidoNaVenda, r.recebidoDeFiado]));
    expect(soma(entradaPorForma(e, mes).map((l) => l.valor))).toBe(r.recebido);
    expect(r.vendas).toBe(soma([r.recebidoNaVenda, r.vendidoNoFiado]));
    expect(r.ficouEmAberto).toBeLessThanOrEqual(r.vendidoNoFiado);
  });

  it("R49: lucro líquido = lucro das vendas − custos de rota", () => {
    const e = estadoInicial();
    const r = resumoDoPeriodo(e, mes);
    expect(r.custosRota.total).toBeGreaterThan(0);
    expect(r.lucroLiquido).toBe(Math.round((r.lucroVendas - r.custosRota.total) * 100) / 100);
  });

  it("fechar o dia entra nos custos do mês; reabrir tira", () => {
    const e0 = estadoInicial();
    const antes = custosDeRota(e0, mes).total;
    const e1 = redutor(e0, { tipo: "fechar_dia", custos: { gasolina: 120, almoco: 35, outros: 0 } });
    expect(custosDeRota(e1, mes).total).toBe(antes + 120 + 40 + 35);
    const e2 = redutor(e1, { tipo: "fechar_dia", custos: { gasolina: 100, almoco: 35, outros: 0 } });
    expect(custosDeRota(e2, mes).total).toBe(antes + 100 + 40 + 35);
    const e3 = redutor(e2, { tipo: "reabrir_dia" });
    expect(custosDeRota(e3, mes).total).toBe(antes);
  });

  it("R29 e R48: venda cancelada e ajuste de estoque não contam", () => {
    const e0 = estadoInicial();
    const v = vendasNoPeriodo(e0, mes)[0];
    const e1 = redutor(e0, { tipo: "cancelar_venda", vendaId: v.id, motivo: "teste" });
    expect(resumoDoPeriodo(e1, mes).vendas).toBe(Math.round((resumoDoPeriodo(e0, mes).vendas - v.total) * 100) / 100);
    const e2 = redutor(e0, { tipo: "ajustar_estoque", produtoId: "pr-57", contado: 2, antes: estadoInicial().produtos.find((p) => p.id === "pr-57")!.estoque, motivo: "perda", data: HOJE });
    expect(resumoDoPeriodo(e2, mes)).toEqual(resumoDoPeriodo(e0, mes));
    expect(topProdutos(e2, mes)).toEqual(topProdutos(e0, mes));
  });

  it("E1 'esperando NF' bate com G1 'A emitir'", () => {
    const e = estadoInicial();
    const aEmitir = filaNF(e).filter((x) => x.status === "a_emitir");
    expect(aEmitir.length).toBeGreaterThan(0);
    expect(aEmitir.every((x) => x.data >= "2026-12-01")).toBe(true);
  });

  it("E2: em atraso são os atrasados do fiado, mais atrasado primeiro", () => {
    const e = estadoInicial();
    const lista = emAtraso(e, HOJE);
    const atrasados = resumoFiado(e, HOJE).linhas.filter((l) => l.fiado.status === "atrasado");
    expect(lista).toHaveLength(atrasados.length);
    for (let i = 1; i < lista.length; i++) expect(lista[i - 1].diasAtraso).toBeGreaterThanOrEqual(lista[i].diasAtraso);
    for (const l of lista) expect(l.saldo).toBe(fiadoDo(e, l.cliente.id, HOJE).saldo);
  });

  it("top clientes e top produtos somam as vendas", () => {
    const e = estadoInicial();
    const p = periodoDe("ano", HOJE);
    const r = resumoDoPeriodo(e, p);
    expect(soma(topClientes(e, p).map((l) => l.valor))).toBe(r.vendas);
    expect(soma(topProdutos(e, p).map((l) => l.valor))).toBe(r.vendas);
    expect(topClientes(e, p, 5)).toHaveLength(5);
  });

  it("série mensal e semanas batem com o resumo do mês", () => {
    const e = estadoInicial();
    const serie = serieMensal(e, HOJE, 6);
    expect(serie).toHaveLength(6);
    expect(serie.at(-1)?.vendido).toBe(resumoDoPeriodo(e, mes).vendas);
    expect(soma(vendasPorSemana(e, mes))).toBe(resumoDoPeriodo(e, mes).vendas);
  });

  it("H4: movimentação do produto bate com o top de produtos", () => {
    const e = estadoInicial();
    const p = periodoDe("ano", HOJE);
    const m = movimentacaoDoProduto(e, "pr-57", p);
    const linha = topProdutos(e, p).find((l) => l.produtoId === "pr-57");
    expect(m.vendido).toBe(linha?.qtd);
    expect(m.entrou).toBeGreaterThan(0);
    expect(m.clientes.reduce((s, c) => s + c.qtd, 0)).toBe(m.vendido);
  });

  it("F3: planilha tem uma linha por produto e soma as vendas", () => {
    const e = estadoInicial();
    const linhas = linhasDaPlanilha(e, mes);
    expect(linhas).toHaveLength(vendasNoPeriodo(e, mes).reduce((s, v) => s + v.itens.length, 0));
    expect(soma(linhas.map((l) => l.total))).toBe(resumoDoPeriodo(e, mes).vendas);
    const csv = paraCSV(["a", "b", "c"], [["x;y", 2, 1.5]]);
    expect(csv).toBe('a;b;c\r\n"x;y";2;1,50');
  });
});
