// A data do dia no fuso da empresa. Nunca toISOString(): às 21h em São Paulo
// ele já devolve o dia seguinte.
import type { DataISO } from "../domain/datas";

export const FUSO = "America/Sao_Paulo";

export function hojeLocal(agora: Date, fuso: string = FUSO): DataISO {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: fuso,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(agora) as DataISO;
}
