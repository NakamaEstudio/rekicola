// Leituras derivadas do estado. Funções puras: no Supabase viram views.
import { type DataISO, diasEntre } from "../domain/datas";
import { alocarFIFO, situacaoFiado, ultimoZerado, type SituacaoFiado } from "../domain/fiado";
import { situacaoCliente } from "../domain/clientes";
import { aconteceEm } from "../domain/rotas";
import { redutor, type Estado } from "./estado";
import type { EmissaoNF, EtiquetaObservacao, PagamentoFiado, Venda } from "./tipos";

export function vendasAtivas(e: Estado, clienteId?: string) {
  return e.vendas.filter(
    (v) => v.status === "ativa" && (!clienteId || v.clienteId === clienteId),
  );
}

function comprasFiado(e: Estado, clienteId: string) {
  return vendasAtivas(e, clienteId)
    .filter((v) => v.forma === "fiado")
    .map((v) => ({
      id: v.id,
      data: v.data,
      total: v.total,
      vencimento: v.vencimento ?? v.data,
    }));
}

/**
 * O livro do cliente: o que ele pagou, menos o crédito que já gastou em vendas
 * pagas na hora. Crédito gasto entra como pagamento negativo, então cancelar a
 * venda devolve o crédito sem nenhuma conta à parte.
 */
export function pagamentosDo(e: Estado, clienteId: string) {
  return [
    ...e.pagamentos.filter((p) => p.clienteId === clienteId).map((p) => ({ id: p.id, data: p.data, valor: p.valor })),
    ...vendasAtivas(e, clienteId)
      .filter((v) => v.forma !== "fiado" && (v.creditoUsado ?? 0) > 0)
      .map((v) => ({ id: `cr-${v.id}`, data: v.data, valor: -(v.creditoUsado ?? 0) })),
  ];
}

/**
 * Crédito do cliente (pagou a mais): o que sobra dos pagamentos depois de
 * cobrir todo o fiado. Não é guardado: sai sempre da mesma conta do saldo.
 */
export function creditoDo(e: Estado, clienteId: string) {
  const pago = pagamentosDo(e, clienteId).reduce((s, p) => s + p.valor, 0);
  const comprado = comprasFiado(e, clienteId).reduce((s, c) => s + c.total, 0);
  return Math.max(0, Math.round((pago - comprado) * 100) / 100);
}

export type FiadoCliente = SituacaoFiado & {
  /** Pagou a mais: fica guardado e abate a próxima venda. Só existe com saldo zero. */
  credito: number;
  ultimoZerado?: DataISO;
  /** Dias desde o último zerado, ou desde a primeira compra se nunca zerou. */
  diasSemZerar?: number;
};

export function fiadoDo(e: Estado, clienteId: string, hoje: DataISO): FiadoCliente {
  const compras = comprasFiado(e, clienteId);
  const pags = pagamentosDo(e, clienteId);
  const s = situacaoFiado(compras, pags, hoje);
  const zerado = ultimoZerado(compras, pags);
  let diasSemZerar: number | undefined;
  if (s.saldo > 0) {
    const desde = zerado ?? compras.map((c) => c.data).sort().at(0);
    if (desde) diasSemZerar = diasEntre(desde, hoje);
  }
  return { ...s, credito: creditoDo(e, clienteId), ultimoZerado: zerado, diasSemZerar };
}

export function ultimaCompra(e: Estado, clienteId: string) {
  return vendasAtivas(e, clienteId)
    .map((v) => v.data)
    .sort()
    .at(-1);
}

export function situacaoDo(e: Estado, clienteId: string, hoje: DataISO) {
  const fiado = fiadoDo(e, clienteId, hoje);
  const c = e.clientes.find((x) => x.id === clienteId);
  // R40: reativado à mão conta a inatividade a partir da reativação
  const ultima = [ultimaCompra(e, clienteId), c?.reativadoEm].filter(Boolean).sort().at(-1);
  // Quem tem crédito guardado não vira inativo sozinho, como quem deve
  const sit = situacaoCliente(ultima, Math.max(fiado.saldo, fiado.credito), hoje);
  const comprou = ultimaCompra(e, clienteId);
  return { ...sit, diasSemComprar: comprou ? diasEntre(comprou, hoje) : undefined };
}

/** Inativo à mão ou pela regra dos 5 meses (R40). */
export function clienteInativo(e: Estado, clienteId: string, hoje: DataISO) {
  const c = e.clientes.find((x) => x.id === clienteId);
  return !c?.ativo || situacaoDo(e, clienteId, hoje).inativo;
}

/**
 * Lembretes da visita (R07, R16). Sem etiquetas, devolve todas as
 * pendentes; a rota passa só "geral" e "faltou" (ideias e preços vão
 * para o Radar, R43).
 */
export function observacoesPendentes(
  e: Estado,
  clienteId: string,
  etiquetas?: EtiquetaObservacao[],
) {
  return e.observacoes.filter(
    (o) =>
      o.clienteId === clienteId &&
      !o.resolvida &&
      (!etiquetas || etiquetas.includes(o.etiqueta)),
  );
}

