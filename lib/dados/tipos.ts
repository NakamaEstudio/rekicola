// Formato dos dados simulados. Cada tipo vira uma tabela do Supabase
// (com id uuid e created_at). Ver "Stack e dados" no planejamento.
import type { DataISO } from "../domain/datas";
import type { FormaPagamento } from "../domain/preco";
import type { CustosDia, ResultadoVisita } from "../domain/rota";

export type Papel = "dono" | "admin" | "contadora";

export type Perfil = { id: string; nome: string; papel: Papel; email: string; whatsapp: string };

/** R37: endereço por CEP, "onde estou" ou digitado. */
export type Endereco = {
  cep?: string;
  rua?: string;
  numero?: string;
  complemento?: string;
  referencia?: string;
  uf?: string;
};

export type Cliente = {
  id: string;
  /** R37: só o nome é obrigatório. */
  nome: string;
  contato: string;
  whatsapp: string;
  bairro: string;
  cidade: string;
  lat: number;
  lng: number;
  ativo: boolean;
  /** CPF ou CNPJ. */
  documento?: string;
  /** Região da rota (rota fixa em que o cliente entra). */
  rotaId?: string;
  endereco?: Endereco;
  /** Observação fixa do cadastro (ex.: "paga com cheque"). */
  obs?: string;
  /** Quem cuida do pagamento, quando não é o contato. */
  pagamentoCom?: string;
  /** Data do cadastro. */
  desde?: DataISO;
  /** R41: "chamado para voltar em DD/MM". */
  chamadas?: DataISO[];
  /** R40: reativado à mão; a contagem de inatividade recomeça daqui. */
  reativadoEm?: DataISO;
  inativadoEm?: DataISO;
  /** Foto da fachada ou do contato. Sem foto, o app desenha um avatar. */
  foto?: string;
};

/** R43: geral, ideia de produto, preço ou concorrência; "faltou" vem da venda (R16). */
export type EtiquetaObservacao = "geral" | "produto" | "preco" | "faltou";

export type Observacao = {
  id: string;
  clienteId: string;
  etiqueta: EtiquetaObservacao;
  texto: string;
  data: DataISO;
  /** R43: quanto o cliente paga hoje (no concorrente ou no produto que pediu). */
  pagaHoje?: number;
  /** Some da rota quando o Renato marca como resolvida. */
  resolvida?: boolean;
};

export type Rota = {
  id: string;
  nome: string;
  cidades: string[];
  repeticao: string;
  cor: string;
};

export type Visita = {
  id: string;
  clienteId: string;
  ordem: number;
  resultado: ResultadoVisita;
  foraDaRota?: boolean;
  vendaId?: string;
};

export type DiaRota = {
  id: string;
  rotaId: string;
  data: DataISO;
  fechado: boolean;
  custos: CustosDia;
  visitas: Visita[];
};

/** R23: o documento que a venda ou o pagamento gera. */
export type DocumentoFiscal = "sem_nota" | "nf" | "cupom";

export type ItemVenda = {
  produtoId?: string; // vazio = item fora da lista (R14)
  sku?: string;
  nome: string;
  qtd: number;
  preco: number;
  custo: number; // custo no momento da venda
};

/** R26: quem recebeu, ou onde a mercadoria ficou. */
export type Entrega =
  | { tipo: "recebeu"; nome: string; documento: string; assinatura: string }
  | { tipo: "ninguem"; ondeDeixou: string };

export type Venda = {
  id: string;
  clienteId: string;
  data: DataISO;
  hora?: string;
  forma: FormaPagamento;
  documento: DocumentoFiscal;
  itens: ItemVenda[];
  desconto?: { tipo: "reais" | "pct"; valor: number };
  impostoOn: boolean;
  taxaOn: boolean;
  /** Calculados por calcularVenda no momento em que a venda foi salva. */
  total: number;
  custo: number;
  lucro: number;
  vencimento?: DataISO;
  status: "ativa" | "cancelada";
  motivoCancelamento?: string;
  obsContadora?: string;
  ocultarUnitarios?: boolean;
  entrega?: Entrega;
};

export type PagamentoFiado = {
  id: string;
  clienteId: string;
  data: DataISO;
  valor: number;
  forma: FormaPagamento;
  documento?: DocumentoFiscal;
  nfJaEmitida?: boolean;
};

export type Fornecedor = { id: string; nome: string; cnpj?: string; whatsapp?: string };

/** R45: produto sem categoria (a categoria foi excluída). */
export const SEM_CATEGORIA = "Sem categoria";

export type Produto = {
  id: string;
  /** R44: automático e editável; é o código do "6x57". */
  sku: string;
  nome: string;
  /** R44: entra na busca. */
  descricao?: string;
  categoria: string;
  fornecedorId?: string;
  custo: number;
  margem: number;
  minimo: number;
  estoque: number;
  /** Caminho em /public ou foto tirada no app (data URL reduzida). */
  foto?: string;
};

/** R48: motivo do ajuste de estoque. */
export type MotivoAjuste = "perda" | "brinde" | "contagem" | "outro";

export type MovimentoEstoque = {
  id: string;
  produtoId: string;
  data: DataISO;
  tipo: "entrada" | "venda" | "ajuste" | "cancelamento";
  qtd: number; // negativo quando sai
  vendaId?: string;
  /** Entrada: custo unitário pago nesta compra (R47). */
  custo?: number;
  /** Entrada: custo que valia antes (para mostrar a troca). */
  custoAntes?: number;
  fornecedorId?: string;
  /** Ajuste: o que o app dizia e o motivo (R48). */
  antes?: number;
  motivo?: MotivoAjuste;
  nota?: string;
};
