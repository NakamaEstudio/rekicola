// Notas fiscais: o que entra na fila da contadora (G1), o que ela já
// emitiu (G2) e quais itens de pedidos em aberto ainda podem ir para a NF
// de um recebimento (B2, R35). Funções puras: no Supabase viram views.
//
// Regra da fila (R23, R24, R35, R36, R51), decidida uma vez aqui:
// - Entra toda venda ativa com documento "nf" ou "cupom", qualquer que seja
//   a forma de pagamento (o documento é escolhido na venda, R23).
// - Entra todo recebimento de fiado com documento "nf" ou "cupom". Se o
//   Renato marcou "a NF deste valor já foi emitida" (R36), ele já nasce em
//   "Emitidas".
// - Um item só vai para uma NF: venda fiado que já saiu com NF não oferece
//   os itens de novo no recebimento, e item escolhido num recebimento sai
//   da lista dos próximos.
// - O valor de cada item já vem com o desconto, o imposto e a taxa da venda
//   repartidos, para a NF bater com o que o cliente pagou.
import { arredondar } from "../domain/preco";
import type { DataISO } from "../domain/datas";
import type { FormaPagamento } from "../domain/preco";
import { alocarFIFO } from "../domain/fiado";
import { pagamentosDo } from "./consultas";
import type { Estado } from "./estado";
import type { DocumentoFiscal, EmissaoNF, ItemNF, Venda } from "./tipos";

/** Valor de cada item com desconto, imposto e taxa repartidos pelo peso do item. */
export function valoresDosItens(v: Venda): number[] {
  const brutos = v.itens.map((i) => i.qtd * i.preco);
  const subtotal = brutos.reduce((s, x) => s + x, 0);
  if (subtotal <= 0) return brutos.map(() => 0);
  const fator = v.total / subtotal;
  const valores = brutos.map((b) => arredondar(b * fator));
  // O arredondamento não pode deixar a soma diferente do total da venda
  const diferenca = arredondar(v.total - valores.reduce((s, x) => s + x, 0));
  if (diferenca !== 0 && valores.length > 0) {
    const maior = brutos.indexOf(Math.max(...brutos));
    valores[maior] = arredondar(valores[maior] + diferenca);
  }
  return valores;
}

export function itensDaVenda(v: Venda): ItemNF[] {
  const valores = valoresDosItens(v);
  return v.itens.map((i, indice) => ({
    vendaId: v.id,
    indice,
    sku: i.sku,
    nome: i.nome,
    qtd: i.qtd,
    valor: valores[indice],
  }));
}

export type StatusNF = "a_emitir" | "emitida" | "dispensada";

export type EntradaNF = {
  /** "venda:v-1" ou "pagamento:pg-1". */
  chave: string;
  origem: "venda" | "pagamento";
  origemId: string;
  clienteId: string;
  data: DataISO;
  forma: FormaPagamento;
  documento: Exclude<DocumentoFiscal, "sem_nota">;
  /** Quanto entrou (total da venda ou valor recebido). */
  valor: number;
  /** Produtos da nota: os da venda ou os escolhidos no recebimento. */
  itens: ItemNF[];
  obsContadora?: string;
  status: StatusNF;
  emissao?: EmissaoNF;
};

export function chaveNF(origem: "venda" | "pagamento", id: string) {
  return `${origem}:${id}`;
}

/** G1: todas as vendas e recebimentos que pedem NF ou cupom, mais novos primeiro. */
export function filaNF(e: Estado): EntradaNF[] {
  const emissoes = new Map(e.emissoes.map((x) => [chaveNF(x.origem, x.origemId), x]));
  const entradas: EntradaNF[] = [];

  for (const v of e.vendas) {
    if (v.status !== "ativa" || v.documento === "sem_nota") continue;
    const chave = chaveNF("venda", v.id);
    const emissao = emissoes.get(chave);
    entradas.push({
      chave,
      origem: "venda",
      origemId: v.id,
      clienteId: v.clienteId,
      data: v.data,
      forma: v.forma,
      documento: v.documento,
      valor: v.total,
      itens: itensDaVenda(v),
      obsContadora: v.obsContadora,
      status: emissao?.status ?? "a_emitir",
      emissao,
    });
  }

  for (const p of e.pagamentos) {
    if (!p.documento || p.documento === "sem_nota") continue;
    const chave = chaveNF("pagamento", p.id);
    const emissao = emissoes.get(chave);
    entradas.push({
      chave,
      origem: "pagamento",
      origemId: p.id,
      clienteId: p.clienteId,
      data: p.data,
      forma: p.forma,
      documento: p.documento,
      // O que passou da dívida virou crédito e não entra nesta NF
      valor: arredondar(p.valor - (p.credito ?? 0)),
      itens: p.itensNF ?? [],
      obsContadora: p.obsContadora,
      status: emissao?.status ?? (p.nfJaEmitida ? "emitida" : "a_emitir"),
      emissao,
    });
  }

  return entradas.sort((a, b) =>
    a.data === b.data ? b.chave.localeCompare(a.chave) : b.data.localeCompare(a.data),
  );
}

