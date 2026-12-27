// Números do período para o Painel (E), o Fechamento (F) e os Relatórios
// (H). Tudo sai daqui, para as telas nunca discordarem entre si.
// Regras: R49 (lucro líquido pelo vendido), R50 (recebido = vendas pagas +
// fiado recebido), R48 (ajuste de estoque não é venda), R29 (venda
// cancelada não conta). Funções puras: no Supabase viram views.
import { type DataISO, diasEntre, somarDias, somarMeses } from "../domain/datas";
import { alocarFIFO } from "../domain/fiado";
import { arredondar, type FormaPagamento } from "../domain/preco";
import { pagamentosDo, resumoFiado } from "./consultas";
import type { Estado } from "./estado";
import type { Cliente, DiaFechado, PagamentoFiado, Venda } from "./tipos";
import { numeroPedido, valoresDosItens } from "./fiscal";

export type Periodo = { de: DataISO; ate: DataISO };
export type Escala = "dia" | "semana" | "mes" | "ano";

export const FORMAS: FormaPagamento[] = ["pix_pj", "pix_pf", "dinheiro", "cheque", "cartao", "boleto", "fiado"];

function ultimoDiaDoMes(data: DataISO): DataISO {
  return somarDias(somarMeses(`${data.slice(0, 7)}-01`, 1), -1);
}

export function mesDe(data: DataISO): Periodo {
  return { de: `${data.slice(0, 7)}-01`, ate: ultimoDiaDoMes(data) };
}

/** Período que contém `hoje` na escala pedida (semana começa na segunda). */
export function periodoDe(escala: Escala, hoje: DataISO): Periodo {
  switch (escala) {
    case "dia":
      return { de: hoje, ate: hoje };
    case "semana": {
      const dia = new Date(`${hoje}T12:00:00Z`).getUTCDay();
      const deSegunda = (dia + 6) % 7;
      const de = somarDias(hoje, -deSegunda);
      return { de, ate: somarDias(de, 6) };
    }
    case "mes":
      return mesDe(hoje);
    case "ano":
      return { de: `${hoje.slice(0, 4)}-01-01`, ate: `${hoje.slice(0, 4)}-12-31` };
  }
}

/** Mesmo período deslocado (mês anterior, semana anterior…). */
export function periodoAnterior(escala: Escala, p: Periodo): Periodo {
  switch (escala) {
    case "dia":
      return { de: somarDias(p.de, -1), ate: somarDias(p.de, -1) };
    case "semana":
      return { de: somarDias(p.de, -7), ate: somarDias(p.ate, -7) };
    case "mes":
      return mesDe(somarMeses(p.de, -1));
    case "ano": {
      const ano = String(Number(p.de.slice(0, 4)) - 1);
      return { de: `${ano}-01-01`, ate: `${ano}-12-31` };
    }
  }
}

const dentro = (d: DataISO, p: Periodo) => d >= p.de && d <= p.ate;

/**
 * Dinheiro que entrou numa venda paga na hora. O crédito usado não entra de
 * novo: já contou como recebido no dia em que o cliente pagou a mais.
 */
export const pagoNaHora = (v: Venda) => arredondar(v.total - (v.creditoUsado ?? 0));

export function vendasNoPeriodo(e: Estado, p: Periodo): Venda[] {
  return e.vendas.filter((v) => v.status === "ativa" && dentro(v.data, p));
}

export function pagamentosNoPeriodo(e: Estado, p: Periodo): PagamentoFiado[] {
  return e.pagamentos.filter((x) => dentro(x.data, p));
}

export function custoDoDia(d: Pick<DiaFechado, "custos" | "desgaste">) {
  return d.custos.gasolina + d.desgaste + d.custos.almoco + d.custos.outros;
}

/** R10: custos de rota dos dias fechados no período. */
export function custosDeRota(e: Estado, p: Periodo) {
  const dias = e.diasFechados.filter((d) => dentro(d.data, p));
  const soma = (f: (d: DiaFechado) => number) => arredondar(dias.reduce((s, d) => s + f(d), 0));
  return {
    dias: dias.length,
    gasolina: soma((d) => d.custos.gasolina),
    desgaste: soma((d) => d.desgaste),
    almoco: soma((d) => d.custos.almoco),
    outros: soma((d) => d.custos.outros),
    total: soma(custoDoDia),
  };
}

