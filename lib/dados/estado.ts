// Estado do protótipo e as ações que o mudam (redutor puro).
// No Supabase, cada ação vira uma escrita (ou RPC) nas tabelas equivalentes.
// Regra dos ids: o redutor nunca sorteia. Todo registro que ele cria tem id
// derivado do que já existe (dia, venda, produto) ou do `idem` da operação,
// para a mesma ação dar o mesmo resultado aqui, na fila e no servidor.
import type { CustosDia } from "../domain/rota";
import { DESGASTE_CARRO } from "../domain/rota";
import {
  SEM_CATEGORIA,
  type Cliente,
  type Configuracao,
  type Convite,
  type DiaFechado,
  type DiaRota,
  type EmissaoNF,
  type PassoInicio,
  type Fornecedor,
  type MotivoAjuste,
  type MovimentoEstoque,
  type Observacao,
  type PagamentoFiado,
  type Perfil,
  type Produto,
  type Rota,
  type Venda,
} from "./tipos";
import type { DataISO } from "../domain/datas";
import type { Repeticao } from "../domain/rotas";

/** Sobe quando o formato muda: o aparelho descarta o estado antigo. */
export const VERSAO = 8;

export type Estado = {
  versao: typeof VERSAO;
  /** Já recebeu as fotos de exemplo dos produtos (estado salvo antes delas). */
  fotosDeExemplo?: boolean;
  /** Login simulado (WhatsApp + código). No Supabase vira a sessão. */
  logado: boolean;
  perfilId: string;
  /** Quem usa o app nesta empresa. */
  perfis: Perfil[];
  clientes: Cliente[];
  rotas: Rota[];
  produtos: Produto[];
  categorias: string[];
  fornecedores: Fornecedor[];
  vendas: Venda[];
  pagamentos: PagamentoFiado[];
  observacoes: Observacao[];
  movimentos: MovimentoEstoque[];
  /** G2: o que a contadora já emitiu ou dispensou. */
  emissoes: EmissaoNF[];
  /** R49: dias de rota fechados (o de hoje entra quando fecha). */
  diasFechados: DiaFechado[];
  /** I3 Ajustes e I2 Primeiros cadastros. */
  config: Configuracao;
  dia: DiaRota;
  /** R08: simula o aparelho sem sinal e a fila de registros guardados. */
  online: boolean;
  pendentes: number;
};

