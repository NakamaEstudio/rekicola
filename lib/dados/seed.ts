// Dados de exemplo, fictícios, com ids fixos para a tela ser igual em
// qualquer aparelho. Cidades e tipo de cliente vêm dos wireframes.
// Total, custo e lucro das vendas saem de calcularVenda, nunca digitados.
import { somarDias, vencimentoPadrao } from "../domain/datas";
import { DESGASTE_CARRO } from "../domain/rota";
import { itensDaVenda } from "./fiscal";
import { calcularVenda, IMPOSTO_PADRAO, precoSugerido, TAXA_PADRAO, type FormaPagamento } from "../domain/preco";
import type {
  Cliente,
  Configuracao,
  DiaFechado,
  DiaRota,
  EmissaoNF,
  DocumentoFiscal,
  Fornecedor,
  ItemVenda,
  MovimentoEstoque,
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
  { id: "p-esposa", nome: "Marester", papel: "admin", email: "adm@rekicola.com.br", whatsapp: "47999990002" },
  { id: "p-mae", nome: "Mãe", papel: "contadora", email: "contabil@rekicola.com.br", whatsapp: "47999990003" },
];

export const rotas: Rota[] = [
  { id: "r-litoral", nome: "Litoral Norte", cidades: ["Itapema", "Porto Belo", "Bombinhas"], repeticao: { cada: "semana", intervalo: 1, dias: [4], inicio: "2026-02-05" }, cor: "#00BCAA" },
  { id: "r-floripa", nome: "Grande Floripa", cidades: ["São José", "Biguaçu"], repeticao: { cada: "semana", intervalo: 1, dias: [1], inicio: "2026-02-02" }, cor: "#1B365D" },
  { id: "r-tijucas", nome: "Tijucas", cidades: ["Tijucas"], repeticao: { cada: "semana", intervalo: 1, dias: [2], inicio: "2026-02-03" }, cor: "#E8A33D" },
  { id: "r-palhoca", nome: "Palhoça", cidades: ["Palhoça"], repeticao: { cada: "semana", intervalo: 2, dias: [3], inicio: "2026-02-04" }, cor: "#7A8CA5" },
  // Era "todo mês no dia 9" (sábado em 9/1): agora a 2ª sexta do mês
  { id: "r-itajai", nome: "Itajaí e BC", cidades: ["Itajaí", "Balneário Camboriú"], repeticao: { cada: "mes", intervalo: 1, dias: [5], semana: 2, inicio: "2026-02-13" }, cor: "#D64545" },
];

type Base = Omit<Cliente, "ativo"> & { ativo?: boolean };
const cli = (c: Base): Cliente => ({ ativo: true, ...c });