export function cliente(e: Estado, id: string) {
  const c = e.clientes.find((x) => x.id === id);
  if (!c) throw new Error(`Cliente ${id} não encontrado`);
  return c;
}

export function acharCliente(e: Estado, id: string | null | undefined) {
  return id ? e.clientes.find((x) => x.id === id) : undefined;
}

/** Status de cada venda na ficha: à vista é paga; fiado sai do FIFO (R31). */
export type StatusPedido = "pago" | "parcial" | "aberto" | "cancelado";

export type EventoFicha =
  | { tipo: "venda"; data: DataISO; venda: Venda; status: StatusPedido; aberto: number }
  | { tipo: "pagamento"; data: DataISO; pagamento: PagamentoFiado; saldoDepois: number }
  | { tipo: "zerou"; data: DataISO }
  | { tipo: "chamada"; data: DataISO }
  | { tipo: "cadastro"; data: DataISO };

export type Ficha = {
  vendas: Venda[];
  comprouNoAno: number;
  pedidosNoAno: number;
  ticketMedio: number;
  /** R42: o que mais compra, pela quantidade. */
  maisCompra: { nome: string; sku?: string; qtd: number }[];
  /** R42: maior saldo de fiado que já teve. */
  maiorSaldo: number;
  /** Desde o último zerado (R30): quanto comprou fiado e quanto pagou. */
  desdeZerado: { comprou: number; pagou: number };
  historico: EventoFicha[];
};

/** R42: ficha do cliente. */
export function fichaDo(e: Estado, clienteId: string, hoje: DataISO): Ficha {
  const c = e.clientes.find((x) => x.id === clienteId);
  const todas = e.vendas.filter((v) => v.clienteId === clienteId);
  const ativas = todas.filter((v) => v.status === "ativa");
  const ano = hoje.slice(0, 4);
  const doAno = ativas.filter((v) => v.data.startsWith(ano));
  const comprouNoAno = doAno.reduce((s, v) => s + v.total, 0);

  const porProduto = new Map<string, { nome: string; sku?: string; qtd: number }>();
  for (const v of ativas) {
    for (const i of v.itens) {
      const chave = i.produtoId ?? i.nome;
      const atual = porProduto.get(chave) ?? { nome: i.nome, sku: i.sku, qtd: 0 };
      atual.qtd += i.qtd;
      porProduto.set(chave, atual);
    }
  }
  const maisCompra = [...porProduto.values()].sort((a, b) => b.qtd - a.qtd).slice(0, 3);

  // Fiado: FIFO para o status de cada pedido e saldo corrido para os eventos
  const fiados = ativas.filter((v) => v.forma === "fiado");
  const pags = e.pagamentos.filter((p) => p.clienteId === clienteId);
  // O livro inclui o crédito gasto em vendas pagas na hora (pagamento negativo)
  const livro = pagamentosDo(e, clienteId);
  const alocado = new Map(
    alocarFIFO(
      fiados.map((v) => ({ id: v.id, data: v.data, total: v.total, vencimento: v.vencimento ?? v.data })),
      livro,
    ).map((x) => [x.id, x.aberto]),
  );

  const historico: EventoFicha[] = [];
  for (const v of todas) {
    if (v.status === "cancelada") {
      historico.push({ tipo: "venda", data: v.data, venda: v, status: "cancelado", aberto: 0 });
      continue;
    }
    const aberto = v.forma === "fiado" ? (alocado.get(v.id) ?? 0) : 0;
    const status: StatusPedido = aberto <= 0 ? "pago" : aberto < v.total ? "parcial" : "aberto";
    historico.push({ tipo: "venda", data: v.data, venda: v, status, aberto });
  }

  type Passo = { data: DataISO; delta: number; ordem: number; pagamento?: PagamentoFiado };
  const passos: Passo[] = [
    ...fiados.map((v) => ({ data: v.data, delta: v.total, ordem: 0 })),
    ...pags.map((p) => ({ data: p.data, delta: -p.valor, ordem: 1, pagamento: p })),
    ...livro.filter((p) => p.valor < 0).map((p) => ({ data: p.data, delta: -p.valor, ordem: 2 })),
  ].sort((a, b) => (a.data === b.data ? a.ordem - b.ordem : a.data.localeCompare(b.data)));
  let saldo = 0;
  let maiorSaldo = 0;
  for (const p of passos) {
    saldo = Math.round((saldo + p.delta) * 100) / 100;
    maiorSaldo = Math.max(maiorSaldo, saldo);
    if (p.pagamento) {
      historico.push({ tipo: "pagamento", data: p.data, pagamento: p.pagamento, saldoDepois: Math.max(0, saldo) });
      if (saldo <= 0) historico.push({ tipo: "zerou", data: p.data });
    }
  }
  for (const d of c?.chamadas ?? []) historico.push({ tipo: "chamada", data: d });
  if (c?.desde) historico.push({ tipo: "cadastro", data: c.desde });

  // Mais novo primeiro; no mesmo dia, "zerou" logo acima do pagamento que zerou
  const peso: Record<EventoFicha["tipo"], number> = { zerou: 0, pagamento: 1, venda: 2, chamada: 3, cadastro: 4 };
  historico.sort((a, b) => (a.data === b.data ? peso[a.tipo] - peso[b.tipo] : b.data.localeCompare(a.data)));

  const zerado = ultimoZerado(
    fiados.map((v) => ({ id: v.id, data: v.data, total: v.total, vencimento: v.vencimento ?? v.data })),
    livro,
  );
  const desdeZerado = {
    comprou: fiados.filter((v) => !zerado || v.data > zerado).reduce((s, v) => s + v.total, 0),
    pagou: pags.filter((p) => !zerado || p.data > zerado).reduce((s, p) => s + p.valor, 0),
  };

  return {
    vendas: [...ativas].sort((a, b) => b.data.localeCompare(a.data)),
    comprouNoAno,
    pedidosNoAno: doAno.length,
    ticketMedio: doAno.length ? comprouNoAno / doAno.length : 0,
    maisCompra,
    maiorSaldo,
    desdeZerado,
    historico,
  };
}