export type Acao =
  | { tipo: "entrar"; perfilId: string }
  | { tipo: "sair" }
  | { tipo: "perfil"; perfilId: string }
  | { tipo: "sinal"; online: boolean }
  /** Só no modo de demonstração: volta aos dados de exemplo. */
  | { tipo: "restaurar"; estado: Estado }
  | { tipo: "visitado"; visitaId: string }
  | { tipo: "desfazer_visita"; visitaId: string }
  | { tipo: "reordenar"; ids: string[] }
  | { tipo: "incluir_hoje"; clienteId: string }
  | { tipo: "tirar_hoje"; visitaId: string }
  // Rotas (A0, A8). Os clientes marcados passam para esta rota (R01, R02)
  | { tipo: "salvar_rota"; rota: Rota; clienteIds: string[] }
  | { tipo: "excluir_rota"; rotaId: string }
  // R03: mudar ou pular uma data (só esta, esta e as próximas ou todas); a conta é de `mudarData`
  | { tipo: "mudar_data_rota"; rotaId: string; repeticao: Repeticao }
  | { tipo: "salvar_venda"; venda: Venda; faltou: string[] }
  | { tipo: "cancelar_venda"; vendaId: string; motivo: string }
  | { tipo: "receber"; pagamento: PagamentoFiado }
  | { tipo: "observar"; observacao: Observacao }
  | { tipo: "resolver_obs"; id: string }
  | { tipo: "fechar_dia"; custos: CustosDia }
  | { tipo: "reabrir_dia" }
  // Clientes (C2, C3)
  | { tipo: "novo_cliente"; cliente: Cliente }
  | { tipo: "editar_cliente"; cliente: Cliente }
  | { tipo: "inativar_cliente"; clienteId: string; data: DataISO }
  | { tipo: "reativar_cliente"; clienteId: string; data: DataISO }
  | { tipo: "chamar_de_volta"; clienteId: string; data: DataISO }
  // Estoque (D2, D3, D4)
  | { tipo: "novo_produto"; produto: Produto; data: DataISO }
  | { tipo: "editar_produto"; produto: Produto }
  /** Inativo some da venda, do estoque e dos avisos; o histórico continua. */
  | { tipo: "inativar_produto"; produtoId: string; data: DataISO }
  | { tipo: "reativar_produto"; produtoId: string }
  | {
      tipo: "dar_entrada";
      data: DataISO;
      fornecedorId?: string;
      itens: { produtoId: string; qtd: number; custo: number }[];
    }
  | {
      tipo: "ajustar_estoque";
      produtoId: string;
      contado: number;
      /** Estoque que a tela mostrava: o que vale é a diferença, não o total. */
      antes: number;
      motivo: MotivoAjuste;
      nota?: string;
      data: DataISO;
    }
  | { tipo: "nova_categoria"; nome: string }
  | { tipo: "excluir_categoria"; nome: string }
  | { tipo: "novo_fornecedor"; fornecedor: Fornecedor }
  // NF (G2)
  | {
      tipo: "marcar_nf";
      origem: EmissaoNF["origem"];
      origemId: string;
      status: EmissaoNF["status"];
      numero?: string;
      documento?: EmissaoNF["documento"];
      data: DataISO;
    }
  | { tipo: "desfazer_nf"; origem: EmissaoNF["origem"]; origemId: string }
  // Ajustes (I2, I3)
  | { tipo: "salvar_config"; config: Partial<Pick<Configuracao, "empresa" | "contador" | "taxa" | "imposto">> }
  | { tipo: "convidar"; convite: Convite }
  | { tipo: "tirar_convite"; id: string }
  | { tipo: "passo_inicio"; passo: PassoInicio; pronto: boolean }
  | { tipo: "importar_arquivo"; arquivo: string; data: DataISO };

/**
 * Envelope de uma ação. O `idem` nasce uma vez, no toque, e acompanha a ação
 * em toda tentativa de envio: o servidor aplica cada um só uma vez.
 */
export type Operacao = { idem: string; acao: Acao };

export function novaOperacao(acao: Acao): Operacao {
  return { idem: crypto.randomUUID(), acao };
}

/** Ações que geram registro: sem sinal, vão para a fila (R08). */
export const GRAVAM: ReadonlySet<Acao["tipo"]> = new Set<Acao["tipo"]>([
  "visitado",
  "desfazer_visita",
  "reordenar",
  "incluir_hoje",
  "tirar_hoje",
  "salvar_rota",
  "excluir_rota",
  "mudar_data_rota",
  "salvar_venda",
  "cancelar_venda",
  "receber",
  "observar",
  "resolver_obs",
  "fechar_dia",
  "reabrir_dia",
  "novo_cliente",
  "editar_cliente",
  "inativar_cliente",
  "reativar_cliente",
  "chamar_de_volta",
  "novo_produto",
  "editar_produto",
  "inativar_produto",
  "reativar_produto",
  "dar_entrada",
  "ajustar_estoque",
  "nova_categoria",
  "excluir_categoria",
  "novo_fornecedor",
  "marcar_nf",
  "desfazer_nf",
  "salvar_config",
  "convidar",
  "tirar_convite",
  "passo_inicio",
  "importar_arquivo",
]);

/** Id de um registro novo, criado na tela (uuid inteiro: não colide entre aparelhos). */
export function novoId(prefixo: string) {
  return `${prefixo}-${crypto.randomUUID()}`;
}

const idVisita = (diaId: string, clienteId: string) => `vi-${diaId}-${clienteId}`;