/** Quanto de cada venda fiado ainda está em aberto hoje (FIFO, R31). */
function abertoPorVenda(e: Estado) {
  const porCliente = new Map<string, Venda[]>();
  for (const v of e.vendas) {
    if (v.status !== "ativa" || v.forma !== "fiado") continue;
    porCliente.set(v.clienteId, [...(porCliente.get(v.clienteId) ?? []), v]);
  }
  const aberto = new Map<string, number>();
  for (const [clienteId, vs] of porCliente) {
    const pags = pagamentosDo(e, clienteId);
    for (const c of alocarFIFO(
      vs.map((v) => ({ id: v.id, data: v.data, total: v.total, vencimento: v.vencimento ?? v.data })),
      pags,
    )) {
      aberto.set(c.id, c.aberto);
    }
  }
  return aberto;
}

export type ResumoPeriodo = {
  /** Vendido no período (todas as formas, fiado incluído). */
  vendas: number;
  pedidos: number;
  custoProdutos: number;
  /** R20: soma do lucro de cada venda (imposto e taxa não entram). */
  lucroVendas: number;
  /** Margem média sobre o custo. */
  margem: number;
  /** R50: vendas pagas na hora + fiado recebido no período. */
  recebido: number;
  recebidoNaVenda: number;
  recebidoDeFiado: number;
  /** Parte das vendas fiado do período que ainda não foi paga. */
  ficouEmAberto: number;
  /** Vendido no fiado no período (pago ou não). */
  vendidoNoFiado: number;
  clientes: number;
  custosRota: ReturnType<typeof custosDeRota>;
  /** R49: lucro das vendas − custos de rota, pelo vendido. */
  lucroLiquido: number;
};

export function resumoDoPeriodo(e: Estado, p: Periodo): ResumoPeriodo {
  const vs = vendasNoPeriodo(e, p);
  const soma = (xs: number[]) => arredondar(xs.reduce((s, x) => s + x, 0));
  const vendas = soma(vs.map((v) => v.total));
  const custoProdutos = soma(vs.map((v) => v.custo));
  const lucroVendas = soma(vs.map((v) => v.lucro));
  const recebidoNaVenda = soma(vs.filter((v) => v.forma !== "fiado").map(pagoNaHora));
  const recebidoDeFiado = soma(pagamentosNoPeriodo(e, p).map((x) => x.valor));
  const fiados = vs.filter((v) => v.forma === "fiado");
  const aberto = abertoPorVenda(e);
  const custosRota = custosDeRota(e, p);
  return {
    vendas,
    pedidos: vs.length,
    custoProdutos,
    lucroVendas,
    margem: custoProdutos > 0 ? lucroVendas / custoProdutos : 0,
    recebido: arredondar(recebidoNaVenda + recebidoDeFiado),
    recebidoNaVenda,
    recebidoDeFiado,
    ficouEmAberto: soma(fiados.map((v) => aberto.get(v.id) ?? 0)),
    vendidoNoFiado: soma(fiados.map((v) => v.total)),
    clientes: new Set(vs.map((v) => v.clienteId)).size,
    custosRota,
    lucroLiquido: arredondar(lucroVendas - custosRota.total),
  };
}

export type LinhaForma = { forma: FormaPagamento; valor: number; pedidos: number };

/** F2: vendido por forma de pagamento. A soma é igual às vendas do período. */
export function vendasPorForma(e: Estado, p: Periodo): LinhaForma[] {
  const vs = vendasNoPeriodo(e, p);
  return FORMAS.map((forma) => {
    const daForma = vs.filter((v) => v.forma === forma);
    return {
      forma,
      valor: arredondar(daForma.reduce((s, v) => s + v.total, 0)),
      pedidos: daForma.length,
    };
  });
}

/**
 * F1.1 "Como o dinheiro entrou": o que entrou de verdade no período, por
 * forma (vendas pagas na hora + recebimentos de fiado). Fiado não entra.
 */
