// Datas no formato ISO "AAAA-MM-DD". Nenhuma função lê o relógio:
// quem chama passa "hoje", e assim o protótipo é previsível e testável.

export type DataISO = string;

const MS_DIA = 86_400_000;

function partes(data: DataISO) {
  const [ano, mes, dia] = data.split("-").map(Number);
  return { ano, mes, dia };
}

function paraUTC(data: DataISO) {
  const { ano, mes, dia } = partes(data);
  return Date.UTC(ano, mes - 1, dia);
}

function deUTC(ms: number): DataISO {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Dias de `de` até `ate` (positivo se `ate` vem depois). */
export function diasEntre(de: DataISO, ate: DataISO) {
  return Math.round((paraUTC(ate) - paraUTC(de)) / MS_DIA);
}

export function somarDias(data: DataISO, dias: number): DataISO {
  return deUTC(paraUTC(data) + dias * MS_DIA);
}

/** Soma meses mantendo o dia; se o mês não tiver o dia, usa o último. */
export function somarMeses(data: DataISO, meses: number): DataISO {
  const { ano, mes, dia } = partes(data);
  const alvo = new Date(Date.UTC(ano, mes - 1 + meses, 1));
  const ultimo = new Date(
    Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0),
  ).getUTCDate();
  alvo.setUTCDate(Math.min(dia, ultimo));
  return deUTC(alvo.getTime());
}

/** R22: o fiado vence no dia 5 do mês seguinte à compra. */
export function vencimentoPadrao(dataCompra: DataISO): DataISO {
  const { ano, mes } = partes(dataCompra);
  return deUTC(Date.UTC(ano, mes, 5));
}

const SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const SEMANA_LONGA = [
  "domingo",
  "segunda",
  "terça",
  "quarta",
  "quinta",
  "sexta",
  "sábado",
];
const MESES = [
  "jan",
  "fev",
  "mar",
  "abr",
  "mai",
  "jun",
  "jul",
  "ago",
  "set",
  "out",
  "nov",
  "dez",
];

export function diaDaSemana(data: DataISO) {
  return new Date(paraUTC(data)).getUTCDay();
}

/** "qui, 17 dez" */
export function dataCurta(data: DataISO) {
  const { mes, dia } = partes(data);
  return `${SEMANA.at(diaDaSemana(data))}, ${dia} ${MESES.at(mes - 1)}`;
}

/** "17/12" */
export function diaMes(data: DataISO) {
  const { mes, dia } = partes(data);
  return `${String(dia).padStart(2, "0")}/${String(mes).padStart(2, "0")}`;
}

/** "17/12/26" */
export function dataComAno(data: DataISO) {
  return `${diaMes(data)}/${data.slice(2, 4)}`;
}

export function nomeDiaSemana(data: DataISO) {
  return SEMANA_LONGA.at(diaDaSemana(data)) ?? "";
}

/** "Quinta, 17 de dezembro" */
export function dataLonga(data: DataISO) {
  const { mes, dia } = partes(data);
  const nome = nomeDiaSemana(data);
  return `${nome.charAt(0).toUpperCase()}${nome.slice(1)}, ${dia} de ${MESES_LONGOS.at(mes - 1)}`;
}

const MESES_LONGOS = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

/** "dezembro de 2026" (cabeçalho do histórico). */
export function mesAno(data: DataISO) {
  const { ano, mes } = partes(data);
  return `${MESES_LONGOS.at(mes - 1)} de ${ano}`;
}

/** "hoje", "ontem", "há 12 dias". */
export function haQuanto(data: DataISO, hoje: DataISO) {
  const d = diasEntre(data, hoje);
  return d <= 0 ? "hoje" : d === 1 ? "ontem" : `há ${d} dias`;
}
