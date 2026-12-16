// Preço, margem e lucro da venda (R15, R17, R18, R19, R20).

export const IMPOSTO_PADRAO = 0.1; // 10% de imposto da NF
export const TAXA_CARTAO_PADRAO = 0.15; // 15% de taxa da maquininha
export const MARGEM_PADRAO = 0.2; // R44: 20%

export type FormaPagamento =
  | "fiado"
  | "pix_pj"
  | "pix_pf"
  | "dinheiro"
  | "cheque"
  | "cartao";

export function arredondar(valor: number) {
  return Math.round(valor * 100) / 100;
}

/** R17: custo + margem, depois + imposto, depois + taxa do cartão. */
export function precoSugerido(
  custo: number,
  margem = MARGEM_PADRAO,
  imposto = IMPOSTO_PADRAO,
  taxa = TAXA_CARTAO_PADRAO,
) {
  return arredondar(custo * (1 + margem) * (1 + imposto) * (1 + taxa));
}

export type ItemCalculo = { qtd: number; preco: number; custo: number };

export type OpcoesVenda = {
  /** "Tirar imposto" desligado = o preço carrega imposto. */
  impostoOn: boolean;
  /** "Tirar taxa" desligado = o preço carrega a taxa do cartão. */
  taxaOn: boolean;
  forma: FormaPagamento;
  desconto?: { tipo: "reais" | "pct"; valor: number };
  imposto?: number;
  taxa?: number;
};

export type ResumoVenda = {
  subtotal: number;
  desconto: number;
  total: number;
  taxa: number;
  imposto: number;
  custo: number;
  lucro: number;
  /** Margem final sobre o custo (R20). */
  margem: number;
};

/**
 * R20: lucro = total pago − taxa − imposto − custo.
 * R18: a taxa só sai do dinheiro quando o pagamento é no cartão. Em outra
 * forma, se a taxa ficou no preço, ela vira lucro extra.
 */
export function calcularVenda(
  itens: ItemCalculo[],
  opcoes: OpcoesVenda,
): ResumoVenda {
  const impostoPct = opcoes.imposto ?? IMPOSTO_PADRAO;
  const taxaPct = opcoes.taxa ?? TAXA_CARTAO_PADRAO;

  const subtotal = itens.reduce((s, i) => s + i.qtd * i.preco, 0);
  const custo = itens.reduce((s, i) => s + i.qtd * i.custo, 0);

  let desconto = 0;
  if (opcoes.desconto && opcoes.desconto.valor > 0) {
    desconto =
      opcoes.desconto.tipo === "pct"
        ? (subtotal * opcoes.desconto.valor) / 100
        : opcoes.desconto.valor;
  }
  desconto = Math.min(desconto, subtotal);
  const total = subtotal - desconto;

  const semTaxa = opcoes.taxaOn ? total / (1 + taxaPct) : total;
  const taxa = opcoes.taxaOn && opcoes.forma === "cartao" ? total - semTaxa : 0;
  const imposto = opcoes.impostoOn ? semTaxa - semTaxa / (1 + impostoPct) : 0;
  const lucro = total - taxa - imposto - custo;

  return {
    subtotal: arredondar(subtotal),
    desconto: arredondar(desconto),
    total: arredondar(total),
    taxa: arredondar(taxa),
    imposto: arredondar(imposto),
    custo: arredondar(custo),
    lucro: arredondar(lucro),
    margem: custo > 0 ? lucro / custo : 0,
  };
}

/** R15: margem do item sobre o custo, já sem imposto e taxa embutidos. */
export function margemItem(
  preco: number,
  custo: number,
  impostoOn = true,
  taxaOn = true,
) {
  if (custo <= 0) return 0;
  let liquido = preco;
  if (taxaOn) liquido /= 1 + TAXA_CARTAO_PADRAO;
  if (impostoOn) liquido /= 1 + IMPOSTO_PADRAO;
  return (liquido - custo) / custo;
}
