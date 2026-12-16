// Fiado: saldo, FIFO, vencimento e status (R22, R30, R31, R32).
import { type DataISO, diasEntre } from "./datas";

export type CompraFiado = {
  id: string;
  data: DataISO;
  total: number;
  vencimento: DataISO;
};

export type Pagamento = { id: string; data: DataISO; valor: number };

export type CompraAberta = CompraFiado & { aberto: number };

/**
 * R31: o pagamento abate a compra mais antiga primeiro.
 * Devolve cada compra com o quanto ainda falta pagar dela.
 */
export function alocarFIFO(
  compras: CompraFiado[],
  pagamentos: Pagamento[],
): CompraAberta[] {
  const ordenadas = [...compras].sort((a, b) =>
    a.data === b.data ? a.id.localeCompare(b.id) : a.data.localeCompare(b.data),
  );
  let credito = pagamentos.reduce((s, p) => s + p.valor, 0);
  return ordenadas.map((c) => {
    const abatido = Math.min(c.total, credito);
    credito -= abatido;
    return { ...c, aberto: Math.round((c.total - abatido) * 100) / 100 };
  });
}

export type StatusFiado = "em_dia" | "em_aberto" | "atrasado";

export type SituacaoFiado = {
  saldo: number;
  status: StatusFiado;
  /** Dias desde o vencimento mais antigo ainda aberto (só se atrasado). */
  diasAtraso: number;
  /** Próximo vencimento em aberto. */
  vence?: DataISO;
  compras: CompraAberta[];
};

/** R32: Em dia, Em aberto (antes do dia 5) ou Atrasado (passou do dia 5). */
export function situacaoFiado(
  compras: CompraFiado[],
  pagamentos: Pagamento[],
  hoje: DataISO,
): SituacaoFiado {
  const abertas = alocarFIFO(compras, pagamentos).filter((c) => c.aberto > 0);
  const saldo =
    Math.round(abertas.reduce((s, c) => s + c.aberto, 0) * 100) / 100;
  if (saldo <= 0) {
    return { saldo: 0, status: "em_dia", diasAtraso: 0, compras: [] };
  }
  const vencidas = abertas.filter((c) => c.vencimento < hoje);
  const maisAntiga = vencidas.at(0);
  return {
    saldo,
    status: maisAntiga ? "atrasado" : "em_aberto",
    diasAtraso: maisAntiga ? diasEntre(maisAntiga.vencimento, hoje) : 0,
    vence: abertas.at(0)?.vencimento,
    compras: abertas,
  };
}

/**
 * R30: "zerar" é o saldo total chegar a R$ 0,00. Devolve a data em que isso
 * aconteceu pela última vez, percorrendo compras e pagamentos em ordem.
 */
export function ultimoZerado(
  compras: CompraFiado[],
  pagamentos: Pagamento[],
): DataISO | undefined {
  type Evento = { data: DataISO; delta: number; ordem: number };
  const eventos: Evento[] = [
    ...compras.map((c) => ({ data: c.data, delta: c.total, ordem: 0 })),
    ...pagamentos.map((p) => ({ data: p.data, delta: -p.valor, ordem: 1 })),
  ].sort((a, b) =>
    a.data === b.data ? a.ordem - b.ordem : a.data.localeCompare(b.data),
  );
  let saldo = 0;
  let zerado: DataISO | undefined;
  for (const e of eventos) {
    saldo = Math.round((saldo + e.delta) * 100) / 100;
    if (e.delta < 0 && saldo <= 0) zerado = e.data;
  }
  return zerado;
}
