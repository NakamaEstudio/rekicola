// Fechamento do dia de rota (R09, R10, R11).

export const DESGASTE_CARRO = 40; // R10: fixo por dia de rota

export type ResultadoVisita = "a_visitar" | "visitado" | "comprou";

export type CustosDia = {
  gasolina: number;
  almoco: number;
  outros: number;
  outrosDescricao?: string;
};

export type VisitaResumo = {
  resultado: ResultadoVisita;
  vendido?: number;
  lucro?: number;
};

export function fecharDia(visitas: VisitaResumo[], custos: CustosDia) {
  const visitados = visitas.filter((v) => v.resultado !== "a_visitar").length;
  const compraram = visitas.filter((v) => v.resultado === "comprou");
  const vendido = compraram.reduce((s, v) => s + (v.vendido ?? 0), 0);
  const lucroVendas = compraram.reduce((s, v) => s + (v.lucro ?? 0), 0);
  const totalCustos =
    custos.gasolina + DESGASTE_CARRO + custos.almoco + custos.outros;
  return {
    total: visitas.length,
    visitados,
    compraram: compraram.length,
    faltam: visitas.length - visitados,
    vendido,
    lucroVendas,
    totalCustos,
    lucroLiquido: lucroVendas - totalCustos,
  };
}