export const clientes: Cliente[] = [
  // Litoral Norte (rota de quinta, a de hoje)
  cli({ id: "c-costa", nome: "Móveis Costa", contato: "Sérgio", whatsapp: "47991110001", bairro: "Meia Praia", cidade: "Itapema", lat: -27.1097, lng: -48.6111, rotaId: "r-litoral", documento: "14.382.507/0001-21", endereco: { cep: "88220-000", rua: "Av. Nereu Ramos", numero: "4120", uf: "SC", referencia: "Galpão azul ao lado do posto" }, desde: "2024-03-07", pagamentoCom: "Sérgio (dono)" }),
  cli({ id: "c-silva", nome: "Marcenaria Silva", contato: "Joana", whatsapp: "47991110002", bairro: "Centro", cidade: "Itapema", lat: -27.0905, lng: -48.6115, rotaId: "r-litoral", documento: "09.114.226/0001-40", endereco: { cep: "88220-000", rua: "Rua 262", numero: "88", uf: "SC" }, desde: "2023-08-17", obs: "Pede NF em toda compra", pagamentoCom: "Joana (financeiro)" }),
  cli({ id: "c-oficina", nome: "Oficina do Móvel", contato: "Paulo", whatsapp: "47991110003", bairro: "Morretes", cidade: "Itapema", lat: -27.072, lng: -48.6298, rotaId: "r-litoral", documento: "31.507.884/0001-02", endereco: { cep: "88220-000", rua: "Rua das Palmeiras", numero: "301", uf: "SC" }, desde: "2025-02-13" }),
  cli({ id: "c-leal", nome: "Estofados Leal", contato: "Rita", whatsapp: "47991110004", bairro: "Casa Branca", cidade: "Itapema", lat: -27.1265, lng: -48.6024, rotaId: "r-litoral", documento: "128.441.390-07", endereco: { cep: "88220-000", rua: "Rua 600", numero: "45", uf: "SC" }, desde: "2025-05-08" }),
  cli({ id: "c-pinho", nome: "Marcenaria Bom Pinho", contato: "Ademir", whatsapp: "47991110005", bairro: "Centro", cidade: "Porto Belo", lat: -27.1578, lng: -48.5531, rotaId: "r-litoral", documento: "22.903.117/0001-66", endereco: { cep: "88210-000", rua: "Rua Governador Celso Ramos", numero: "1290", uf: "SC" }, desde: "2023-05-04", obs: "Paga sempre em dinheiro, no começo do mês" }),
  cli({ id: "c-marazul", nome: "Planejados Mar Azul", contato: "Fernanda", whatsapp: "47991110006", bairro: "Perequê", cidade: "Porto Belo", lat: -27.1514, lng: -48.5748, rotaId: "r-litoral", documento: "40.218.655/0001-90", endereco: { cep: "88210-000", rua: "Av. Hilário Bitencourt", numero: "77", uf: "SC" }, desde: "2025-09-11" }),
  cli({ id: "c-zimmer", nome: "Móveis Zimmermann", contato: "Otto", whatsapp: "47991110007", bairro: "Alto Perequê", cidade: "Porto Belo", lat: -27.1501, lng: -48.5822, rotaId: "r-litoral", documento: "05.667.120/0001-38", endereco: { cep: "88210-000", rua: "Rua Pedro Dagoberto", numero: "512", uf: "SC" }, desde: "2022-11-24", pagamentoCom: "Bruno (filho)" }),
  cli({ id: "c-vado", nome: "Marcenaria do Vado", contato: "Osvaldo", whatsapp: "47991110008", bairro: "Centro", cidade: "Bombinhas", lat: -27.1388, lng: -48.5164, rotaId: "r-litoral", documento: "17.330.948/0001-15", endereco: { cep: "88215-000", rua: "Av. Baleia Jubarte", numero: "1450", uf: "SC" }, desde: "2024-07-18" }),
  cli({ id: "c-viva", nome: "Ateliê Madeira Viva", contato: "Lia", whatsapp: "47991110009", bairro: "Zimbros", cidade: "Bombinhas", lat: -27.1816, lng: -48.5209, rotaId: "r-litoral", documento: "201.554.880-31", endereco: { cep: "88215-000", rua: "Rua da Praia de Zimbros", numero: "18", uf: "SC" }, desde: "2026-02-19" }),
  cli({ id: "c-casa", nome: "Casa & Cozinha Planejados", contato: "Márcio", whatsapp: "47991110010", bairro: "Mariscal", cidade: "Bombinhas", lat: -27.1675, lng: -48.5011, rotaId: "r-litoral", documento: "36.804.271/0001-54", endereco: { cep: "88215-000", rua: "Rua Canto Grande", numero: "230", uf: "SC" }, desde: "2025-06-26" }),
  // Tijucas (terça)
  cli({ id: "c-tijucana", nome: "Marcenaria Tijucana", contato: "Valdir", whatsapp: "47991110011", bairro: "Centro", cidade: "Tijucas", lat: -27.2413, lng: -48.6336, rotaId: "r-tijucas", documento: "11.209.633/0001-87", endereco: { cep: "88200-000", rua: "Rua Coronel Büchele", numero: "640", uf: "SC" }, desde: "2024-10-15" }),
  cli({ id: "c-kraus", nome: "Móveis Kraus", contato: "Helga", whatsapp: "47991110012", bairro: "Joaia", cidade: "Tijucas", lat: -27.2318, lng: -48.6402, rotaId: "r-tijucas", documento: "08.471.902/0001-26", endereco: { cep: "88200-000", rua: "Rua Leopoldo Hoffmann", numero: "95", uf: "SC" }, desde: "2023-03-21" }),
  cli({ id: "c-serra", nome: "Marcenaria Serra Azul", contato: "Jair", whatsapp: "47991110014", bairro: "Universitário", cidade: "Tijucas", lat: -27.247, lng: -48.631, rotaId: "r-tijucas", documento: "27.665.013/0001-49", endereco: { cep: "88200-000", rua: "Rua Florianópolis", numero: "1200", uf: "SC" }, desde: "2025-01-14", ativo: false, inativadoEm: "2026-09-15", obs: "Fechou a marcenaria por uns meses" }),
  // Itajaí e BC (todo mês, dia 9)
  cli({ id: "c-rio", nome: "Rio Camboriú Móveis", contato: "Tiago", whatsapp: "47991110013", bairro: "Centro", cidade: "Camboriú", lat: -27.0254, lng: -48.6541, rotaId: "r-itajai", documento: "19.840.552/0001-73", endereco: { cep: "88340-000", rua: "Rua Getúlio Vargas", numero: "310", uf: "SC" }, desde: "2025-11-06" }),
  cli({ id: "c-itaj", nome: "Marcenaria Porto Itajaí", contato: "Rogério", whatsapp: "47991110015", bairro: "Fazenda", cidade: "Itajaí", lat: -26.92, lng: -48.645, rotaId: "r-itajai", documento: "33.012.478/0001-60", endereco: { cep: "88301-000", rua: "Rua Brusque", numero: "2150", uf: "SC" }, desde: "2024-04-09" }),
  cli({ id: "c-bc", nome: "BC Planejados", contato: "Camila", whatsapp: "47991110016", bairro: "Centro", cidade: "Balneário Camboriú", lat: -26.99, lng: -48.635, rotaId: "r-itajai", documento: "42.776.105/0001-11", endereco: { cep: "88330-000", rua: "Rua 2300", numero: "560", uf: "SC", complemento: "Sala 3" }, desde: "2026-06-09" }),
  cli({ id: "c-cordeiros", nome: "Móveis Cordeiros", contato: "Edson", whatsapp: "47991110017", bairro: "Cordeiros", cidade: "Itajaí", lat: -26.89, lng: -48.69, rotaId: "r-itajai", documento: "15.093.380/0001-84", endereco: { cep: "88310-000", rua: "Rua Joca Brandão", numero: "780", uf: "SC" }, desde: "2025-08-12" }),
  // Grande Floripa (segunda)
  cli({ id: "c-kobus", nome: "Marcenaria Kobus", contato: "Gilmar", whatsapp: "48991110018", bairro: "Kobrasol", cidade: "São José", lat: -27.5935, lng: -48.612, rotaId: "r-floripa", documento: "24.551.806/0001-93", endereco: { cep: "88102-000", rua: "Rua Adhemar da Silva", numero: "1001", uf: "SC" }, desde: "2024-02-05" }),
  cli({ id: "c-arte", nome: "Arte em Madeira Móveis", contato: "Simone", whatsapp: "48991110019", bairro: "Campinas", cidade: "São José", lat: -27.588, lng: -48.6155, rotaId: "r-floripa", documento: "38.120.947/0001-05", endereco: { cep: "88101-000", rua: "Av. Presidente Kennedy", numero: "698", uf: "SC" }, desde: "2025-03-10", obs: "Compra todo mês, pede NF no PIX da empresa" }),
  cli({ id: "c-lumar", nome: "Planejados Lumar", contato: "Lucimar", whatsapp: "48991110020", bairro: "Barreiros", cidade: "São José", lat: -27.572, lng: -48.619, rotaId: "r-floripa", documento: "29.384.661/0001-70", endereco: { cep: "88117-000", rua: "Rua Pedro Bunn", numero: "455", uf: "SC" }, desde: "2025-07-28" }),
  cli({ id: "c-biguacu", nome: "Móveis Biguaçu", contato: "Neto", whatsapp: "48991110021", bairro: "Centro", cidade: "Biguaçu", lat: -27.494, lng: -48.655, rotaId: "r-floripa", documento: "13.775.209/0001-32", endereco: { cep: "88160-000", rua: "Rua Coronel Teixeira Oliveira", numero: "120", uf: "SC" }, desde: "2026-04-06" }),
  // Palhoça (a cada 15 dias, quarta)
  cli({ id: "c-pedra", nome: "Móveis Pedra Branca", contato: "Cláudio", whatsapp: "48991110022", bairro: "Pedra Branca", cidade: "Palhoça", lat: -27.626, lng: -48.683, rotaId: "r-palhoca", documento: "21.448.390/0001-58", endereco: { cep: "88137-000", rua: "Rua Jair Hamms", numero: "38", uf: "SC" }, desde: "2024-08-14", pagamentoCom: "Dona Vera, no escritório" }),
  cli({ id: "c-enseada", nome: "Marcenaria Enseada", contato: "Ivo", whatsapp: "48991110023", bairro: "Enseada de Brito", cidade: "Palhoça", lat: -27.77, lng: -48.629, rotaId: "r-palhoca", documento: "106.338.270-44", endereco: { cep: "88138-000", rua: "Estrada Geral da Enseada", numero: "s/n", uf: "SC", referencia: "Depois da igreja, portão de madeira" }, desde: "2025-10-01" }),
  cli({ id: "c-ponte", nome: "Estofados Ponte do Imaruim", contato: "Daiane", whatsapp: "48991110024", bairro: "Ponte do Imaruim", cidade: "Palhoça", lat: -27.629, lng: -48.642, rotaId: "r-palhoca", endereco: { cep: "88130-000", rua: "Rua João Born", numero: "905", uf: "SC" }, desde: "2026-12-02", obs: "Cadastrada na última visita, ainda não comprou" }),
];