export function entradaPorForma(e: Estado, p: Periodo): LinhaForma[] {
  const vs = vendasNoPeriodo(e, p).filter((v) => v.forma !== "fiado");
  const pags = pagamentosNoPeriodo(e, p);
  return FORMAS.filter((f) => f !== "fiado")
    .map((forma) => {
      const v = vs.filter((x) => x.forma === forma);
      const g = pags.filter((x) => x.forma === forma);
      return {
        forma,
        valor: arredondar(v.reduce((s, x) => s + pagoNaHora(x), 0) + g.reduce((s, x) => s + x.valor, 0)),
        pedidos: v.length + g.length,
      };
    })
    .sort((a, b) => b.valor - a.valor);
}

/** Como ordenar os rankings de clientes e de produtos (H2, H3). */
export type OrdemRanking = "valor" | "quantidade" | "margem";

/** Margem real: lucro ÷ custo, já sem imposto, taxa e descontos. */
const margemReal = (lucro: number, custo: number) => (custo > 0 ? lucro / custo : 0);

function ordenar<T extends { valor: number; margem: number; custo: number }>(
  lista: T[],
  ordem: OrdemRanking,
  quantidade: (l: T) => number,
) {
  return lista.sort((a, b) =>
    ordem === "margem"
      ? // sem custo não dá para falar em margem: vai para o fim
        Number(b.custo > 0) - Number(a.custo > 0) || b.margem - a.margem || b.valor - a.valor
      : ordem === "quantidade"
        ? quantidade(b) - quantidade(a) || b.valor - a.valor
        : b.valor - a.valor || quantidade(b) - quantidade(a),
  );
}

export type LinhaCliente = {
  cliente: Cliente;
  valor: number;
  pedidos: number;
  ultima: DataISO;
  lucro: number;
  custo: number;
  margem: number;
};

/** H2: clientes que mais compraram no período: por valor, por pedidos ou pela margem. */
export function topClientes(e: Estado, p: Periodo, limite?: number, ordem: OrdemRanking = "valor"): LinhaCliente[] {
  const mapa = new Map<string, LinhaCliente>();
  for (const v of vendasNoPeriodo(e, p)) {
    const c = e.clientes.find((x) => x.id === v.clienteId);
    if (!c) continue;
    const atual = mapa.get(c.id) ?? { cliente: c, valor: 0, pedidos: 0, ultima: v.data, lucro: 0, custo: 0, margem: 0 };
    atual.valor = arredondar(atual.valor + v.total);
    atual.lucro = arredondar(atual.lucro + v.lucro);
    atual.custo = arredondar(atual.custo + v.custo);
    atual.margem = margemReal(atual.lucro, atual.custo);
    atual.pedidos += 1;
    if (v.data > atual.ultima) atual.ultima = v.data;
    mapa.set(c.id, atual);
  }
  const lista = ordenar([...mapa.values()], ordem, (l) => l.pedidos);
  return limite ? lista.slice(0, limite) : lista;
}

export type LinhaProduto = {
  chave: string;
  produtoId?: string;
  sku?: string;
  nome: string;
  qtd: number;
  valor: number;
  clientes: number;
  lucro: number;
  custo: number;
  margem: number;
};

/**
 * H3: produtos mais vendidos no período: por quantidade, por valor ou pela
 * margem. O lucro de cada item é a parte dele no que ficou da venda (sem
 * imposto, taxa e desconto) menos o custo dele.
 */
export function topProdutos(e: Estado, p: Periodo, limite?: number, ordem: OrdemRanking = "quantidade"): LinhaProduto[] {
  const mapa = new Map<string, LinhaProduto & { quem: Set<string> }>();
  for (const v of vendasNoPeriodo(e, p)) {
    const valores = valoresDosItens(v);
    // O que ficou da venda para a Rekicola, repartido pelo peso de cada item
    const fica = v.total > 0 ? (v.lucro + v.custo) / v.total : 0;
    v.itens.forEach((i, n) => {
      const chave = i.produtoId ?? `fora:${i.nome.toLowerCase()}`;
      const atual =
        mapa.get(chave) ??
        { chave, produtoId: i.produtoId, sku: i.sku, nome: i.nome, qtd: 0, valor: 0, clientes: 0, lucro: 0, custo: 0, margem: 0, quem: new Set<string>() };
      atual.qtd += i.qtd;
      atual.valor = arredondar(atual.valor + valores[n]);
      atual.custo = arredondar(atual.custo + i.qtd * i.custo);
      atual.lucro = arredondar(atual.lucro + valores[n] * fica - i.qtd * i.custo);
      atual.quem.add(v.clienteId);
      mapa.set(chave, atual);
    });
  }
  const lista = [...mapa.values()]
    .map(({ quem, ...l }) => ({ ...l, clientes: quem.size, margem: margemReal(l.lucro, l.custo) }));
  ordenar(lista, ordem, (l) => l.qtd);
  return limite ? lista.slice(0, limite) : lista;
}

