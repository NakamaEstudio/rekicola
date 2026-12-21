// Preço, margem e lucro da venda (R15, R17, R18, R19, R20).
//
// A conta, na ordem em que aparece na tela (exemplo no README e no teste):
//   preço de venda  = custo × (1 + margem)
//   produtos        = soma de quantidade × preço
//   base            = produtos − desconto
//   imposto         = base × imposto%              só com NF ou cupom
//   taxa            = (base + imposto) × taxa%     só no cartão e no boleto
//   cliente paga    = base + imposto + taxa
//   lucro           = base − custo
//   margem          = lucro ÷ custo
// Imposto e taxa são somados ao que o cliente paga e saem inteiros: nunca
// aumentam nem diminuem o lucro. Cada linha é arredondada em centavos antes
// da próxima, para a conta fechar na calculadora.

export const IMPOSTO_PADRAO = 0.1; // 10% de imposto da NF
/** Só o valor inicial: a taxa que vale é a de Ajustes (config.taxa). */
export const TAXA_PADRAO = 0.15;
export const MARGEM_PADRAO = 0.2; // R44: 20%

export type FormaPagamento =
  | "fiado"
  | "pix_pj"
  | "pix_pf"
  | "dinheiro"
  | "cheque"
  | "cartao"
  | "boleto";

/** R23: o documento que a venda ou o pagamento gera. */
export type DocumentoFiscal = "sem_nota" | "nf" | "cupom";

export function arredondar(valor: number) {
  return Math.round(valor * 100) / 100;
}

/** R18: cartão e boleto levam a mesma taxa. */
export const temTaxa = (forma: FormaPagamento) => forma === "cartao" || forma === "boleto";

/** Com NF ou cupom o imposto entra sempre; não há como tirar. */
export const temImposto = (documento: DocumentoFiscal) => documento !== "sem_nota";

/** R17: custo + margem. Imposto e taxa entram na venda, conforme o pagamento e a nota. */
export function precoSugerido(custo: number, margem = MARGEM_PADRAO) {
  return arredondar(custo * (1 + margem));
}

/** R15: margem sobre o custo que este preço dá (o inverso de precoSugerido). */
export function margemDoPreco(preco: number, custo: number) {
  return custo > 0 ? (preco - custo) / custo : 0;
}

/** O que se soma ao valor da mercadoria: primeiro o imposto, depois a taxa. */
export function acrescimos(
  base: number,
  o: { forma: FormaPagamento; documento: DocumentoFiscal; taxa: number; imposto?: number },
) {
  const imposto = temImposto(o.documento) ? arredondar(base * (o.imposto ?? IMPOSTO_PADRAO)) : 0;
  const taxa = temTaxa(o.forma) ? arredondar((base + imposto) * o.taxa) : 0;
  return { imposto, taxa };
}

export type ItemCalculo = { qtd: number; preco: number; custo: number };

export type OpcoesVenda = {
  forma: FormaPagamento;
  documento: DocumentoFiscal;
  desconto?: { tipo: "reais" | "pct"; valor: number };
  /** Taxa do cartão e do boleto (config.taxa): 0.15 = 15%. */
  taxa: number;
  imposto?: number;
};

export type ResumoVenda = {
  /** Soma dos itens. */
  produtos: number;
  desconto: number;
  /** Produtos − desconto: é daqui que saem o custo e o lucro. */
  base: number;
  imposto: number;
  taxa: number;
  /** O que o cliente paga. */
  total: number;
  custo: number;
  lucro: number;
  /** Margem final sobre o custo (R20). */
  margem: number;
};

export function calcularVenda(itens: ItemCalculo[], opcoes: OpcoesVenda): ResumoVenda {
  const produtos = arredondar(itens.reduce((s, i) => s + i.qtd * i.preco, 0));
  const custo = arredondar(itens.reduce((s, i) => s + i.qtd * i.custo, 0));

  const d = opcoes.desconto;
  const pedido = !d || d.valor <= 0 ? 0 : d.tipo === "pct" ? (produtos * d.valor) / 100 : d.valor;
  const desconto = arredondar(Math.min(pedido, produtos));

  const base = arredondar(produtos - desconto);
  const { imposto, taxa } = acrescimos(base, opcoes);
  const lucro = arredondar(base - custo);

  return {
    produtos,
    desconto,
    base,
    imposto,
    taxa,
    total: arredondar(base + imposto + taxa),
    custo,
    lucro,
    margem: custo > 0 ? lucro / custo : 0,
  };
}
