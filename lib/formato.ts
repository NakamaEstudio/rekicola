// Formatação em pt-BR. Só roda no navegador (o app é renderizado lá),
// então não há diferença entre servidor e cliente.
import type { DocumentoFiscal, FormaPagamento } from "./domain/preco";

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const brlCurto = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  maximumFractionDigits: 0,
});

export function moeda(v: number) {
  return brl.format(v);
}

/** Sem centavos, para números grandes de resumo. */
export function moedaCurta(v: number) {
  return brlCurto.format(Math.round(v));
}

export function pct(v: number) {
  return `${Math.round(v * 100)}%`;
}

/** Percentual com até 2 casas, para valor que o usuário digita: 0.1275 → "12,75%". */
export function pctExato(v: number) {
  return `${(Math.round(v * 10000) / 100).toLocaleString("pt-BR")}%`;
}

/** "1.240,50" → 1240.5. Aceita vírgula ou ponto. */
export function lerValor(texto: string) {
  const limpo = texto.replace(/[^\d,.-]/g, "");
  const normal = limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo;
  const n = Number(normal);
  return Number.isFinite(n) ? n : 0;
}

export const NOME_FORMA: Record<FormaPagamento, string> = {
  fiado: "Fiado",
  pix_pj: "PIX PJ",
  pix_pf: "PIX PF",
  dinheiro: "Dinheiro",
  cheque: "Cheque",
  cartao: "Cartão",
  boleto: "Boleto",
};

export const NOME_DOCUMENTO: Record<DocumentoFiscal, string> = {
  sem_nota: "Sem nota",
  nf: "Nota fiscal",
  cupom: "Cupom fiscal",
};

/** Saudação da mensagem pronta; o contato é opcional no cadastro (R37). */
export function oi(contato: string) {
  return contato.trim() ? `Oi, ${contato.trim()}!` : "Oi, tudo bem?";
}

export function linkWhatsApp(numero: string, texto: string) {
  return `https://wa.me/55${numero}?text=${encodeURIComponent(texto)}`;
}

export function linkMapa(lat: number, lng: number) {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

/**
 * Código na frente do nome, em todas as telas: "57 · Cola de contato 2,8 kg".
 * Item fora da lista não tem código e sai só com o nome.
 */
export function nomeComCodigo(p: { sku?: string; nome: string }) {
  return p.sku ? `${p.sku} · ${p.nome}` : p.nome;
}