const MESES_CURTOS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export type PontoMes = {
  mes: DataISO;
  rotulo: string;
  vendido: number;
  recebido: number;
  aberto: number;
  lucroLiquido: number;
};

/** F1.1, H "Vendas por período": os últimos `meses` meses até o de `hoje`. */
export function serieMensal(e: Estado, hoje: DataISO, meses: number): PontoMes[] {
  const pontos: PontoMes[] = [];
  for (let i = meses - 1; i >= 0; i--) {
    const inicio = somarMeses(`${hoje.slice(0, 7)}-01`, -i);
    const r = resumoDoPeriodo(e, mesDe(inicio));
    pontos.push({
      mes: inicio,
      rotulo: MESES_CURTOS[Number(inicio.slice(5, 7)) - 1],
      vendido: r.vendas,
      recebido: r.recebido,
      aberto: r.ficouEmAberto,
      lucroLiquido: r.lucroLiquido,
    });
  }
  return pontos;
}

/** F1.1: vendido por semana do mês (1–7, 8–14, 15–21, 22 ao fim). */
export function vendasPorSemana(e: Estado, mes: Periodo): number[] {
  const semanas = [0, 0, 0, 0];
  for (const v of vendasNoPeriodo(e, mes)) {
    const dia = Number(v.data.slice(8, 10));
    semanas[Math.min(3, Math.floor((dia - 1) / 7))] += v.total;
  }
  return semanas.map(arredondar);
}

export type LinhaAtraso = {
  cliente: Cliente;
  saldo: number;
  /** Compra vencida mais antiga ainda em aberto. */
  compra: DataISO;
  vencimento: DataISO;
  diasAtraso: number;
  /** Quanto das compras vencidas ainda falta. */
  vencido: number;
  pagamentos: PagamentoFiado[];
};

/** E2 (R32): quem passou do vencimento sem pagar, do mais atrasado ao menos. */
export function emAtraso(e: Estado, hoje: DataISO): LinhaAtraso[] {
  return resumoFiado(e, hoje)
    .linhas.filter((l) => l.fiado.status === "atrasado")
    .map((l) => {
      const vencidas = l.fiado.compras.filter((c) => c.vencimento < hoje);
      const maisAntiga = vencidas[0];
      return {
        cliente: l.cliente,
        saldo: l.fiado.saldo,
        compra: maisAntiga.data,
        vencimento: maisAntiga.vencimento,
        diasAtraso: diasEntre(maisAntiga.vencimento, hoje),
        vencido: arredondar(vencidas.reduce((s, c) => s + c.aberto, 0)),
        pagamentos: e.pagamentos
          .filter((x) => x.clienteId === l.cliente.id)
          .sort((a, b) => b.data.localeCompare(a.data)),
      };
    })
    .sort((a, b) => b.diasAtraso - a.diasAtraso);
}

/** H "Valores em aberto": todo o fiado, da compra aberta mais antiga para a mais nova. */
export function valoresEmAberto(e: Estado, hoje: DataISO) {
  return resumoFiado(e, hoje)
    .linhas.map((l) => ({ ...l, desde: l.fiado.compras[0]?.data ?? hoje }))
    .sort((a, b) => a.desde.localeCompare(b.desde));
}

export type Movimentacao = {
  vendido: number;
  valorVendido: number;
  entrou: number;
  ajustes: number;
  estoque: number;
  minimo: number;
  clientes: { cliente: Cliente; qtd: number; ultima: DataISO }[];
  /** Linha do tempo: vendas, entradas e ajustes, mais novo primeiro. */
  eventos: { data: DataISO; tipo: "venda" | "entrada" | "ajuste" | "cancelamento"; qtd: number; detalhe: string }[];
};