/** R44/R45: categorias do estoque. */
export const categorias = ["Colas", "Fitas de borda", "Silicones", "Fitas", "Ferragens", "Abrasivos", "Ferramentas", "Limpeza"];

/** R44: fornecedor com nome e CNPJ. Nomes fictícios. */
export const fornecedores: Fornecedor[] = [
  { id: "f-colasul", nome: "Colas do Sul Distribuidora", cnpj: "52.118.304/0001-77", whatsapp: "47992220001" },
  { id: "f-bordas", nome: "Bordas Vale Fitas", cnpj: "47.902.611/0001-08", whatsapp: "47992220002" },
  { id: "f-ferrag", nome: "Ferragens Litoral Atacado", cnpj: "35.660.218/0001-41", whatsapp: "47992220003" },
  { id: "f-quimica", nome: "Química Catarinense", cnpj: "18.274.993/0001-26", whatsapp: "47992220004" },
  { id: "f-abras", nome: "Abrasivos Itajaí", cnpj: "26.409.157/0001-63", whatsapp: "47992220005" },
];

export const produtos: Produto[] = [
  { id: "pr-57", sku: "57", nome: "Cola de contato 2,8\u00a0kg", descricao: "Lata, para fórmica e laminado", categoria: "Colas", fornecedorId: "f-colasul", custo: 62, margem: 0.2, minimo: 10, estoque: 14 },
  { id: "pr-58", sku: "58", nome: "Cola de contato 14\u00a0kg", descricao: "Balde, para quem cola muito laminado", categoria: "Colas", fornecedorId: "f-colasul", custo: 268, margem: 0.18, minimo: 3, estoque: 4 },
  { id: "pr-12", sku: "12", nome: "Cola PVA 5\u00a0kg", descricao: "Cola branca de madeira, balde", categoria: "Colas", fornecedorId: "f-colasul", custo: 41, margem: 0.2, minimo: 8, estoque: 9 },
  { id: "pr-13", sku: "13", nome: "Cola PVA 1\u00a0kg", descricao: "Cola branca de madeira, frasco", categoria: "Colas", fornecedorId: "f-colasul", custo: 10.5, margem: 0.25, minimo: 20, estoque: 26 },
  { id: "pr-45", sku: "45", nome: "Cola instantânea 100\u00a0g", descricao: "Cianoacrilato, gel", categoria: "Colas", fornecedorId: "f-quimica", custo: 7.9, margem: 0.3, minimo: 20, estoque: 34 },
  { id: "pr-46", sku: "46", nome: "Ativador de cola instantânea 200\u00a0ml", descricao: "Spray, seca a cola na hora", categoria: "Colas", fornecedorId: "f-quimica", custo: 12, margem: 0.3, minimo: 12, estoque: 10 },
  { id: "pr-3", sku: "3", nome: "Fita de borda branca 22\u00a0mm · 50\u00a0m", descricao: "PVC, com cola", categoria: "Fitas de borda", fornecedorId: "f-bordas", custo: 18, margem: 0.2, minimo: 20, estoque: 12 },
  { id: "pr-4", sku: "4", nome: "Fita de borda branca 35\u00a0mm · 50\u00a0m", descricao: "PVC, com cola", categoria: "Fitas de borda", fornecedorId: "f-bordas", custo: 26, margem: 0.2, minimo: 10, estoque: 16 },
  { id: "pr-8", sku: "8", nome: "Fita de borda carvalho 22\u00a0mm · 50\u00a0m", descricao: "PVC, madeirada", categoria: "Fitas de borda", fornecedorId: "f-bordas", custo: 21, margem: 0.2, minimo: 15, estoque: 28 },
  { id: "pr-9", sku: "9", nome: "Fita de borda freijó 22\u00a0mm · 50\u00a0m", descricao: "PVC, madeirada", categoria: "Fitas de borda", fornecedorId: "f-bordas", custo: 23, margem: 0.2, minimo: 10, estoque: 11 },
  { id: "pr-10", sku: "10", nome: "Fita de borda preta 22\u00a0mm · 50\u00a0m", descricao: "PVC, preto fosco", categoria: "Fitas de borda", fornecedorId: "f-bordas", custo: 19, margem: 0.2, minimo: 10, estoque: 0 },
  { id: "pr-21", sku: "21", nome: "Silicone transparente 280\u00a0g", descricao: "Acético, cartucho", categoria: "Silicones", fornecedorId: "f-quimica", custo: 14.5, margem: 0.25, minimo: 24, estoque: 60 },
  { id: "pr-22", sku: "22", nome: "Silicone branco 280\u00a0g", descricao: "Acético, cartucho", categoria: "Silicones", fornecedorId: "f-quimica", custo: 14.5, margem: 0.25, minimo: 24, estoque: 30 },
  { id: "pr-25", sku: "25", nome: "Espuma expansiva 500\u00a0ml", descricao: "Poliuretano, para vão de porta", categoria: "Silicones", fornecedorId: "f-quimica", custo: 24, margem: 0.25, minimo: 12, estoque: 18 },
  { id: "pr-34", sku: "34", nome: "Fita dupla face 19\u00a0mm", descricao: "Espuma, rolo de 20\u00a0m", categoria: "Fitas", fornecedorId: "f-bordas", custo: 9.8, margem: 0.2, minimo: 30, estoque: 45 },
  { id: "pr-35", sku: "35", nome: "Fita crepe 48\u00a0mm", descricao: "Rolo de 50\u00a0m", categoria: "Fitas", fornecedorId: "f-bordas", custo: 7.5, margem: 0.25, minimo: 30, estoque: 24 },
  { id: "pr-15", sku: "15", nome: "Corrediça telescópica 45\u00a0cm (par)", descricao: "Aço zincado, 35\u00a0kg", categoria: "Ferragens", fornecedorId: "f-ferrag", custo: 23, margem: 0.2, minimo: 12, estoque: 5 },
  { id: "pr-16", sku: "16", nome: "Dobradiça caneco 35\u00a0mm (par)", descricao: "Reta, sem amortecedor", categoria: "Ferragens", fornecedorId: "f-ferrag", custo: 6.8, margem: 0.3, minimo: 50, estoque: 120 },
  { id: "pr-17", sku: "17", nome: "Puxador perfil alumínio 1\u00a0m", descricao: "Natural fosco", categoria: "Ferragens", fornecedorId: "f-ferrag", custo: 18, margem: 0.25, minimo: 15, estoque: 17 },
  { id: "pr-71", sku: "71", nome: "Parafuso 4x40 · cx 500", descricao: "Chipboard, cabeça chata", categoria: "Ferragens", fornecedorId: "f-ferrag", custo: 19, margem: 0.2, minimo: 10, estoque: 22 },
  { id: "pr-72", sku: "72", nome: "Parafuso 4x16 · cx 1000", descricao: "Chipboard, para dobradiça e corrediça", categoria: "Ferragens", fornecedorId: "f-ferrag", custo: 21, margem: 0.2, minimo: 10, estoque: 14 },
  { id: "pr-60", sku: "60", nome: "Lixa grão 120 · 50\u00a0un", descricao: "Folha para madeira", categoria: "Abrasivos", fornecedorId: "f-abras", custo: 32, margem: 0.2, minimo: 6, estoque: 7 },
  { id: "pr-61", sku: "61", nome: "Lixa grão 220 · 50\u00a0un", descricao: "Folha para acabamento", categoria: "Abrasivos", fornecedorId: "f-abras", custo: 34, margem: 0.2, minimo: 6, estoque: 9 },
  { id: "pr-80", sku: "80", nome: "Fresa reta 6\u00a0mm", descricao: "Para tupia, haste 6\u00a0mm", categoria: "Ferramentas", fornecedorId: "f-abras", custo: 39, margem: 0.25, minimo: 4, estoque: 6 },
  { id: "pr-90", sku: "90", nome: "Removedor de cola 1\u00a0L", descricao: "Limpa cola de contato do laminado", categoria: "Limpeza", fornecedorId: "f-quimica", custo: 22, margem: 0.25, minimo: 8, estoque: 9 },
];

