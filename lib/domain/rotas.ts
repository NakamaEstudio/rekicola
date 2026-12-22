// Repetição das rotas no calendário (R02, R03), como no Google Agenda: uma
// data de início e de quanto em quanto tempo se repete.
import { type DataISO, diaDaSemana, diasEntre, nomeDiaSemana, somarDias, somarMeses } from "./datas";

export type TipoRepeticao = "semanal" | "quinzenal" | "mensal";

export type Repeticao = {
  tipo: TipoRepeticao;
  /** Primeira data. O dia da semana (ou do mês) sai daqui. */
  inicio: DataISO;
};

export function aconteceEm({ tipo, inicio }: Repeticao, data: DataISO) {
  if (data < inicio) return false;
  if (tipo === "mensal") {
    const meses =
      (Number(data.slice(0, 4)) - Number(inicio.slice(0, 4))) * 12 + Number(data.slice(5, 7)) - Number(inicio.slice(5, 7));
    // Dia 31 cai no último dia dos meses mais curtos
    return somarMeses(inicio, meses) === data;
  }
  return diasEntre(inicio, data) % (tipo === "semanal" ? 7 : 14) === 0;
}

/** A próxima vez, contando a partir de `de` (inclusive). */
export function proximaData(r: Repeticao, de: DataISO): DataISO {
  let data = de > r.inicio ? de : r.inicio;
  while (!aconteceEm(r, data)) data = somarDias(data, 1);
  return data;
}

/** "toda quinta", "a cada 15 dias, quarta", "todo mês, dia 9". */
export function textoRepeticao({ tipo, inicio }: Repeticao) {
  const dia = nomeDiaSemana(inicio);
  if (tipo === "mensal") return `todo mês, dia ${Number(inicio.slice(8))}`;
  if (tipo === "quinzenal") return `a cada 15 dias, ${dia}`;
  return `${[0, 6].includes(diaDaSemana(inicio)) ? "todo" : "toda"} ${dia}`;
}

/** Primeira data em que as duas caem juntas nos próximos 90 dias, se houver. */
export function choque(a: Repeticao, b: Repeticao, de: DataISO): DataISO | undefined {
  for (let i = 0; i < 90; i++) {
    const data = somarDias(de, i);
    if (aconteceEm(a, data) && aconteceEm(b, data)) return data;
  }
}

/** Semanas do mês, de domingo a sábado; vazio onde o dia é de outro mês. */
export function semanasDoMes(mes: DataISO): (DataISO | null)[][] {
  const primeiro = `${mes.slice(0, 7)}-01`;
  const total = diasEntre(primeiro, somarMeses(primeiro, 1));
  const casas: (DataISO | null)[] = [
    ...Array<null>(diaDaSemana(primeiro)).fill(null),
    ...Array.from({ length: total }, (_, i) => somarDias(primeiro, i)),
  ];
  while (casas.length % 7) casas.push(null);
  return Array.from({ length: casas.length / 7 }, (_, i) => casas.slice(i * 7, i * 7 + 7));
}

/** R02: rota grande vira 1 e 2, cortando o mapa ao meio no sentido mais comprido. */
export function dividirEmDuas<T extends { lat: number; lng: number }>(clientes: T[]): [T[], T[]] {
  const extensao = (eixo: "lat" | "lng") => {
    const v = clientes.map((c) => c[eixo]);
    return Math.max(...v) - Math.min(...v);
  };
  const eixo = extensao("lat") >= extensao("lng") ? "lat" : "lng";
  const ordem = [...clientes].sort((a, b) => b[eixo] - a[eixo]);
  const meio = Math.ceil(ordem.length / 2);
  return [ordem.slice(0, meio), ordem.slice(meio)];
}
