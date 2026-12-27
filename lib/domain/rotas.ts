// Repetição das rotas no calendário (R02, R03), como no Google Agenda: sempre
// por dia da semana, nunca por dia fixo do mês (que cai em sábado ou feriado).
import { type DataISO, dataComAno, diaDaSemana, diasEntre, somarDias, somarMeses } from "./datas";

/** Qual semana do mês: "2ª terça", "última sexta". */
export type SemanaDoMes = 1 | 2 | 3 | 4 | "ultima";

/** Sem fim, a rota se repete para sempre. */
export type Fim = { tipo: "data"; ate: DataISO } | { tipo: "vezes"; n: number };

export type Regra = {
  /** A cada N semanas (nos dias marcados) ou N meses (na semana e no dia marcados). */
  cada: "semana" | "mes";
  intervalo: number;
  /** Dias da semana, 0 = domingo. Pelo menos um. */
  dias: number[];
  /** Só quando `cada` é "mes". */
  semana?: SemanaDoMes;
  /** Vale a partir daqui; a semana (ou o mês) desta data é a primeira da contagem. */
  inicio: DataISO;
  fim?: Fim;
};

/** Uma data fora da regra: mudou de dia (`para`) ou foi pulada (sem `para`). */
export type Excecao = { de: DataISO; para?: DataISO };

export type Repeticao = Regra & {
  excecoes?: Excecao[];
  /** Regras de antes de um "esta e as próximas", já com fim; valem até acabar. */
  anteriores?: Regra[];
};

/** Ao mudar uma data: só ela, ela e as seguintes, ou a regra inteira. */
export type Escopo = "so" | "proximas" | "todas";

const DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
/** Segunda primeiro, domingo por último. */
const ordem = (dias: number[]) => [...new Set(dias)].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
const masculino = (dia: number) => dia === 0 || dia === 6;
const domingoDe = (data: DataISO) => somarDias(data, -diaDaSemana(data));
const mesDe = (data: DataISO) => `${data.slice(0, 7)}-01`;
const mesesEntre = (de: DataISO, ate: DataISO) =>
  (Number(ate.slice(0, 4)) - Number(de.slice(0, 4))) * 12 + Number(ate.slice(5, 7)) - Number(de.slice(5, 7));

/** Em que semana do mês a data cai; a 5ª vez conta como "última". */
export function semanaDoMesDe(data: DataISO): SemanaDoMes {
  const n = Math.ceil(Number(data.slice(8)) / 7);
  return n > 4 ? "ultima" : (n as SemanaDoMes);
}

/** A regra sem olhar o fim. */
function noPadrao(g: Regra, data: DataISO) {
  if (data < g.inicio || !g.dias.includes(diaDaSemana(data))) return false;
  const n = Math.max(1, g.intervalo);
  if (g.cada === "semana") return (diasEntre(domingoDe(g.inicio), domingoDe(data)) / 7) % n === 0;
  if (mesesEntre(g.inicio, data) % n !== 0) return false;
  return g.semana === "ultima"
    ? somarDias(data, 7).slice(0, 7) !== data.slice(0, 7)
    : Math.ceil(Number(data.slice(8)) / 7) === (g.semana ?? 1);
}

/** Quantas vezes o padrão cai de `inicio` até `ate`, parando em `teto`. */
function contar(g: Regra, ate: DataISO, teto = Infinity) {
  let n = 0;
  for (let d = g.inicio; d <= ate && n < teto; d = somarDias(d, 1)) if (noPadrao(g, d)) n++;
  return n;
}

function naRegra(g: Regra, data: DataISO) {
  if (!noPadrao(g, data)) return false;
  if (g.fim?.tipo === "data") return data <= g.fim.ate;
  if (g.fim?.tipo === "vezes") return contar(g, data, g.fim.n + 1) <= g.fim.n;
  return true;
}

const regrasDe = (r: Repeticao): Regra[] => [r, ...(r.anteriores ?? [])];