/**
 * Fotos de exemplo do Unsplash (licença Unsplash: uso comercial livre, sem
 * crédito obrigatório), escolhidas sem marca à vista. Vêm do servidor do
 * Unsplash; sem internet, o app mostra o ícone da categoria. Produto sem
 * foto parecida fica com o ícone. Na versão real, a foto é a do produto.
 */
const FOTOS: Record<string, string> = {
  "pr-57": "photo-1629397545188-cf2da30db99b", // lata lisa
  "pr-58": "photo-1629397545234-6b90d2ac2476", // lata lisa
  "pr-13": "photo-1536786724684-63545518d243", // frasco de cola branca
  "pr-45": "photo-1614162063681-1adc832305b1", // tubo de cola
  "pr-3": "photo-1639593051524-3dc5dcfd7a27", // fita de borda branca
  "pr-4": "photo-1639593051524-3dc5dcfd7a27",
  "pr-8": "photo-1641757630050-a3aff1f58387", // lâmina de madeira em tiras
  "pr-9": "photo-1641757630050-a3aff1f58387",
  "pr-35": "photo-1731575131896-c8bd19209358", // rolos de fita crepe
  "pr-15": "photo-1738966523831-0ee869d5a8ca", // trilhos de corrediça
  "pr-17": "photo-1693892985308-44965a6060d1", // puxador em porta
  "pr-71": "photo-1613945831677-383c19ad7721", // parafusos
  "pr-72": "photo-1641937725629-2adda0f55251", // parafusos
  "pr-60": "photo-1758077225132-3f5eadb07d64", // lixa
  "pr-61": "photo-1758077225435-bbc7650d1ab5", // lixa
  "pr-80": "photo-1621311628119-541de72ef3aa", // fresas
};

