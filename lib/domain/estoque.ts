// Estoque: status e entrada rápida "quantidade x código" (R13, R46).

export type StatusEstoque = "repor" | "no_limite" | "ok";

/**
 * R46: Repor = abaixo do mínimo. "No limite" não está definido nos
 * wireframes; aqui vale do mínimo até 20% acima dele (suposição).
 */
export function statusEstoque(qtd: number, minimo: number): StatusEstoque {
  if (qtd < minimo) return "repor";
  if (qtd <= minimo + Math.max(1, Math.ceil(minimo * 0.2))) return "no_limite";
  return "ok";
}

/** R13: "6x57" → 6 unidades do código 57. Aceita espaços e "X" ou "*". */
export function lerEntradaRapida(texto: string) {
  const m = texto.trim().match(/^(\d+)\s*[xX*×]\s*([0-9A-Za-z-]+)$/);
  if (!m) return null;
  const qtd = Number(m[1]);
  if (qtd <= 0) return null;
  return { qtd, codigo: m[2].toUpperCase() };
}
