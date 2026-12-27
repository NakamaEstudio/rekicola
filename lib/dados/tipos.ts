// Formato dos dados simulados. Cada tipo vira uma tabela do Supabase
// (com id uuid e created_at). Ver "Stack e dados" no planejamento.
import type { DataISO } from "../domain/datas";
import type { DocumentoFiscal, FormaPagamento } from "../domain/preco";
import type { CustosDia, ResultadoVisita } from "../domain/rota";
import type { Repeticao } from "../domain/rotas";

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
  /** Ponto confirmado no pin do mapa: o endereço digitado não mexe mais em lat/lng. */
  localMarcado?: boolean;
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
  repeticao: Repeticao;
  cor: string;
  /** Excluída: some das listas, mas os dias já feitos continuam com o nome dela. */
  arquivada?: boolean;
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

export type { DocumentoFiscal } from "../domain/preco";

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
  /**
   * Calculados por calcularVenda no momento em que a venda foi salva: mudar
   * a taxa em Ajustes não muda venda antiga.
   */
  imposto: number;
  taxa: number;
  /** Valor da venda inteiro (o crédito usado não diminui o total). */
  total: number;
  custo: number;
  lucro: number;
  /**
   * "Valor da nota (sem emissão)": venda sem nota em que o vendedor não deu o
   * desconto da nota. Já está no total e no lucro; não é imposto.
   */
  valorNota?: number;
  /**
   * Crédito do cliente gasto nesta venda (só venda paga na hora; no fiado o
   * crédito abate a compra pelo FIFO). O cliente pagou total − creditoUsado.
   */
  creditoUsado?: number;
  vencimento?: DataISO;
  status: "ativa" | "cancelada";
  motivoCancelamento?: string;
  obsContadora?: string;
  ocultarUnitarios?: boolean;
  entrega?: Entrega;
};

/**
 * R35: um item de pedido em aberto que entra na NF de um recebimento.
 * O item da venda não tem id próprio: a chave é venda + posição.
 * O valor já vem com o desconto da venda repartido (bate com o pago).
 */
export type ItemNF = {
  vendaId: string;
  indice: number;
  sku?: string;
  nome: string;
  qtd: number;
  valor: number;
};

export type PagamentoFiado = {
  id: string;
  clienteId: string;
  data: DataISO;
  /** Tudo o que o cliente entregou, inclusive o que passou da dívida. */
  valor: number;
  /** Quanto deste pagamento passou da dívida e virou crédito do cliente. */
  credito?: number;
  forma: FormaPagamento;
  documento?: DocumentoFiscal;
  /** R36: a nota deste valor já foi emitida (vai direto para "Emitidas"). */
  nfJaEmitida?: boolean;
  /** R35: produtos dos pedidos em aberto que entram nesta NF. */
  itensNF?: ItemNF[];
  /** R24: recado para a contadora. */
  obsContadora?: string;
};

/** G2 (R51): o que a contadora fez com uma venda ou recebimento da fila. */
export type EmissaoNF = {
  id: string;
  origem: "venda" | "pagamento";
  origemId: string;
  status: "emitida" | "dispensada";
  /** Número da NF, opcional. */
  numero?: string;
  /** G2: a contadora pode emitir cupom onde o pedido era NF (e o contrário). */
  documento?: "nf" | "cupom";
  data: DataISO;
};

/** R10, R49: dia de rota já fechado, com os custos, para o lucro do mês. */
export type DiaFechado = {
  id: string;
  rotaId: string;
  data: DataISO;
  custos: CustosDia;
  /** Desgaste do carro no dia (R10); guardado para não mudar o passado. */
  desgaste: number;
};

/** I3: pessoa convidada para usar o app. */
export type Convite = {
  id: string;
  nome: string;
  /** Com o Supabase é obrigatório: liga o convite à conta. A tela passa a pedir na fase 6. */
  email?: string;
  whatsapp: string;
  papel: Papel;
  data: DataISO;
};

/** I2: os três passos antes de largar o caderno. */
export type PassoInicio = "clientes" | "produtos" | "estoque";

/** I3 Ajustes. */
export type Configuracao = {
  empresa: { nome: string; cnpj: string; whatsapp: string };
  contador: { nome: string; whatsapp: string };
  /** Taxa somada às vendas no cartão e no boleto (0.1 = 10%). */
  taxa: number;
  /** Imposto da nota, somado com NF ou cupom (0.1 = 10%). */
  imposto: number;
  convites: Convite[];
  /** I2: passos marcados como prontos. */
  inicio: Record<PassoInicio, boolean>;
  /** I2: arquivo mandado para a Nákama importar (nome e data). */
  importacao?: { arquivo: string; data: DataISO };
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
  /**
   * Produto inativo desde esta data: some da venda, da lista do estoque e dos
   * avisos de repor. Vendas antigas, relatórios e NFs continuam mostrando, e
   * o código fica reservado. Vazio = ativo.
   */
  inativoEm?: DataISO;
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