export const fotoDeExemplo = (id: string) =>
  FOTOS[id] ? `https://images.unsplash.com/${FOTOS[id]}?w=240&h=240&fit=crop&q=70&auto=format` : undefined;

for (const p of produtos) p.foto = fotoDeExemplo(p.id);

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
  const r = calcularVenda(itens, { forma, documento, taxa: TAXA_PADRAO });
  return {
    id,
    clienteId,
    data,
    forma,
    documento,
    itens,
    imposto: r.imposto,
    taxa: r.taxa,
    total: r.total,
    custo: r.custo,
    lucro: r.lucro,
    vencimento: forma === "fiado" ? vencimentoPadrao(data) : undefined,
    status: "ativa",
  };
}

// Silva: fiado sem nota; a NF sai no recebimento de dezembro (R35, pg-1)
const v103 = venda("v-103", "c-silva", "2026-11-19", "fiado", "sem_nota", [item("57", 6), item("3", 10)]);

// Bom Pinho: zerou em setembro e voltou a dever em outubro → atrasado
const v100 = venda("v-100", "c-pinho", "2026-08-20", "fiado", "sem_nota", [item("57", 3), item("34", 10)]);
// Vado: comprou fiado em novembro e pagou tudo → em dia
const v105 = venda("v-105", "c-vado", "2026-11-26", "fiado", "sem_nota", [item("21", 12), item("45", 6)]);

// Histórico (mais antigo, sem mexer no fiado de quem já tinha):
// dá corpo à ficha (comprou no ano, pedidos, o que mais compra).
const v300 = venda("v-300", "c-kobus", "2026-09-14", "fiado", "sem_nota", [item("57", 4), item("8", 10), item("16", 20)]);
const v310 = venda("v-310", "c-pedra", "2026-08-12", "fiado", "sem_nota", [item("12", 5), item("3", 10)]);

