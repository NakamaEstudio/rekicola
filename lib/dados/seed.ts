// Dados de exemplo, fictícios, com ids fixos para a tela ser igual em
// qualquer aparelho. Cidades e tipo de cliente vêm dos wireframes.
// Total, custo e lucro das vendas saem de calcularVenda, nunca digitados.
import { vencimentoPadrao } from "../domain/datas";
import { calcularVenda, precoSugerido, type FormaPagamento } from "../domain/preco";
import type {
  Cliente,
  DiaRota,
  DocumentoFiscal,
  ItemVenda,
  Observacao,
  PagamentoFiado,
  Perfil,
  Produto,
  Rota,
  Venda,
} from "./tipos";

/** Data do protótipo. Fixa: o app não lê o relógio para montar a tela. */
export const HOJE = "2026-12-17";

export const perfis: Perfil[] = [
  { id: "p-renato", nome: "Renato", papel: "dono", email: "renato@rekicola.com.br", whatsapp: "47999990001" },
  { id: "p-esposa", nome: "Esposa", papel: "admin", email: "adm@rekicola.com.br", whatsapp: "47999990002" },
  { id: "p-mae", nome: "Mãe", papel: "contadora", email: "contabil@rekicola.com.br", whatsapp: "47999990003" },
];

export const rotas: Rota[] = [
  { id: "r-litoral", nome: "Litoral Norte", cidades: ["Itapema", "Porto Belo", "Bombinhas"], repeticao: "toda quinta", cor: "#00BCAA" },
  { id: "r-floripa", nome: "Grande Floripa", cidades: ["São José", "Biguaçu"], repeticao: "toda segunda", cor: "#1B365D" },
  { id: "r-tijucas", nome: "Tijucas", cidades: ["Tijucas"], repeticao: "toda terça", cor: "#E8A33D" },
  { id: "r-palhoca", nome: "Palhoça", cidades: ["Palhoça"], repeticao: "a cada 15 dias, quarta", cor: "#7A8CA5" },
  { id: "r-itajai", nome: "Itajaí e BC", cidades: ["Itajaí", "Balneário Camboriú"], repeticao: "todo mês, dia 9", cor: "#D64545" },
];

export const clientes: Cliente[] = [
  { id: "c-costa", nome: "Móveis Costa", contato: "Sérgio", whatsapp: "47991110001", bairro: "Meia Praia", cidade: "Itapema", lat: -27.1075, lng: -48.6012, ativo: true },
  { id: "c-silva", nome: "Marcenaria Silva", contato: "Joana", whatsapp: "47991110002", bairro: "Centro", cidade: "Itapema", lat: -27.0905, lng: -48.6115, ativo: true },
  { id: "c-oficina", nome: "Oficina do Móvel", contato: "Paulo", whatsapp: "47991110003", bairro: "Morretes", cidade: "Itapema", lat: -27.0742, lng: -48.6258, ativo: true },
  { id: "c-leal", nome: "Estofados Leal", contato: "Rita", whatsapp: "47991110004", bairro: "Casa Branca", cidade: "Itapema", lat: -27.1198, lng: -48.5935, ativo: true },
  { id: "c-pinho", nome: "Marcenaria Bom Pinho", contato: "Ademir", whatsapp: "47991110005", bairro: "Centro", cidade: "Porto Belo", lat: -27.1578, lng: -48.5531, ativo: true },
  { id: "c-marazul", nome: "Planejados Mar Azul", contato: "Fernanda", whatsapp: "47991110006", bairro: "Perequê", cidade: "Porto Belo", lat: -27.1432, lng: -48.5702, ativo: true },
  { id: "c-zimmer", nome: "Móveis Zimmermann", contato: "Otto", whatsapp: "47991110007", bairro: "Alto Perequê", cidade: "Porto Belo", lat: -27.1501, lng: -48.5822, ativo: true },
  { id: "c-vado", nome: "Marcenaria do Vado", contato: "Osvaldo", whatsapp: "47991110008", bairro: "Centro", cidade: "Bombinhas", lat: -27.1388, lng: -48.5164, ativo: true },
  { id: "c-viva", nome: "Ateliê Madeira Viva", contato: "Lia", whatsapp: "47991110009", bairro: "Zimbros", cidade: "Bombinhas", lat: -27.1931, lng: -48.5262, ativo: true },
  { id: "c-casa", nome: "Casa & Cozinha Planejados", contato: "Márcio", whatsapp: "47991110010", bairro: "Mariscal", cidade: "Bombinhas", lat: -27.1675, lng: -48.5011, ativo: true },
  // Fora da rota de quinta (entram "só hoje" pelo R05)
  { id: "c-tijucana", nome: "Marcenaria Tijucana", contato: "Valdir", whatsapp: "47991110011", bairro: "Centro", cidade: "Tijucas", lat: -27.2413, lng: -48.6336, ativo: true },
  { id: "c-kraus", nome: "Móveis Kraus", contato: "Helga", whatsapp: "47991110012", bairro: "Joaia", cidade: "Tijucas", lat: -27.2318, lng: -48.6402, ativo: true },
  { id: "c-rio", nome: "Rio Camboriú Móveis", contato: "Tiago", whatsapp: "47991110013", bairro: "Centro", cidade: "Camboriú", lat: -27.0254, lng: -48.6541, ativo: true },
];

