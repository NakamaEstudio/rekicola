// Busca de texto do app: ignora acento, maiúscula e espaço especial (os
// nomes de produto usam espaço que não quebra, "2,8 kg").
export function simples(texto: string) {
  return texto
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Todas as palavras digitadas aparecem no texto, em qualquer ordem. */
export function contem(texto: string, busca: string) {
  const alvo = simples(texto);
  return simples(busca)
    .split(" ")
    .every((p) => alvo.includes(p));
}