const historico: Venda[] = [
  venda("v-020", "c-costa", "2026-08-13", "pix_pj", "nf", [item("57", 4), item("3", 10), item("21", 6)]),
  venda("v-021", "c-costa", "2026-09-17", "dinheiro", "sem_nota", [item("57", 2), item("34", 6)]),
  venda("v-022", "c-costa", "2026-10-15", "pix_pj", "nf", [item("57", 5), item("8", 8), item("16", 20)]),
  venda("v-023", "c-costa", "2026-11-19", "cartao", "cupom", [item("57", 3), item("21", 10)]),
  venda("v-030", "c-silva", "2026-07-09", "dinheiro", "sem_nota", [item("12", 3), item("60", 2)]),
  venda("v-031", "c-silva", "2026-09-03", "pix_pf", "sem_nota", [item("57", 3), item("3", 6), item("34", 4)]),
  venda("v-032", "c-silva", "2026-10-08", "pix_pj", "nf", [item("57", 4), item("12", 2)]),
  venda("v-040", "c-oficina", "2026-08-27", "dinheiro", "sem_nota", [item("12", 4), item("15", 4)]),
  venda("v-041", "c-oficina", "2026-10-29", "pix_pf", "sem_nota", [item("8", 6), item("16", 30), item("72", 2)]),
  venda("v-042", "c-oficina", "2026-11-26", "dinheiro", "sem_nota", [item("12", 3), item("71", 2)]),
  venda("v-050", "c-leal", "2026-05-14", "dinheiro", "sem_nota", [item("12", 2), item("34", 6)]),
  venda("v-051", "c-leal", "2026-08-06", "pix_pf", "sem_nota", [item("25", 4), item("60", 1)]),
  venda("v-060", "c-pinho", "2026-06-11", "dinheiro", "sem_nota", [item("57", 2), item("60", 1)]),
  venda("v-061", "c-pinho", "2026-07-16", "dinheiro", "sem_nota", [item("12", 2), item("71", 2)]),
  venda("v-070", "c-marazul", "2026-09-10", "pix_pj", "nf", [item("57", 3), item("4", 6), item("17", 5)]),
  venda("v-071", "c-marazul", "2026-11-05", "cartao", "cupom", [item("8", 8), item("16", 24)]),
  venda("v-080", "c-zimmer", "2026-08-06", "pix_pj", "nf", [item("15", 6), item("72", 4)]),
  venda("v-081", "c-zimmer", "2026-09-24", "pix_pj", "nf", [item("57", 4), item("16", 40)]),
  venda("v-082", "c-zimmer", "2026-11-12", "pix_pj", "nf", [item("15", 8), item("17", 6), item("71", 4)]),
  venda("v-090", "c-vado", "2026-09-03", "dinheiro", "sem_nota", [item("21", 10), item("45", 4)]),
  venda("v-091", "c-vado", "2026-10-22", "dinheiro", "sem_nota", [item("21", 8), item("22", 6)]),
  venda("v-095", "c-viva", "2026-03-19", "pix_pf", "sem_nota", [item("45", 6), item("61", 2)]),
  venda("v-096", "c-viva", "2026-05-28", "dinheiro", "sem_nota", [item("45", 8), item("46", 2), item("60", 1)]),
  venda("v-098", "c-casa", "2026-09-24", "dinheiro", "sem_nota", [item("21", 10), item("16", 30)]),
  venda("v-099", "c-casa", "2026-10-29", "pix_pf", "sem_nota", [item("21", 8), item("34", 6), item("17", 4)]),
  venda("v-110", "c-tijucana", "2026-10-20", "dinheiro", "sem_nota", [item("57", 3), item("12", 2)]),
  venda("v-111", "c-tijucana", "2026-12-08", "pix_pj", "nf", [item("57", 4), item("3", 8), item("90", 2)]),
  venda("v-120", "c-kraus", "2026-09-15", "dinheiro", "sem_nota", [item("12", 3), item("25", 4)]),
  venda("v-121", "c-kraus", "2026-10-27", "fiado", "sem_nota", [item("57", 5), item("8", 6), item("15", 4)]),
  venda("v-125", "c-serra", "2026-02-10", "dinheiro", "sem_nota", [item("57", 2), item("16", 20)]),
  venda("v-126", "c-serra", "2026-04-14", "dinheiro", "sem_nota", [item("12", 2), item("60", 1)]),
  venda("v-130", "c-rio", "2026-04-09", "dinheiro", "sem_nota", [item("57", 2), item("34", 4)]),
  venda("v-131", "c-rio", "2026-05-20", "pix_pf", "sem_nota", [item("21", 6), item("16", 20)]),
  venda("v-140", "c-itaj", "2026-09-09", "pix_pj", "nf", [item("57", 6), item("4", 8), item("72", 3)]),
  venda("v-141", "c-itaj", "2026-12-09", "pix_pj", "nf", [item("57", 5), item("15", 6), item("34", 10)]),
  venda("v-150", "c-bc", "2026-11-09", "dinheiro", "sem_nota", [item("8", 6), item("16", 20)]),
  venda("v-151", "c-bc", "2026-12-09", "fiado", "sem_nota", [item("57", 4), item("10", 4), item("17", 8)]),
  venda("v-160", "c-cordeiros", "2026-06-09", "dinheiro", "sem_nota", [item("12", 3), item("21", 6)]),
  venda("v-161", "c-cordeiros", "2026-10-09", "pix_pf", "sem_nota", [item("57", 2), item("3", 6)]),
  venda("v-200", "c-kobus", "2026-08-10", "dinheiro", "sem_nota", [item("57", 3), item("34", 6)]),
  v300,
  venda("v-301", "c-kobus", "2026-11-09", "fiado", "sem_nota", [item("57", 6), item("3", 12), item("72", 2)]),
  venda("v-302", "c-arte", "2026-08-12", "pix_pj", "nf", [item("57", 3), item("17", 6), item("16", 20)]),
  venda("v-303", "c-arte", "2026-09-09", "pix_pj", "nf", [item("57", 4), item("9", 6)]),
  venda("v-304", "c-arte", "2026-10-14", "pix_pj", "nf", [item("57", 3), item("17", 8), item("72", 2)]),
  venda("v-305", "c-arte", "2026-11-11", "pix_pj", "nf", [item("57", 5), item("9", 8), item("16", 30)]),
  venda("v-306", "c-arte", "2026-12-09", "pix_pj", "nf", [item("57", 4), item("17", 6), item("80", 2)]),
  venda("v-307", "c-lumar", "2026-07-27", "dinheiro", "sem_nota", [item("12", 3), item("4", 6)]),
  venda("v-308", "c-lumar", "2026-09-28", "pix_pf", "sem_nota", [item("57", 3), item("16", 20)]),
  venda("v-309", "c-biguacu", "2026-10-06", "dinheiro", "sem_nota", [item("57", 2), item("21", 6)]),
  venda("v-311", "c-biguacu", "2026-12-01", "fiado", "sem_nota", [item("57", 4), item("3", 8), item("25", 4)]),
  v310,
  venda("v-312", "c-pedra", "2026-10-07", "fiado", "sem_nota", [item("57", 5), item("16", 30)]),
  venda("v-313", "c-pedra", "2026-11-04", "fiado", "sem_nota", [item("58", 1), item("8", 6), item("15", 6)]),
  venda("v-314", "c-enseada", "2026-10-07", "dinheiro", "sem_nota", [item("12", 2), item("16", 20)]),
  venda("v-315", "c-enseada", "2026-11-18", "pix_pf", "sem_nota", [item("57", 2), item("61", 1)]),
  venda("v-316", "c-enseada", "2026-12-02", "cartao", "cupom", [item("21", 6), item("25", 2), item("80", 1)]),
];