/** A rota passa nesta data? Exceção (mudada ou pulada) vale mais que a regra. */
export function aconteceEm(r: Repeticao, data: DataISO) {
  const excecoes = r.excecoes ?? [];
  if (excecoes.some((x) => x.para === data)) return true;
  if (excecoes.some((x) => x.de === data)) return false;
  return regrasDe(r).some((g) => naRegra(g, data));
}

/** De onde veio a data: a original, se ela foi mudada só uma vez. */
export function origemDe(r: Repeticao, data: DataISO): DataISO {
  return r.excecoes?.find((x) => x.para === data)?.de ?? data;
}

/** A próxima vez, contando a partir de `de` (inclusive). Sem resposta se a rota já acabou. */
export function proximaData(r: Repeticao, de: DataISO): DataISO | undefined {
  // Dois anos cobrem "a cada 12 meses" e param em quem tem fim
  for (let i = 0, data = de; i < 800; i++, data = somarDias(data, 1)) if (aconteceEm(r, data)) return data;
}

const lista = (itens: string[]) =>
  itens.length > 1 ? `${itens.slice(0, -1).join(", ")} e ${itens.at(-1)}` : (itens[0] ?? "");

/** "toda quinta", "quarta, a cada 2 semanas", "2ª sexta do mês", "a cada 3 semanas, segunda e quarta". */
export function textoRepeticao(r: Regra) {
  const dias = ordem(r.dias);
  const nomes = lista(dias.map((d) => DIAS[d]));
  const homem = masculino(dias[0] ?? 1);
  const n = Math.max(1, r.intervalo);
  let texto: string;
  if (r.cada === "mes") {
    const qual = r.semana === "ultima" ? (homem ? "último" : "última") : `${r.semana ?? 1}${homem ? "º" : "ª"}`;
    texto = n === 1 ? `${qual} ${nomes} do mês` : `${qual} ${nomes}, a cada ${n} meses`;
  } else if (n === 1) texto = `${homem ? "todo" : "toda"} ${nomes}`;
  else texto = dias.length === 1 ? `${nomes}, a cada ${n} semanas` : `a cada ${n} semanas, ${nomes}`;
  if (r.fim?.tipo === "data") return `${texto}, até ${dataComAno(r.fim.ate)}`;
  if (r.fim?.tipo === "vezes") return `${texto}, ${r.fim.n} ${r.fim.n === 1 ? "vez" : "vezes"}`;
  return texto;
}

/** Primeira data em que as duas caem juntas nos próximos 90 dias, se houver. */
export function choque(a: Repeticao, b: Repeticao, de: DataISO): DataISO | undefined {
  for (let i = 0; i < 90; i++) {
    const data = somarDias(de, i);
    if (aconteceEm(a, data) && aconteceEm(b, data)) return data;
  }
}

/** Só as exceções que ainda apontam para uma data da regra. */
function limpar(r: Repeticao): Repeticao {
  const excecoes = (r.excecoes ?? []).filter((x) => regrasDe(r).some((g) => naRegra(g, x.de)));
  const anteriores = r.anteriores?.length ? r.anteriores : undefined;
  return { ...r, excecoes: excecoes.length ? excecoes : undefined, anteriores };
}

/**
 * Troca a regra pelo formulário ("todas"): o primeiro dia vira a primeira
 * data que a regra dá, e o que foi mudado à mão continua se ainda fizer sentido.
 */
export function comRegra(nova: Regra, atual?: Repeticao): Repeticao {
  const inicio = proximaData({ ...nova, fim: undefined }, nova.inicio) ?? nova.inicio;
  return limpar({ ...nova, inicio, excecoes: atual?.excecoes, anteriores: atual?.anteriores });
}