export type EfeitoCancelar = {
  /** Unidades que voltam ao estoque. */
  unidades: number;
  /** Fiado do cliente antes e depois (só venda fiado). */
  saldo?: { antes: number; depois: number };
  /** Volta para o crédito do cliente: fiado já pago desta venda, ou o crédito que ela usou. */
  credito: number;
  /** Venda paga na hora: dinheiro a devolver, fora do app. */
  devolver: number;
  /** Nota desta venda que a contadora já emitiu: precisa ser cancelada por ela. */
  notaEmitida?: EmissaoNF;
  /** Tem produto desta venda na nota de um recebimento de fiado (R35). */
  emNotaDeRecebimento: boolean;
};

/**
 * R29: o que muda se esta venda for cancelada. Roda o próprio redutor e
 * compara, para a tela nunca prometer algo diferente do que acontece.
 */
export function efeitoDeCancelar(e: Estado, v: Venda, hoje: DataISO): EfeitoCancelar {
  const depois = redutor(e, { tipo: "cancelar_venda", vendaId: v.id, motivo: "" }, "simulacao");
  const estoque = (x: Estado) => x.produtos.reduce((s, p) => s + p.estoque, 0);
  const sobra = (x: Estado) => creditoDo(x, v.clienteId);
  const fiado = v.forma === "fiado";
  return {
    unidades: Math.round((estoque(depois) - estoque(e)) * 1000) / 1000,
    saldo: fiado
      ? { antes: fiadoDo(e, v.clienteId, hoje).saldo, depois: fiadoDo(depois, v.clienteId, hoje).saldo }
      : undefined,
    credito: Math.round((sobra(depois) - sobra(e)) * 100) / 100,
    devolver: fiado ? 0 : Math.round((v.total - (v.creditoUsado ?? 0)) * 100) / 100,
    notaEmitida: e.emissoes.find((x) => x.origem === "venda" && x.origemId === v.id && x.status === "emitida"),
    emNotaDeRecebimento: e.pagamentos.some((p) => p.itensNF?.some((i) => i.vendaId === v.id)),
  };
}

export function rotaDoDia(e: Estado) {
  return e.rotas.find((r) => r.id === e.dia.rotaId);
}

/** As rotas em uso (sem as excluídas). */
export function rotasAtivas(e: Estado) {
  return e.rotas.filter((r) => !r.arquivada);
}

/**
 * A8: rotas de uma data. No passado, o que foi feito de verdade; hoje, a rota
 * aberta; daqui para a frente, o que a repetição prevê (R03).
 */
export function rotasNaData(e: Estado, data: DataISO, hoje: DataISO) {
  if (data > hoje) return rotasAtivas(e).filter((r) => aconteceEm(r.repeticao, data));
  const ids = new Set(e.diasFechados.filter((d) => d.data === data).map((d) => d.rotaId));
  if (data === e.dia.data) ids.add(e.dia.rotaId);
  return e.rotas.filter((r) => ids.has(r.id));
}

/** R34: total na rua, atrasado × no prazo. O crédito dos clientes vai à parte. */
export function resumoFiado(e: Estado, hoje: DataISO) {
  const todos = e.clientes.map((c) => ({ cliente: c, fiado: fiadoDo(e, c.id, hoje) }));
  const linhas = todos.filter((l) => l.fiado.saldo > 0);
  const comCredito = todos.filter((l) => l.fiado.credito > 0);
  const credito = Math.round(comCredito.reduce((s, l) => s + l.fiado.credito, 0) * 100) / 100;
  const atrasado = linhas
    .filter((l) => l.fiado.status === "atrasado")
    .reduce((s, l) => s + l.fiado.saldo, 0);
  const total = linhas.reduce((s, l) => s + l.fiado.saldo, 0);
  return { linhas, total, atrasado, noPrazo: total - atrasado, credito, comCredito };
}
