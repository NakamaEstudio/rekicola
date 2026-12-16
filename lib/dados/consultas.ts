// Leituras derivadas do estado. Funções puras: no Supabase viram views.
import { type DataISO, diasEntre } from "../domain/datas";
import { situacaoFiado, ultimoZerado, type SituacaoFiado } from "../domain/fiado";
import { situacaoCliente } from "../domain/clientes";
import type { Estado } from "./estado";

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

function pagamentosDo(e: Estado, clienteId: string) {
  return e.pagamentos.filter((p) => p.clienteId === clienteId);
}

export type FiadoCliente = SituacaoFiado & {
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
  return { ...s, ultimoZerado: zerado, diasSemZerar };
}

export function ultimaCompra(e: Estado, clienteId: string) {
  return vendasAtivas(e, clienteId)
    .map((v) => v.data)
    .sort()
    .at(-1);
}

export function situacaoDo(e: Estado, clienteId: string, hoje: DataISO) {
  const fiado = fiadoDo(e, clienteId, hoje);
  return situacaoCliente(ultimaCompra(e, clienteId), fiado.saldo, hoje);
}

export function observacoesPendentes(e: Estado, clienteId: string) {
  return e.observacoes.filter((o) => o.clienteId === clienteId && !o.resolvida);
}

export function cliente(e: Estado, id: string) {
  const c = e.clientes.find((x) => x.id === id);
  if (!c) throw new Error(`Cliente ${id} não encontrado`);
  return c;
}

export function rotaDoDia(e: Estado) {
  return e.rotas.find((r) => r.id === e.dia.rotaId);
}

/** R34: total na rua, atrasado × no prazo. */
export function resumoFiado(e: Estado, hoje: DataISO) {
  const linhas = e.clientes
    .map((c) => ({ cliente: c, fiado: fiadoDo(e, c.id, hoje) }))
    .filter((l) => l.fiado.saldo > 0);
  const atrasado = linhas
    .filter((l) => l.fiado.status === "atrasado")
    .reduce((s, l) => s + l.fiado.saldo, 0);
  const total = linhas.reduce((s, l) => s + l.fiado.saldo, 0);
  return { linhas, total, atrasado, noPrazo: total - atrasado };
}