export const vendas: Venda[] = [
  ...historico,
  v100,
  venda("v-101", "c-pinho", "2026-10-15", "fiado", "sem_nota", [item("57", 4), item("3", 8)]),
  venda("v-102", "c-pinho", "2026-11-12", "fiado", "sem_nota", [item("12", 4), item("21", 6)]),
  // Silva: fiado de novembro pago em parte → atrasado
  v103,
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
  {
    id: "pg-1",
    clienteId: "c-silva",
    data: "2026-12-01",
    valor: 500,
    forma: "pix_pj",
    documento: "nf",
    // R35: só as colas entram nesta NF; as fitas ficam para a próxima
    itensNF: itensDaVenda(v103).slice(0, 1),
    obsContadora: "Mandar a nota no e-mail do financeiro (Joana)",
  },
  { id: "pg-2", clienteId: "c-vado", data: "2026-12-10", valor: v105.total, forma: "dinheiro" },
  { id: "pg-3", clienteId: "c-kraus", data: "2026-12-01", valor: 300, forma: "dinheiro" },
  { id: "pg-4", clienteId: "c-kobus", data: "2026-10-05", valor: v300.total, forma: "pix_pf" },
  { id: "pg-5", clienteId: "c-kobus", data: "2026-12-07", valor: 200, forma: "dinheiro" },
  { id: "pg-6", clienteId: "c-pedra", data: "2026-09-05", valor: v310.total, forma: "dinheiro" },
  { id: "pg-7", clienteId: "c-pedra", data: "2026-11-20", valor: 400, forma: "cheque", documento: "nf" },
];

// R43: lembretes (geral), ideias de produto e preço/concorrência; o
// "faltou" vem da venda (R16). Tudo isso aparece no Radar de ideias.
export const observacoes: Observacao[] = [
  { id: "o-1", clienteId: "c-zimmer", etiqueta: "faltou", texto: "Levar 2 cx de cola de contato 2,8 kg", data: "2026-12-10" },
  { id: "o-2", clienteId: "c-pinho", etiqueta: "geral", texto: "Cobrar o fiado de outubro", data: "2026-12-10" },
  { id: "o-3", clienteId: "c-casa", etiqueta: "preco", texto: "Concorrente cobra R$ 38 no silicone", data: "2026-12-03", pagaHoje: 38 },
  { id: "o-4", clienteId: "c-costa", etiqueta: "produto", texto: "Pediu fita de borda 35 mm freijó, usa muito em cozinha", data: "2026-11-19", pagaHoje: 31 },
  { id: "o-5", clienteId: "c-silva", etiqueta: "preco", texto: "Compra cola PVA 5 kg no atacado de Itajaí", data: "2026-11-19", pagaHoje: 52 },
  { id: "o-6", clienteId: "c-oficina", etiqueta: "produto", texto: "Quer corrediça oculta com amortecedor 45 cm", data: "2026-11-26", pagaHoje: 48 },
  { id: "o-7", clienteId: "c-marazul", etiqueta: "produto", texto: "Perguntou por cola PU para bancada externa", data: "2026-12-03" },
  { id: "o-8", clienteId: "c-vado", etiqueta: "geral", texto: "Só recebe depois das 14h", data: "2026-10-22" },
  { id: "o-9", clienteId: "c-leal", etiqueta: "produto", texto: "Precisa de grampo para estofado 80/10, compra pela internet", data: "2026-10-22", pagaHoje: 29 },
  { id: "o-10", clienteId: "c-kobus", etiqueta: "preco", texto: "Um atacado de São José está cobrando menos na fita de borda branca 22 mm", data: "2026-11-09", pagaHoje: 19 },
  { id: "o-11", clienteId: "c-arte", etiqueta: "produto", texto: "Quer puxador perfil preto fosco de 3 m", data: "2026-12-09", pagaHoje: 62 },
  { id: "o-12", clienteId: "c-pedra", etiqueta: "geral", texto: "Combinar o pagamento antes de deixar mais fiado", data: "2026-11-04" },
  { id: "o-13", clienteId: "c-enseada", etiqueta: "produto", texto: "Pediu dobradiça com amortecedor, caixa com 10 pares", data: "2026-12-02", pagaHoje: 89 },
  { id: "o-14", clienteId: "c-itaj", etiqueta: "preco", texto: "Paga menos na fita dupla face no mercado do bairro", data: "2026-12-09", pagaHoje: 9.5 },
  { id: "o-15", clienteId: "c-bc", etiqueta: "faltou", texto: "Levar 10 fitas de borda preta 22 mm", data: "2026-12-09" },
  { id: "o-16", clienteId: "c-tijucana", etiqueta: "produto", texto: "Cola de contato sem tolueno: os funcionários reclamam do cheiro", data: "2026-12-08" },
  { id: "o-17", clienteId: "c-casa", etiqueta: "produto", texto: "Também quer dobradiça com amortecedor", data: "2026-11-26", pagaHoje: 92 },
  { id: "o-18", clienteId: "c-biguacu", etiqueta: "preco", texto: "Concorrente faz a cola de contato 2,8 kg mais barata", data: "2026-12-01", pagaHoje: 85 },
  { id: "o-19", clienteId: "c-zimmer", etiqueta: "geral", texto: "Agora quem compra é o filho, Bruno", data: "2026-11-12", resolvida: true },
  { id: "o-20", clienteId: "c-pinho", etiqueta: "preco", texto: "Diz que no atacado a lixa 120 sai mais barata", data: "2026-11-12", pagaHoje: 38 },
  { id: "o-21", clienteId: "c-lumar", etiqueta: "geral", texto: "Mudou para um galpão novo na mesma rua, nº 480", data: "2026-09-28" },
  { id: "o-22", clienteId: "c-viva", etiqueta: "produto", texto: "Quer verniz à base d'água para peças pequenas", data: "2026-07-30", pagaHoje: 45 },
  { id: "o-24", clienteId: "c-lumar", etiqueta: "produto", texto: "Procurou fita de borda 35 mm freijó para porta de armário", data: "2026-09-28", pagaHoje: 33 },
  { id: "o-23", clienteId: "c-kraus", etiqueta: "faltou", texto: "Faltou corrediça 45 cm, levar 6 pares", data: "2026-10-27", resolvida: true },
];