function mudarVisitas(e: Estado, fn: (v: DiaRota["visitas"]) => DiaRota["visitas"]) {
  return { ...e, dia: { ...e.dia, visitas: fn(e.dia.visitas) } };
}

function aplicar(e: Estado, a: Acao, idem: string): Estado {
  switch (a.tipo) {
    case "entrar":
      return { ...e, logado: true, perfilId: a.perfilId };
    case "sair":
      return { ...e, logado: false };
    case "perfil":
      return { ...e, perfilId: a.perfilId };
    case "sinal":
      return { ...e, online: a.online, pendentes: a.online ? 0 : e.pendentes };
    case "restaurar":
      return { ...a.estado, logado: e.logado, perfilId: e.perfilId };

    case "visitado":
      return mudarVisitas(e, (vs) =>
        vs.map((v) =>
          v.id === a.visitaId && v.resultado === "a_visitar"
            ? { ...v, resultado: "visitado" }
            : v,
        ),
      );
    case "desfazer_visita":
      return mudarVisitas(e, (vs) =>
        vs.map((v) =>
          v.id === a.visitaId && !v.vendaId ? { ...v, resultado: "a_visitar" } : v,
        ),
      );
    case "reordenar": {
      const ordem = new Map(a.ids.map((id, i) => [id, i]));
      const feitas = e.dia.visitas.filter((v) => !ordem.has(v.id));
      const base = feitas.length;
      return mudarVisitas(e, (vs) =>
        vs.map((v) => (ordem.has(v.id) ? { ...v, ordem: base + 1 + (ordem.get(v.id) ?? 0) } : v)),
      );
    }
    case "incluir_hoje": {
      if (e.dia.visitas.some((v) => v.clienteId === a.clienteId)) return e;
      const ordem = Math.max(0, ...e.dia.visitas.map((v) => v.ordem)) + 1;
      return mudarVisitas(e, (vs) => [
        ...vs,
        { id: idVisita(e.dia.id, a.clienteId), clienteId: a.clienteId, ordem, resultado: "a_visitar", foraDaRota: true },
      ]);
    }
    case "tirar_hoje":
      return mudarVisitas(e, (vs) =>
        vs.filter((v) => !(v.id === a.visitaId && v.foraDaRota && v.resultado === "a_visitar")),
      );

    case "salvar_rota": {
      const ids = new Set(a.clienteIds);
      const existe = e.rotas.some((r) => r.id === a.rota.id);
      return {
        ...e,
        rotas: existe ? e.rotas.map((r) => (r.id === a.rota.id ? a.rota : r)) : [...e.rotas, a.rota],
        clientes: e.clientes.map((c) =>
          ids.has(c.id) ? { ...c, rotaId: a.rota.id } : c.rotaId === a.rota.id ? { ...c, rotaId: undefined } : c,
        ),
      };
    }
    case "mudar_data_rota":
      return { ...e, rotas: e.rotas.map((r) => (r.id === a.rotaId ? { ...r, repeticao: a.repeticao } : r)) };
    case "excluir_rota":
      // Não apaga: o dia aberto e os fechados apontam para ela
      return {
        ...e,
        rotas: e.rotas.map((r) => (r.id === a.rotaId ? { ...r, arquivada: true } : r)),
        clientes: e.clientes.map((c) => (c.rotaId === a.rotaId ? { ...c, rotaId: undefined } : c)),
      };

    case "salvar_venda": {
      const v = a.venda;
      if (e.vendas.some((x) => x.id === v.id)) return e;
      // R27: baixa no estoque
      const baixa = new Map<string, number>();
      for (const i of v.itens) {
        if (i.produtoId) baixa.set(i.produtoId, (baixa.get(i.produtoId) ?? 0) + i.qtd);
      }
      const produtos = e.produtos.map((p) =>
        baixa.has(p.id) ? { ...p, estoque: p.estoque - (baixa.get(p.id) ?? 0) } : p,
      );
      const movimentos = [
        ...e.movimentos,
        ...[...baixa].map(([produtoId, qtd]) => ({
          id: `mv-${v.id}-${produtoId}-v`,
          produtoId,
          data: v.data,
          tipo: "venda" as const,
          qtd: -qtd,
          vendaId: v.id,
        })),
      ];
      // R16: o que faltou no estoque vira observação para a próxima visita
      const observacoes = [
        ...e.observacoes,
        ...a.faltou.map((texto, i) => ({
          id: `o-${v.id}-${i}`,
          clienteId: v.clienteId,
          etiqueta: "faltou" as const,
          texto,
          data: v.data,
        })),
      ];
      // A visita do cliente vira "comprou" (entra na rota se não estava)
      const naRota = e.dia.visitas.some((x) => x.clienteId === v.clienteId);
      const visitas = naRota
        ? e.dia.visitas.map((x) =>
            x.clienteId === v.clienteId ? { ...x, resultado: "comprou" as const, vendaId: v.id } : x,
          )
        : [
            ...e.dia.visitas,
            {
              id: idVisita(e.dia.id, v.clienteId),
              clienteId: v.clienteId,
              ordem: Math.max(0, ...e.dia.visitas.map((x) => x.ordem)) + 1,
              resultado: "comprou" as const,
              vendaId: v.id,
              foraDaRota: true,
            },
          ];
      return {
        ...e,
        vendas: [...e.vendas, v],
        produtos,
        movimentos,
        observacoes,
        dia: { ...e.dia, visitas },
      };
    }
    case "cancelar_venda": {
      // R29: itens voltam ao estoque, valor sai do fiado, venda fica no histórico
      const v = e.vendas.find((x) => x.id === a.vendaId);
      if (!v || v.status === "cancelada") return e;
      const outraVendaHoje = e.vendas.some(
        (x) => x.id !== v.id && x.status === "ativa" && x.clienteId === v.clienteId && x.data === v.data,
      );
      const volta = new Map<string, number>();
      for (const i of v.itens) {
        if (i.produtoId) volta.set(i.produtoId, (volta.get(i.produtoId) ?? 0) + i.qtd);
      }
      return {
        ...e,
        vendas: e.vendas.map((x) =>
          x.id === v.id ? { ...x, status: "cancelada", motivoCancelamento: a.motivo } : x,
        ),
        produtos: e.produtos.map((p) =>
          volta.has(p.id) ? { ...p, estoque: p.estoque + (volta.get(p.id) ?? 0) } : p,
        ),
        movimentos: [
          ...e.movimentos,
          ...[...volta].map(([produtoId, qtd]) => ({
            id: `mv-${v.id}-${produtoId}-c`,
            produtoId,
            data: v.data,
            tipo: "cancelamento" as const,
            qtd,
            vendaId: v.id,
          })),
        ],
        dia: {
          ...e.dia,
          visitas: e.dia.visitas.map((x) =>
            x.vendaId === v.id && !outraVendaHoje ? { ...x, resultado: "visitado", vendaId: undefined } : x,
          ),
        },
      };
    }
    case "receber":
      if (e.pagamentos.some((x) => x.id === a.pagamento.id)) return e;
      return { ...e, pagamentos: [...e.pagamentos, a.pagamento] };
    case "observar":
      if (e.observacoes.some((x) => x.id === a.observacao.id)) return e;
      return { ...e, observacoes: [...e.observacoes, a.observacao] };
    case "resolver_obs":
      return {
        ...e,
        observacoes: e.observacoes.map((o) => (o.id === a.id ? { ...o, resolvida: true } : o)),
      };
    case "fechar_dia": {
      // R49: o dia entra no histórico de custos de rota do mês
      const fechado: DiaFechado = {
        id: e.dia.id,
        rotaId: e.dia.rotaId,
        data: e.dia.data,
        custos: a.custos,
        desgaste: DESGASTE_CARRO,
      };
      return {
        ...e,
        dia: { ...e.dia, fechado: true, custos: a.custos },
        diasFechados: [...e.diasFechados.filter((d) => d.id !== e.dia.id), fechado],
      };
    }
    case "reabrir_dia":
      return {
        ...e,
        dia: { ...e.dia, fechado: false },
        diasFechados: e.diasFechados.filter((d) => d.id !== e.dia.id),
      };

    case "novo_cliente":
      if (e.clientes.some((c) => c.id === a.cliente.id)) return e;
      return { ...e, clientes: [...e.clientes, a.cliente] };
    case "editar_cliente":
      return { ...e, clientes: e.clientes.map((c) => (c.id === a.cliente.id ? a.cliente : c)) };
    case "inativar_cliente":
      // R40: inativo sai da rota (só as paradas que ainda não aconteceram)
      return {
        ...e,
        clientes: e.clientes.map((c) =>
          c.id === a.clienteId ? { ...c, ativo: false, inativadoEm: a.data } : c,
        ),
        dia: {
          ...e.dia,
          visitas: e.dia.visitas.filter(
            (v) => !(v.clienteId === a.clienteId && v.resultado === "a_visitar"),
          ),
        },
      };
    case "reativar_cliente":
      return {
        ...e,
        clientes: e.clientes.map((c) =>
          c.id === a.clienteId
            ? { ...c, ativo: true, reativadoEm: a.data, inativadoEm: undefined }
            : c,
        ),
      };
    case "chamar_de_volta":
      return {
        ...e,
        clientes: e.clientes.map((c) =>
          c.id === a.clienteId && !c.chamadas?.includes(a.data)
            ? { ...c, chamadas: [...(c.chamadas ?? []), a.data] }
            : c,
        ),
      };

    case "novo_produto": {
      const p = a.produto;
      // R44: o código é a chave do "6x57"; não pode repetir
      if (e.produtos.some((x) => x.id === p.id || x.sku === p.sku)) return e;
      const categorias = e.categorias.includes(p.categoria) || p.categoria === SEM_CATEGORIA
        ? e.categorias
        : [...e.categorias, p.categoria];
      const movimentos =
        p.estoque > 0
          ? [
              ...e.movimentos,
              {
                id: `mv-${p.id}-inicial`,
                produtoId: p.id,
                data: a.data,
                tipo: "entrada" as const,
                qtd: p.estoque,
                custo: p.custo,
                fornecedorId: p.fornecedorId,
              },
            ]
          : e.movimentos;
      return { ...e, produtos: [...e.produtos, p], categorias, movimentos };
    }
    case "editar_produto": {
      const p = a.produto;
      if (e.produtos.some((x) => x.id !== p.id && x.sku === p.sku)) return e;
      const categorias = e.categorias.includes(p.categoria) || p.categoria === SEM_CATEGORIA
        ? e.categorias
        : [...e.categorias, p.categoria];
      // O estoque só muda por entrada, venda ou ajuste: a edição não mexe nele
      return {
        ...e,
        categorias,
        produtos: e.produtos.map((x) => (x.id === p.id ? { ...p, estoque: x.estoque, inativoEm: x.inativoEm } : x)),
      };
    }
    case "inativar_produto":
      return {
        ...e,
        produtos: e.produtos.map((x) => (x.id === a.produtoId && !x.inativoEm ? { ...x, inativoEm: a.data } : x)),
      };
    case "reativar_produto":
      return {
        ...e,
        produtos: e.produtos.map((x) => (x.id === a.produtoId ? { ...x, inativoEm: undefined } : x)),
      };
    case "dar_entrada": {
      const itens = a.itens.filter((i) => i.qtd > 0 && e.produtos.some((p) => p.id === i.produtoId));
      if (itens.length === 0) return e;
      const porId = new Map(itens.map((i) => [i.produtoId, i]));
      return {
        ...e,
        // R47: o custo novo vale para o estoque inteiro daquele produto
        produtos: e.produtos.map((p) => {
          const i = porId.get(p.id);
          return i ? { ...p, estoque: p.estoque + i.qtd, custo: i.custo } : p;
        }),
        movimentos: [
          ...e.movimentos,
          ...itens.map((i) => ({
            id: `mv-${idem}-${i.produtoId}`,
            produtoId: i.produtoId,
            data: a.data,
            tipo: "entrada" as const,
            qtd: i.qtd,
            custo: i.custo,
            custoAntes: e.produtos.find((p) => p.id === i.produtoId)?.custo,
            fornecedorId: a.fornecedorId,
          })),
        ],
      };
    }
    case "ajustar_estoque": {
      // R48: não é venda e não entra no fechamento; só acerta a contagem
      const p = e.produtos.find((x) => x.id === a.produtoId);
      const diferenca = a.contado - a.antes;
      if (!p || a.contado < 0 || diferenca === 0) return e;
      return {
        ...e,
        produtos: e.produtos.map((x) => (x.id === p.id ? { ...x, estoque: x.estoque + diferenca } : x)),
        movimentos: [
          ...e.movimentos,
          {
            id: `mv-${idem}-${p.id}`,
            produtoId: p.id,
            data: a.data,
            tipo: "ajuste",
            qtd: diferenca,
            antes: a.antes,
            motivo: a.motivo,
            nota: a.nota,
          },
        ],
      };
    }
    case "nova_categoria": {
      const nome = a.nome.trim();
      if (!nome || nome === SEM_CATEGORIA || e.categorias.some((c) => c.toLowerCase() === nome.toLowerCase())) return e;
      return { ...e, categorias: [...e.categorias, nome] };
    }
    case "excluir_categoria":
      // R45: os produtos dela ficam "sem categoria"
      return {
        ...e,
        categorias: e.categorias.filter((c) => c !== a.nome),
        produtos: e.produtos.map((p) => (p.categoria === a.nome ? { ...p, categoria: SEM_CATEGORIA } : p)),
      };
    case "novo_fornecedor":
      if (e.fornecedores.some((f) => f.id === a.fornecedor.id)) return e;
      return { ...e, fornecedores: [...e.fornecedores, a.fornecedor] };

    case "marcar_nf": {
      // R51: emitida (com número opcional) ou "não precisa de NF"
      const outras = e.emissoes.filter((x) => !(x.origem === a.origem && x.origemId === a.origemId));
      const numero = a.numero?.trim() || undefined;
      return {
        ...e,
        emissoes: [
          ...outras,
          {
            id: `nf-${a.origem}-${a.origemId}`,
            origem: a.origem,
            origemId: a.origemId,
            status: a.status,
            numero: a.status === "emitida" ? numero : undefined,
            documento: a.status === "emitida" ? a.documento : undefined,
            data: a.data,
          },
        ],
      };
    }
    case "desfazer_nf":
      return {
        ...e,
        emissoes: e.emissoes.filter((x) => !(x.origem === a.origem && x.origemId === a.origemId)),
      };

    case "salvar_config":
      return { ...e, config: { ...e.config, ...a.config } };
    case "convidar":
      if (e.config.convites.some((c) => c.id === a.convite.id)) return e;
      return { ...e, config: { ...e.config, convites: [...e.config.convites, a.convite] } };
    case "tirar_convite":
      return { ...e, config: { ...e.config, convites: e.config.convites.filter((c) => c.id !== a.id) } };
    case "passo_inicio":
      return { ...e, config: { ...e.config, inicio: { ...e.config.inicio, [a.passo]: a.pronto } } };
    case "importar_arquivo":
      return { ...e, config: { ...e.config, importacao: { arquivo: a.arquivo, data: a.data } } };
  }
}

export function redutor(e: Estado, a: Acao, idem: string): Estado {
  const novo = aplicar(e, a, idem);
  if (novo !== e && !e.online && GRAVAM.has(a.tipo)) {
    return { ...novo, pendentes: novo.pendentes + 1 };
  }
  return novo;
}
