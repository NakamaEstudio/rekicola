// Endereço do cliente (R37): CEP, "onde estou" e documento.
// A consulta de CEP pela internet está em lib/endereco-online.ts; a tabela
// daqui responde na hora (e sem sinal) para as cidades das rotas.

import { simples } from "../busca";

export type Cidade = { nome: string; uf: string; lat: number; lng: number; faixas: [number, number][] };

/** Cidades das rotas, com as faixas de CEP (5 primeiros dígitos) e o centro. */
export const CIDADES: Cidade[] = [
  { nome: "Itapema", uf: "SC", lat: -27.0903, lng: -48.6114, faixas: [[88220, 88220]] },
  { nome: "Porto Belo", uf: "SC", lat: -27.1578, lng: -48.5531, faixas: [[88210, 88210]] },
  { nome: "Bombinhas", uf: "SC", lat: -27.1388, lng: -48.5164, faixas: [[88215, 88215]] },
  { nome: "Tijucas", uf: "SC", lat: -27.2413, lng: -48.6336, faixas: [[88200, 88200]] },
  { nome: "Itajaí", uf: "SC", lat: -26.9078, lng: -48.6619, faixas: [[88300, 88319]] },
  { nome: "Balneário Camboriú", uf: "SC", lat: -26.9906, lng: -48.6347, faixas: [[88330, 88339]] },
  { nome: "Camboriú", uf: "SC", lat: -27.0254, lng: -48.6541, faixas: [[88340, 88349]] },
  { nome: "São José", uf: "SC", lat: -27.5954, lng: -48.6156, faixas: [[88100, 88124]] },
  { nome: "Biguaçu", uf: "SC", lat: -27.494, lng: -48.655, faixas: [[88160, 88164]] },
  { nome: "Palhoça", uf: "SC", lat: -27.6455, lng: -48.6697, faixas: [[88130, 88139]] },
  { nome: "Florianópolis", uf: "SC", lat: -27.5954, lng: -48.548, faixas: [[88000, 88099]] },
];

export function soDigitos(texto: string) {
  return texto.replace(/\D/g, "");
}

/** "88220000" → "88220-000" enquanto digita. */
export function mascaraCep(texto: string) {
  const d = soDigitos(texto).slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
}

/** CEP completo (8 dígitos) → cidade da tabela, ou nada. */
export function cidadePorCep(cep: string): Cidade | undefined {
  const d = soDigitos(cep);
  if (d.length !== 8) return undefined;
  const prefixo = Number(d.slice(0, 5));
  return CIDADES.find((c) => c.faixas.some(([de, ate]) => prefixo >= de && prefixo <= ate));
}

export function cidadePorNome(nome: string): Cidade | undefined {
  const alvo = simples(nome);
  return CIDADES.find((c) => simples(c.nome) === alvo);
}

/** Cidade mais perto de uma posição (para o "onde estou"). */
export function cidadeMaisPerto(lat: number, lng: number): Cidade {
  return [...CIDADES].sort(
    (a, b) => (a.lat - lat) ** 2 + (a.lng - lng) ** 2 - ((b.lat - lat) ** 2 + (b.lng - lng) ** 2),
  )[0];
}

/** A cidade da rota que cobre a posição (até uns 15 km do centro), ou nada. */
export function cidadePerto(lat: number, lng: number): Cidade | undefined {
  const c = cidadeMaisPerto(lat, lng);
  return Math.hypot(c.lat - lat, c.lng - lng) < 0.15 ? c : undefined;
}

/** CPF (11 dígitos) ou CNPJ (14) com pontuação enquanto digita. */
export function mascaraDocumento(texto: string) {
  const d = soDigitos(texto).slice(0, 14);
  if (d.length <= 11) {
    return d
      .replace(/^(\d{3})(\d)/, "$1.$2")
      .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
      .replace(/\.(\d{3})(\d{1,2})$/, ".$1-$2");
  }
  return d
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1/$2")
    .replace(/(\d{4})(\d{1,2})$/, "$1-$2");
}

export function tipoDocumento(texto: string): "CPF" | "CNPJ" | undefined {
  const n = soDigitos(texto).length;
  return n === 11 ? "CPF" : n === 14 ? "CNPJ" : undefined;
}

/** "47999990001" → "(47) 99999-0001". */
export function mascaraWhatsApp(texto: string) {
  const d = soDigitos(texto).slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}`;
}