// D2/D4: entradas e ajustes já feitos (as saídas por venda vêm das vendas).
export const movimentos: MovimentoEstoque[] = [
  { id: "mv-s1", produtoId: "pr-57", data: "2026-11-04", tipo: "entrada", qtd: 30, custo: 60, custoAntes: 58, fornecedorId: "f-colasul" },
  { id: "mv-s2", produtoId: "pr-12", data: "2026-11-04", tipo: "entrada", qtd: 15, custo: 41, custoAntes: 41, fornecedorId: "f-colasul" },
  { id: "mv-s3", produtoId: "pr-21", data: "2026-11-04", tipo: "entrada", qtd: 48, custo: 14.5, custoAntes: 13.9, fornecedorId: "f-quimica" },
  { id: "mv-s4", produtoId: "pr-3", data: "2026-11-11", tipo: "entrada", qtd: 30, custo: 18, custoAntes: 18, fornecedorId: "f-bordas" },
  { id: "mv-s5", produtoId: "pr-16", data: "2026-11-11", tipo: "entrada", qtd: 100, custo: 6.8, custoAntes: 6.5, fornecedorId: "f-ferrag" },
  { id: "mv-s6", produtoId: "pr-57", data: "2026-12-02", tipo: "entrada", qtd: 20, custo: 62, custoAntes: 60, fornecedorId: "f-colasul" },
  { id: "mv-s7", produtoId: "pr-15", data: "2026-12-02", tipo: "entrada", qtd: 12, custo: 23, custoAntes: 22, fornecedorId: "f-ferrag" },
  { id: "mv-s8", produtoId: "pr-21", data: "2026-12-05", tipo: "ajuste", qtd: -2, antes: 62, motivo: "perda", nota: "Dois cartuchos furados no calor do carro" },
  { id: "mv-s9", produtoId: "pr-45", data: "2026-12-08", tipo: "ajuste", qtd: -1, antes: 35, motivo: "brinde" },
  { id: "mv-s10", produtoId: "pr-8", data: "2026-12-11", tipo: "ajuste", qtd: 2, antes: 26, motivo: "contagem" },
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

// R10, R49: dias de rota já fechados. Um por dia em que houve venda (cada
// cliente numa rota), com gasolina, almoço e extras que variam de dia a dia.
function custosDoDia(data: string, n: number) {
  const semente = Number(data.replaceAll("-", "")) + n * 7;
  return {
    gasolina: 90 + (semente % 9) * 10,
    almoco: 28 + (semente % 4) * 5,
    outros: semente % 5 === 0 ? 25 : 0,
    outrosDescricao: semente % 5 === 0 ? "Pedágio e estacionamento" : undefined,
  };
}

export const diasFechados: DiaFechado[] = (() => {
  const vistos = new Map<string, DiaFechado>();
  for (const v of vendas) {
    if (v.data >= HOJE) continue;
    const c = clientes.find((x) => x.id === v.clienteId);
    const rotaId = c?.rotaId ?? "r-litoral";
    const id = `df-${v.data}-${rotaId}`;
    if (!vistos.has(id)) {
      vistos.set(id, { id, rotaId, data: v.data, custos: custosDoDia(v.data, vistos.size), desgaste: DESGASTE_CARRO });
    }
  }
  return [...vistos.values()].sort((a, b) => a.data.localeCompare(b.data));
})();

// G2: até novembro a contadora já emitiu tudo (com número); dezembro está na fila.
export const emissoes: EmissaoNF[] = (() => {
  const lista: EmissaoNF[] = [];
  let numero = 1180;
  const origens = [
    ...vendas.filter((v) => v.documento !== "sem_nota").map((v) => ({ origem: "venda" as const, id: v.id, data: v.data })),
    ...pagamentos.filter((p) => p.documento && p.documento !== "sem_nota").map((p) => ({ origem: "pagamento" as const, id: p.id, data: p.data })),
  ].sort((a, b) => a.data.localeCompare(b.data));
  for (const o of origens) {
    if (o.data >= "2026-12-01") continue;
    numero += 1;
    lista.push({
      id: `nf-${o.id}`,
      origem: o.origem,
      origemId: o.id,
      status: "emitida",
      numero: String(numero).padStart(6, "0"),
      data: somarDias(o.data, 2),
    });
  }
  return lista;
})();

// I3: dados fictícios da empresa e do contador (preencher com os reais).
export const configuracao: Configuracao = {
  empresa: { nome: "Rekicola", cnpj: "00.000.000/0000-00", whatsapp: "47999990001" },
  contador: { nome: "Contadora", whatsapp: "47999990003" },
  taxa: TAXA_PADRAO,
  imposto: IMPOSTO_PADRAO,
  convites: [],
  inicio: { clientes: true, produtos: true, estoque: false },
};
