// Feriados nacionais do Brasil, para avisar quando a rota cai num deles.
// Carnaval e Corpus Christi são ponto facultativo: entram marcados como tal.
import { type DataISO, somarDias } from "./datas";

export type Feriado = { data: DataISO; nome: string; facultativo?: boolean };

/** Domingo de Páscoa (cálculo de Meeus/Jones/Butcher, calendário gregoriano). */
export function pascoa(ano: number): DataISO {
  const a = ano % 19;
  const b = Math.floor(ano / 100);
  const c = ano % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return `${ano}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

const FIXOS: [string, string][] = [
  ["01-01", "Confraternização Universal"],
  ["04-21", "Tiradentes"],
  ["05-01", "Dia do Trabalho"],
  ["09-07", "Independência"],
  ["10-12", "Nossa Senhora Aparecida"],
  ["11-02", "Finados"],
  ["11-15", "Proclamação da República"],
  ["11-20", "Consciência Negra"],
  ["12-25", "Natal"],
];

export function feriadosDoAno(ano: number): Feriado[] {
  const p = pascoa(ano);
  return [
    ...FIXOS.map(([dia, nome]) => ({ data: `${ano}-${dia}`, nome })),
    { data: somarDias(p, -2), nome: "Sexta-feira Santa" },
    { data: somarDias(p, -48), nome: "Carnaval", facultativo: true },
    { data: somarDias(p, -47), nome: "Carnaval", facultativo: true },
    { data: somarDias(p, 60), nome: "Corpus Christi", facultativo: true },
  ].sort((a, b) => a.data.localeCompare(b.data));
}

export function feriadoEm(data: DataISO): Feriado | undefined {
  return feriadosDoAno(Number(data.slice(0, 4))).find((f) => f.data === data);
}

/** "Feriado: Natal" ou "Ponto facultativo: Carnaval". */
export function textoFeriado(f: Feriado) {
  return `${f.facultativo ? "Ponto facultativo" : "Feriado"}: ${f.nome}`;
}
