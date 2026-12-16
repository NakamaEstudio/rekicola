// Estado do protótipo e as ações que o mudam (redutor puro).
// No Supabase, cada ação vira uma escrita (ou RPC) nas tabelas equivalentes.
import type { CustosDia } from "../domain/rota";
import * as seed from "./seed";
import type {
  Cliente,
  DiaRota,
  MovimentoEstoque,
  Observacao,
  PagamentoFiado,
  Produto,
  Rota,
  Venda,
} from "./tipos";

export type Estado = {
  versao: 3;
  /** Login simulado (WhatsApp + código). No Supabase vira a sessão. */
  logado: boolean;
  perfilId: string;
  clientes: Cliente[];
  rotas: Rota[];
  produtos: Produto[];
  vendas: Venda[];
  pagamentos: PagamentoFiado[];
  observacoes: Observacao[];
  movimentos: MovimentoEstoque[];
  dia: DiaRota;
  /** R08: simula o aparelho sem sinal e a fila de registros guardados. */
  online: boolean;
  pendentes: number;
};

export function estadoInicial(): Estado {
  return structuredClone({
    versao: 3,
    logado: false,
    perfilId: "p-renato",
    clientes: seed.clientes,
    rotas: seed.rotas,
    produtos: seed.produtos,
    vendas: seed.vendas,
    pagamentos: seed.pagamentos,
    observacoes: seed.observacoes,
    movimentos: [],
    dia: seed.diaDeHoje,
    online: true,
    pendentes: 0,
  });
}

export type Acao =
  | { tipo: "entrar"; perfilId: string }
  | { tipo: "sair" }
  | { tipo: "perfil"; perfilId: string }
  | { tipo: "sinal"; online: boolean }
  | { tipo: "restaurar" }
  | { tipo: "visitado"; visitaId: string }
  | { tipo: "desfazer_visita"; visitaId: string }
  | { tipo: "reordenar"; ids: string[] }
  | { tipo: "incluir_hoje"; clienteId: string }
  | { tipo: "tirar_hoje"; visitaId: string }
  | { tipo: "salvar_venda"; venda: Venda; faltou: string[] }
  | { tipo: "cancelar_venda"; vendaId: string; motivo: string }
  | { tipo: "receber"; pagamento: PagamentoFiado }
  | { tipo: "observar"; observacao: Observacao }
  | { tipo: "resolver_obs"; id: string }
  | { tipo: "fechar_dia"; custos: CustosDia }
  | { tipo: "reabrir_dia" };

/** Ações que geram registro: sem sinal, vão para a fila (R08). */
const GRAVAM = new Set<Acao["tipo"]>([
  "visitado",
  "desfazer_visita",
  "reordenar",
  "incluir_hoje",
  "tirar_hoje",
  "salvar_venda",
  "cancelar_venda",
  "receber",
  "observar",
  "resolver_obs",
  "fechar_dia",
]);

let seq = 0;
export function novoId(prefixo: string) {
  seq += 1;
  const aleatorio =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().slice(0, 8)
      : String(seq);
  return `${prefixo}-${aleatorio}`;
}

function mudarVisitas(e: Estado, fn: (v: DiaRota["visitas"]) => DiaRota["visitas"]) {
  return { ...e, dia: { ...e.dia, visitas: fn(e.dia.visitas) } };
}

function aplicar(e: Estado, a: Acao): Estado {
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
      return { ...estadoInicial(), logado: e.logado, perfilId: e.perfilId };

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
        { id: novoId("vi"), clienteId: a.clienteId, ordem, resultado: "a_visitar", foraDaRota: true },
      ]);
    }
    case "tirar_hoje":
      return mudarVisitas(e, (vs) =>
        vs.filter((v) => !(v.id === a.visitaId && v.foraDaRota && v.resultado === "a_visitar")),
      );

    case "salvar_venda": {
      const v = a.venda;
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
          id: novoId("mv"),
          produtoId,
          data: v.data,
          tipo: "venda" as const,
          qtd: -qtd,
          vendaId: v.id,
        })),
      ];
      // R16: o que faltou no carro vira observação para a próxima visita
      const observacoes = [
        ...e.observacoes,
        ...a.faltou.map((texto) => ({
          id: novoId("o"),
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
              id: novoId("vi"),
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
            id: novoId("mv"),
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
      return { ...e, pagamentos: [...e.pagamentos, a.pagamento] };
    case "observar":
      return { ...e, observacoes: [...e.observacoes, a.observacao] };
    case "resolver_obs":
      return {
        ...e,
        observacoes: e.observacoes.map((o) => (o.id === a.id ? { ...o, resolvida: true } : o)),
      };
    case "fechar_dia":
      return { ...e, dia: { ...e.dia, fechado: true, custos: a.custos } };
    case "reabrir_dia":
      return { ...e, dia: { ...e.dia, fechado: false } };
  }
}

export function redutor(e: Estado, a: Acao): Estado {
  const novo = aplicar(e, a);
  if (novo !== e && !e.online && GRAVAM.has(a.tipo)) {
    return { ...novo, pendentes: novo.pendentes + 1 };
  }
  return novo;
}
