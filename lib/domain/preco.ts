// Preço, margem e lucro da venda (R15, R17, R18, R19, R20).
//
// A conta, na ordem em que aparece na tela (exemplo no README e no teste):
//   preço de venda  = custo × (1 + margem)
//   produtos        = soma de quantidade × preço
//   base            = produtos − desconto
//   imposto         = base × imposto%              só com NF ou cupom
//   valor da nota   = base × imposto%              só sem nota, quando o
//                                                   vendedor não dá o desconto da nota
//   crédito usado   = o que o cliente já tinha pago a mais, até o valor acima
//   taxa            = (o que falta pagar) × taxa%  só no cartão e no boleto
//   total da venda  = base + imposto + valor da nota + taxa
//   cliente paga    = total da venda − crédito usado
//   lucro           = base + valor da nota − custo
//   margem          = lucro ÷ custo
// Imposto e taxa são somados ao que o cliente paga e saem inteiros: nunca
// aumentam nem diminuem o lucro. O "valor da nota (sem emissão)" é o contrário:
// não sai nota nem imposto, então fica com a Rekicola. Cada linha é
// arredondada em centavos antes da próxima, para a conta fechar na calculadora.

/** Só os valores iniciais: o que vale é o de Ajustes (config.imposto e config.taxa). */
export const IMPOSTO_PADRAO = 0.1;
export const TAXA_PADRAO = 0.1;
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

export type ItemCalculo = { qtd: number; preco: number; custo: number };

export type OpcoesVenda = {
  forma: FormaPagamento;
  documento: DocumentoFiscal;
  desconto?: { tipo: "reais" | "pct"; valor: number };
  /** Taxa do cartão e do boleto (config.taxa): 0.1 = 10%. */
  taxa: number;
  /** Imposto da nota (config.imposto). */
  imposto?: number;
  /**
   * Venda sem nota em que o vendedor NÃO deu o desconto da nota: o cliente
   * paga o valor do imposto mesmo sem emissão, e ele entra no lucro.
   */
  cobrarValorDaNota?: boolean;
  /** Crédito que o cliente tem e vai usar nesta venda (pagou a mais antes). */
  credito?: number;
  /** Teto do desconto, em fração dos produtos (0.2 = 20%). Sem ele, não há teto. */
  limiteDesconto?: number;
};

export type ResumoVenda = {
  /** Soma dos itens. */
  produtos: number;
  desconto: number;
  /** Produtos − desconto: é daqui que saem o custo e o lucro. */
  base: number;
  imposto: number;
  /** "Valor da nota (sem emissão)": só sem nota e sem o desconto da nota. */
  valorNota: number;
  /** Quanto do crédito do cliente entrou nesta venda. */
  creditoUsado: number;
  taxa: number;
  /** Valor da venda: produtos com desconto + imposto + valor da nota + taxa. */
  total: number;
  /** O que o cliente paga agora: total − crédito usado. */
  aPagar: number;
  /** O desconto pedido passou do teto e foi cortado nele. */
  descontoCortado: boolean;
  custo: number;
  lucro: number;
  /** Margem final sobre o custo (R20). */
  margem: number;
};

export function calcularVenda(itens: ItemCalculo[], opcoes: OpcoesVenda): ResumoVenda {
  const produtos = arredondar(itens.reduce((s, i) => s + i.qtd * i.preco, 0));
  const custo = arredondar(itens.reduce((s, i) => s + i.qtd * i.custo, 0));
  const aliquota = opcoes.imposto ?? IMPOSTO_PADRAO;

  const d = opcoes.desconto;
  const pedido = !d || d.valor <= 0 ? 0 : d.tipo === "pct" ? (produtos * d.valor) / 100 : d.valor;
  const teto =
    opcoes.limiteDesconto === undefined ? produtos : Math.min(produtos, arredondar(produtos * opcoes.limiteDesconto));
  const desconto = arredondar(Math.min(pedido, teto));

  const base = arredondar(produtos - desconto);
  const imposto = temImposto(opcoes.documento) ? arredondar(base * aliquota) : 0;
  const valorNota =
    opcoes.cobrarValorDaNota && !temImposto(opcoes.documento) ? arredondar(base * aliquota) : 0;
  // O crédito entra depois do imposto; a taxa é só sobre o que falta pagar
  const antesDaTaxa = arredondar(base + imposto + valorNota);
  const creditoUsado = arredondar(Math.min(Math.max(0, opcoes.credito ?? 0), antesDaTaxa));
  const taxa = temTaxa(opcoes.forma) ? arredondar((antesDaTaxa - creditoUsado) * opcoes.taxa) : 0;
  const total = arredondar(antesDaTaxa + taxa);
  const lucro = arredondar(base + valorNota - custo);

  return {
    produtos,
    desconto,
    base,
    imposto,
    valorNota,
    creditoUsado,
    taxa,
    total,
    aPagar: arredondar(total - creditoUsado),
    descontoCortado: arredondar(pedido) > teto,
    custo,
    lucro,
    margem: custo > 0 ? lucro / custo : 0,
  };
}

/**
 * Teto do desconto por forma de pagamento (item 1.5 da rodada de 22/12). Só o
 * dinheiro tem: imposto + taxa de Ajustes. O desconto da nota (1.6), quando
 * dado, conta dentro desse teto. Devolve a fração dos produtos, ou nada.
 */
export function limiteDeDesconto(
  forma: FormaPagamento,
  o: { imposto: number; taxa: number; deuDescontoDaNota: boolean },
): number | undefined {
  if (forma !== "dinheiro") return undefined;
  return Math.max(0, o.imposto + o.taxa - (o.deuDescontoDaNota ? o.imposto : 0));
}