export const produtos: Produto[] = [
  { id: "pr-57", sku: "57", nome: "Cola de contato 2,8\u00a0kg", categoria: "Colas", custo: 62, margem: 0.2, minimo: 10, estoque: 14 },
  { id: "pr-12", sku: "12", nome: "Cola PVA 5\u00a0kg", categoria: "Colas", custo: 41, margem: 0.2, minimo: 8, estoque: 9 },
  { id: "pr-45", sku: "45", nome: "Cola instantânea 100\u00a0g", categoria: "Colas", custo: 7.9, margem: 0.3, minimo: 20, estoque: 34 },
  { id: "pr-3", sku: "3", nome: "Fita de borda branca 22\u00a0mm · 50\u00a0m", categoria: "Fitas de borda", custo: 18, margem: 0.2, minimo: 20, estoque: 12 },
  { id: "pr-8", sku: "8", nome: "Fita de borda carvalho 22\u00a0mm · 50\u00a0m", categoria: "Fitas de borda", custo: 21, margem: 0.2, minimo: 15, estoque: 28 },
  { id: "pr-21", sku: "21", nome: "Silicone transparente 280\u00a0g", categoria: "Silicones", custo: 14.5, margem: 0.25, minimo: 24, estoque: 60 },
  { id: "pr-34", sku: "34", nome: "Fita dupla face 19\u00a0mm", categoria: "Fitas", custo: 9.8, margem: 0.2, minimo: 30, estoque: 45 },
  { id: "pr-15", sku: "15", nome: "Corrediça telescópica 45\u00a0cm (par)", categoria: "Ferragens", custo: 23, margem: 0.2, minimo: 12, estoque: 5 },
  { id: "pr-71", sku: "71", nome: "Parafuso 4x40 · cx 500", categoria: "Ferragens", custo: 19, margem: 0.2, minimo: 10, estoque: 22 },
  { id: "pr-60", sku: "60", nome: "Lixa grão 120 · 50\u00a0un", categoria: "Abrasivos", custo: 32, margem: 0.2, minimo: 6, estoque: 7 },
];

function item(sku: string, qtd: number): ItemVenda {
  const p = produtos.find((x) => x.sku === sku);
  if (!p) throw new Error(`Produto ${sku} não existe no seed`);
  return { produtoId: p.id, sku, nome: p.nome, qtd, preco: precoSugerido(p.custo, p.margem), custo: p.custo };
}

function venda(
  id: string,
  clienteId: string,
  data: string,
  forma: FormaPagamento,
  documento: DocumentoFiscal,
  itens: ItemVenda[],
): Venda {
  const r = calcularVenda(itens, { impostoOn: true, taxaOn: true, forma });
  return {
    id,
    clienteId,
    data,
    forma,
    documento,
    itens,
    impostoOn: true,
    taxaOn: true,
    total: r.total,
    custo: r.custo,
    lucro: r.lucro,
    vencimento: forma === "fiado" ? vencimentoPadrao(data) : undefined,
    status: "ativa",
  };
}

// Bom Pinho: zerou em setembro e voltou a dever em outubro → atrasado
const v100 = venda("v-100", "c-pinho", "2026-08-20", "fiado", "sem_nota", [item("57", 3), item("34", 10)]);
// Vado: comprou fiado em novembro e pagou tudo → em dia
const v105 = venda("v-105", "c-vado", "2026-11-26", "fiado", "sem_nota", [item("21", 12), item("45", 6)]);