export function filaNoPeriodo(e: Estado, de: DataISO, ate: DataISO) {
  return filaNF(e).filter((x) => x.data >= de && x.data <= ate);
}

/** Chaves "venda:indice" de itens que já estão em alguma NF. */
function itensJaEmNF(e: Estado) {
  const usados = new Set<string>();
  for (const v of e.vendas) {
    if (v.status === "ativa" && v.documento !== "sem_nota") {
      v.itens.forEach((_, i) => usados.add(`${v.id}:${i}`));
    }
  }
  for (const p of e.pagamentos) {
    for (const i of p.itensNF ?? []) usados.add(`${i.vendaId}:${i.indice}`);
  }
  return usados;
}

/** Se a compra saiu com nota: na venda, ou depois, num recebimento do fiado. */
export function notaDaVenda(e: Estado, v: Venda): "com" | "parte" | "sem" {
  if (v.documento !== "sem_nota") return "com";
  const usados = itensJaEmNF(e);
  const n = v.itens.filter((_, i) => usados.has(`${v.id}:${i}`)).length;
  return n === 0 ? "sem" : n === v.itens.length ? "com" : "parte";
}

export type PedidoParaNF = {
  venda: Venda;
  /** Quanto do pedido ainda está em aberto (FIFO, R31). */
  aberto: number;
  /** Itens que ainda não foram para nenhuma NF. */
  itens: ItemNF[];
};

/**
 * B2 (R35): pedidos fiado em aberto do cliente, do mais antigo para o mais
 * novo, só com os itens que ainda podem entrar numa NF.
 */
export function pedidosParaNF(e: Estado, clienteId: string): PedidoParaNF[] {
  const fiados = e.vendas.filter(
    (v) => v.status === "ativa" && v.forma === "fiado" && v.clienteId === clienteId,
  );
  const pags = pagamentosDo(e, clienteId);
  const abertos = new Map(
    alocarFIFO(
      fiados.map((v) => ({ id: v.id, data: v.data, total: v.total, vencimento: v.vencimento ?? v.data })),
      pags,
    ).map((c) => [c.id, c.aberto]),
  );
  const usados = itensJaEmNF(e);
  return fiados
    .filter((v) => (abertos.get(v.id) ?? 0) > 0)
    .sort((a, b) => (a.data === b.data ? a.id.localeCompare(b.id) : a.data.localeCompare(b.data)))
    .map((venda) => ({
      venda,
      aberto: abertos.get(venda.id) ?? 0,
      itens: itensDaVenda(venda).filter((i) => !usados.has(`${i.vendaId}:${i.indice}`)),
    }))
    .filter((p) => p.itens.length > 0);
}

/**
 * B2: marca sozinho os itens que cobrem o valor pago, do pedido mais
 * antigo para o mais novo (o mesmo caminho do FIFO). Para no primeiro
 * item que passaria do valor.
 */
export function sugerirItensNF(pedidos: PedidoParaNF[], valorPago: number): Set<string> {
  const marcados = new Set<string>();
  let falta = arredondar(valorPago);
  for (const p of pedidos) {
    for (const i of p.itens) {
      if (falta <= 0 || i.valor > falta + 0.009) return marcados;
      marcados.add(`${i.vendaId}:${i.indice}`);
      falta = arredondar(falta - i.valor);
    }
  }
  return marcados;
}

/** Número do pedido, igual ao do PDF (A4.1). */
export function numeroPedido(vendaId: string) {
  return vendaId.slice(-5).toUpperCase();
}