/** A regra com o dia de `de` trocado pelo de `para`, contando a partir de `para`. */
function trocarDia(g: Regra, de: DataISO, para: DataISO): Regra {
  if (g.cada === "mes") return { ...g, dias: [diaDaSemana(para)], semana: semanaDoMesDe(para), inicio: para };
  const dias = ordem([...g.dias.filter((d) => d !== diaDaSemana(de)), diaDaSemana(para)]);
  return { ...g, dias, inicio: para };
}

/** Encerra a regra na véspera de `data`; some se não sobrar nenhuma vez. */
function encerrar(g: Regra, data: DataISO): Regra | undefined {
  const vespera = somarDias(data, -1);
  if (g.inicio > vespera) return;
  if (g.fim?.tipo === "vezes") {
    const n = contar(g, vespera, g.fim.n);
    return n > 0 ? { ...g, fim: { tipo: "vezes", n } } : undefined;
  }
  return { ...g, fim: { tipo: "data", ate: g.fim && g.fim.ate < vespera ? g.fim.ate : vespera } };
}

/**
 * Muda a data de uma ocorrência (R03). `para` vazio só vale em "so" e pula a
 * data. "proximas" encerra o que havia na véspera e continua pela data nova;
 * "todas" troca o dia na regra inteira.
 */
export function mudarData(r: Repeticao, data: DataISO, para: DataISO | undefined, escopo: Escopo): Repeticao {
  const de = origemDe(r, data);
  const outras = (r.excecoes ?? []).filter((x) => x.de !== de);
  if (escopo === "so" || !para) {
    const excecoes = para === de ? outras : [...outras, para ? { de, para } : { de }];
    return { ...r, excecoes: excecoes.length ? excecoes : undefined };
  }
  const principal: Regra = { cada: r.cada, intervalo: r.intervalo, dias: r.dias, semana: r.semana, inicio: r.inicio, fim: r.fim };
  const regras: Regra[] = [principal, ...(r.anteriores ?? [])];
  const g = regras.find((x) => naRegra(x, de)) ?? principal;
  const nova = trocarDia(g, de, para);

  if (escopo === "proximas") {
    const anteriores = regras.map((x) => encerrar(x, de)).filter((x) => x !== undefined);
    // Rota com mais de um dia e data nova mais adiante: os outros dias seguem no meio do caminho
    const outros = g.cada === "semana" ? g.dias.filter((d) => d !== diaDaSemana(de)) : [];
    const ponte: Regra | undefined =
      outros.length > 0 && para > de ? { ...g, dias: outros, inicio: de, fim: { tipo: "data", ate: somarDias(para, -1) } } : undefined;
    if (ponte) anteriores.push(ponte);
    // As vezes que já passaram saem da conta
    const feitas = g.fim?.tipo === "vezes" ? contar(g, somarDias(de, -1), g.fim.n) + (ponte ? contar(ponte, somarDias(para, -1)) : 0) : 0;
    const fim: Fim | undefined = g.fim?.tipo === "vezes" ? { tipo: "vezes", n: Math.max(1, g.fim.n - feitas) } : g.fim;
    return limpar({ ...nova, fim, anteriores, excecoes: outras.filter((x) => x.de < de) });
  }

  // "todas": volta o começo de período em período, sem passar do começo antigo
  const n = Math.max(1, g.intervalo);
  let inicio = para;
  if (g.cada === "semana") {
    // Pela semana, para os outros dias da primeira semana não ficarem de fora
    let semana = domingoDe(para);
    while (somarDias(semana, -7 * n) >= domingoDe(g.inicio)) semana = somarDias(semana, -7 * n);
    inicio = semana > g.inicio ? semana : g.inicio;
  } else {
    let mes = mesDe(para);
    while (somarMeses(mes, -n) >= mesDe(g.inicio)) mes = somarMeses(mes, -n);
    inicio = mes > g.inicio ? mes : g.inicio;
  }
  const [nova0, ...resto] = regras.map((x) => (x === g ? { ...nova, inicio } : x));
  return limpar({ ...nova0, anteriores: resto, excecoes: outras });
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