export const vendas: Venda[] = [
  v100,
  venda("v-101", "c-pinho", "2026-10-15", "fiado", "sem_nota", [item("57", 4), item("3", 8)]),
  venda("v-102", "c-pinho", "2026-11-12", "fiado", "sem_nota", [item("12", 4), item("21", 6)]),
  // Silva: fiado de novembro pago em parte → atrasado
  venda("v-103", "c-silva", "2026-11-19", "fiado", "nf", [item("57", 6), item("3", 10)]),
  // Mar Azul: comprou em dezembro, vence em janeiro → em aberto
  venda("v-104", "c-marazul", "2026-12-03", "fiado", "sem_nota", [item("57", 5), item("8", 12), item("71", 4)]),
  v105,
  // Ateliê: só à vista, última compra em julho → perto de inativar (R40)
  venda("v-106", "c-viva", "2026-07-30", "pix_pf", "sem_nota", [item("45", 10), item("60", 2)]),
  venda("v-107", "c-zimmer", "2026-12-10", "pix_pj", "nf", [item("15", 10), item("71", 6)]),
  // Casa & Cozinha: fiado de novembro → atrasado
  venda("v-108", "c-casa", "2026-11-26", "fiado", "sem_nota", [item("21", 14), item("34", 8)]),
  // Leal: comprou em outubro, à vista → "sem comprar há +45 dias"
  venda("v-109", "c-leal", "2026-10-22", "dinheiro", "sem_nota", [item("12", 2), item("60", 1)]),
  // Hoje
  { ...venda("v-201", "c-costa", HOJE, "pix_pj", "cupom", [item("57", 3), item("21", 6), item("34", 5)]), hora: "08:40" },
  { ...venda("v-202", "c-oficina", HOJE, "fiado", "sem_nota", [item("12", 6), item("8", 10), item("15", 6)]), hora: "10:15" },
];

export const pagamentos: PagamentoFiado[] = [
  { id: "pg-0", clienteId: "c-pinho", data: "2026-09-04", valor: v100.total, forma: "dinheiro" },
  { id: "pg-1", clienteId: "c-silva", data: "2026-12-01", valor: 500, forma: "pix_pj", documento: "nf" },
  { id: "pg-2", clienteId: "c-vado", data: "2026-12-10", valor: v105.total, forma: "dinheiro" },
];

export const observacoes: Observacao[] = [
  { id: "o-1", clienteId: "c-zimmer", etiqueta: "faltou", texto: "Levar 2 cx de cola de contato 2,8 kg", data: "2026-12-10" },
  { id: "o-2", clienteId: "c-pinho", etiqueta: "geral", texto: "Cobrar o fiado de outubro", data: "2026-12-10" },
  { id: "o-3", clienteId: "c-casa", etiqueta: "preco", texto: "Concorrente cobra R$ 38 no silicone", data: "2026-12-03" },
];

export const diaDeHoje: DiaRota = {
  id: "d-hoje",
  rotaId: "r-litoral",
  data: HOJE,
  fechado: false,
  custos: { gasolina: 0, almoco: 0, outros: 0 },
  visitas: [
    { id: "vi-1", clienteId: "c-costa", ordem: 1, resultado: "comprou", vendaId: "v-201" },
    { id: "vi-2", clienteId: "c-silva", ordem: 2, resultado: "visitado" },
    { id: "vi-3", clienteId: "c-oficina", ordem: 3, resultado: "comprou", vendaId: "v-202" },
    { id: "vi-4", clienteId: "c-leal", ordem: 4, resultado: "a_visitar", foraDaRota: true },
    { id: "vi-5", clienteId: "c-zimmer", ordem: 5, resultado: "a_visitar" },
    { id: "vi-6", clienteId: "c-marazul", ordem: 6, resultado: "a_visitar" },
    { id: "vi-7", clienteId: "c-pinho", ordem: 7, resultado: "a_visitar" },
    { id: "vi-8", clienteId: "c-vado", ordem: 8, resultado: "a_visitar" },
    { id: "vi-9", clienteId: "c-casa", ordem: 9, resultado: "a_visitar" },
    { id: "vi-10", clienteId: "c-viva", ordem: 10, resultado: "a_visitar" },
  ],
};