/** H4: entradas, vendas e ajustes de um produto no período. */
export function movimentacaoDoProduto(e: Estado, produtoId: string, p: Periodo): Movimentacao {
  const produto = e.produtos.find((x) => x.id === produtoId);
  const quem = new Map<string, { cliente: Cliente; qtd: number; ultima: DataISO }>();
  let vendido = 0;
  let valorVendido = 0;
  const eventos: Movimentacao["eventos"] = [];
  for (const v of vendasNoPeriodo(e, p)) {
    const valores = valoresDosItens(v);
    v.itens.forEach((i, n) => {
      if (i.produtoId !== produtoId) return;
      vendido += i.qtd;
      valorVendido += valores[n];
      const c = e.clientes.find((x) => x.id === v.clienteId);
      if (c) {
        const atual = quem.get(c.id) ?? { cliente: c, qtd: 0, ultima: v.data };
        atual.qtd += i.qtd;
        if (v.data > atual.ultima) atual.ultima = v.data;
        quem.set(c.id, atual);
      }
      eventos.push({ data: v.data, tipo: "venda", qtd: -i.qtd, detalhe: `${c?.nome ?? "Cliente"} · pedido ${numeroPedido(v.id)}` });
    });
  }
  let entrou = 0;
  let ajustes = 0;
  for (const m of e.movimentos) {
    if (m.produtoId !== produtoId || !dentro(m.data, p)) continue;
    if (m.tipo === "entrada") {
      entrou += m.qtd;
      const f = e.fornecedores.find((x) => x.id === m.fornecedorId);
      eventos.push({ data: m.data, tipo: "entrada", qtd: m.qtd, detalhe: f ? `Compra de ${f.nome}` : "Entrada de estoque" });
    } else if (m.tipo === "ajuste") {
      ajustes += m.qtd;
      eventos.push({ data: m.data, tipo: "ajuste", qtd: m.qtd, detalhe: m.nota ?? "Ajuste de contagem" });
    }
  }
  eventos.sort((a, b) => b.data.localeCompare(a.data));
  return {
    vendido,
    valorVendido: arredondar(valorVendido),
    entrou,
    ajustes,
    estoque: produto?.estoque ?? 0,
    minimo: produto?.minimo ?? 0,
    clientes: [...quem.values()].sort((a, b) => b.qtd - a.qtd),
    eventos,
  };
}

/** F3: uma linha por produto vendido, para a planilha do contador (R52). */
export type LinhaPlanilha = {
  pedido: string;
  data: DataISO;
  cliente: string;
  documentoCliente: string;
  codigo: string;
  produto: string;
  qtd: number;
  unitario: number;
  total: number;
  forma: FormaPagamento;
  documento: string;
};

export function linhasDaPlanilha(e: Estado, p: Periodo): LinhaPlanilha[] {
  const linhas: LinhaPlanilha[] = [];
  for (const v of [...vendasNoPeriodo(e, p)].sort((a, b) => a.data.localeCompare(b.data))) {
    const c = e.clientes.find((x) => x.id === v.clienteId);
    const valores = valoresDosItens(v);
    v.itens.forEach((i, n) => {
      linhas.push({
        pedido: numeroPedido(v.id),
        data: v.data,
        cliente: c?.nome ?? "",
        documentoCliente: c?.documento ?? "",
        codigo: i.sku ?? "",
        produto: i.nome,
        qtd: i.qtd,
        unitario: arredondar(valores[n] / i.qtd),
        total: valores[n],
        forma: v.forma,
        documento: v.documento,
      });
    });
  }
  return linhas;
}

/** CSV com ";" e vírgula decimal, que o Excel em português abre direto. */
export function paraCSV(cabecalho: string[], linhas: (string | number)[][]) {
  const celula = (x: string | number) => {
    const t =
      typeof x === "number" ? (Number.isInteger(x) ? String(x) : x.toFixed(2).replace(".", ",")) : x;
    return /[";\n]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t;
  };
  return [cabecalho, ...linhas].map((l) => l.map(celula).join(";")).join("\r\n");
}

