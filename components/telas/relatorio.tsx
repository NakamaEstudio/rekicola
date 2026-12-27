"use client";
// H Relatórios: o período (chips + "Escolher datas") e cada relatório
// aberto (H2 clientes, H3 produtos, H4 movimentação de um produto e os
// demais do hub). O período fica no estado da tela e vai para a URL com
// history.replaceState: trocar de período anima números e barras, sem
// recarregar a tela. Escolher cliente ou produto troca a tela (Tela com chave).
import {
  ArrowLeftRight,
  ArrowRight,
  BarChart3,
  Boxes,
  CalendarRange,
  ChevronRight,
  HandCoins,
  Package,
  PackagePlus,
  ShoppingBag,
  SlidersHorizontal,
  Trophy,
  Undo2,
  UserSearch,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useSearchParams } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { acharCliente, resumoFiado, ultimaCompra } from "@/lib/dados/consultas";
import { numeroPedido } from "@/lib/dados/fiscal";
import { useLoja } from "@/lib/dados/loja";
import {
  movimentacaoDoProduto,
  periodoAnterior,
  periodoDe,
  resumoDoPeriodo,
  serieMensal,
  topClientes,
  topProdutos,
  valoresEmAberto,
  vendasNoPeriodo,
  vendasPorForma,
  type Escala,
  type Movimentacao,
  type Periodo,
  type OrdemRanking,
} from "@/lib/dados/relatorios";
import type { Produto } from "@/lib/dados/tipos";
import { type DataISO, dataCurta, diaMes, diasEntre, mesAno, somarDias } from "@/lib/domain/datas";
import { contem } from "@/lib/busca";
import { statusEstoque, type StatusEstoque } from "@/lib/domain/estoque";
import { moeda, moedaCurta, NOME_FORMA, nomeComCodigo, pct } from "@/lib/formato";
import { BarraEmpilhada, COR_FORMA, COR_RECEBIDO, COR_VENDIDO, Colunas, eixoReais, partesPorForma, Ranking } from "../graficos";
import { AvatarCliente, FotoProduto } from "../imagens";
import { Busca, CabecalhoPagina, FaixaRolavel, Indicador, Painel, PainelLista } from "../ds";
import { Ir, Tela, useIr } from "../nav";
import { Botao, Chip, ComDica, cx, entrada, Folha, NumeroVivo, Rotulo, saida, Selo } from "../ui";

/* ------------------------------------------------------------------ */
/* Período                                                             */
/* ------------------------------------------------------------------ */

export type ValorPeriodo = {
  /** null = datas escolhidas à mão. */
  escala: Escala | null;
  periodo: Periodo;
  /** Como vai na URL: "mes" ou "2026-11-01_2026-12-17". */
  codigo: string;
};

const ESCALAS: { id: Escala; nome: string }[] = [
  { id: "dia", nome: "Dia" },
  { id: "semana", nome: "Semana" },
  { id: "mes", nome: "Mês" },
  { id: "ano", nome: "Ano" },
];

const DATA = /^\d{4}-\d{2}-\d{2}$/;

/** Lê o `p` da URL; qualquer coisa estranha vira o mês de hoje. */
export function lerPeriodo(codigo: string | null, hoje: DataISO): ValorPeriodo {
  if (codigo && ESCALAS.some((e) => e.id === codigo)) {
    const escala = codigo as Escala;
    return { escala, periodo: periodoDe(escala, hoje), codigo };
  }
  const [a, b] = (codigo ?? "").split("_");
  if (a && b && DATA.test(a) && DATA.test(b) && !Number.isNaN(Date.parse(a)) && !Number.isNaN(Date.parse(b))) {
    const [de, ate] = a <= b ? [a, b] : [b, a];
    return { escala: null, periodo: { de, ate }, codigo: `${de}_${ate}` };
  }
  return { escala: "mes", periodo: periodoDe("mes", hoje), codigo: "mes" };
}

function diaMesAno(d: DataISO) {
  return `${diaMes(d)}/${d.slice(2, 4)}`;
}

/** "Dezembro de 2026", "Semana de 14/12 a 20/12", "Hoje, qui, 17 dez"… */
export function rotuloPeriodo(v: ValorPeriodo) {
  const { de, ate } = v.periodo;
  switch (v.escala) {
    case "dia":
      return `Hoje, ${dataCurta(de)}`;
    case "semana":
      return `Semana de ${diaMes(de)} a ${diaMes(ate)}`;
    case "mes": {
      const t = mesAno(de);
      return t.charAt(0).toUpperCase() + t.slice(1);
    }
    case "ano":
      return `Ano de ${de.slice(0, 4)}`;
    case null:
      if (de === ate) return dataCurta(de);
      return de.slice(0, 4) === ate.slice(0, 4) ? `${diaMes(de)} a ${diaMesAno(ate)}` : `${diaMesAno(de)} a ${diaMesAno(ate)}`;
  }
}

/** Curto, para a linha de apoio de um número ("no mês", "na semana"…). */
export function noPeriodo(v: ValorPeriodo) {
  switch (v.escala) {
    case "dia":
      return "hoje";
    case "semana":
      return "na semana";
    case "mes":
      return "no mês";
    case "ano":
      return "no ano";
    case null:
      return "no período";
  }
}

/** Período no estado da tela, espelhado na URL (?p=) sem navegar. */
export function usePeriodo() {
  const { hoje } = useLoja();
  const params = useSearchParams();
  const [codigo, setCodigo] = useState(() => params.get("p"));
  const valor = lerPeriodo(codigo, hoje);
  const mudar = (novo: string) => {
    setCodigo(novo);
    const q = new URLSearchParams(window.location.search);
    q.set("p", novo);
    window.history.replaceState(null, "", `?${q.toString()}`);
  };
  return [valor, mudar] as const;
}

export function hrefRelatorio(id: IdRelatorio, codigo: string, extra = "") {
  return `/relatorios/ver?r=${id}&p=${encodeURIComponent(codigo)}${extra}`;
}

/** Chips Dia / Semana / Mês / Ano / Escolher datas (com a folha das datas). */
export function SeletorPeriodo({ valor, aoMudar, className }: { valor: ValorPeriodo; aoMudar: (codigo: string) => void; className?: string }) {
  const { hoje } = useLoja();
  const [aberta, setAberta] = useState(false);
  const [de, setDe] = useState(valor.periodo.de);
  const [ate, setAte] = useState(valor.periodo.ate);
  const abrir = () => {
    setDe(valor.periodo.de);
    setAte(valor.periodo.ate > hoje ? hoje : valor.periodo.ate);
    setAberta(true);
  };
  const atalhos: { nome: string; de: DataISO; ate: DataISO }[] = (() => {
    const mes = periodoDe("mes", hoje);
    const passado = periodoAnterior("mes", mes);
    const dias = (n: number) => somarDias(hoje, -(n - 1));
    return [
      { nome: "Mês passado", ...passado },
      { nome: "Últimos 30 dias", de: dias(30), ate: hoje },
      { nome: "Últimos 90 dias", de: dias(90), ate: hoje },
    ];
  })();
  const valido = DATA.test(de) && DATA.test(ate);
  const confirmar = () => {
    if (!valido) return;
    aoMudar(de <= ate ? `${de}_${ate}` : `${ate}_${de}`);
    setAberta(false);
  };

  return (
    <>
      <FaixaRolavel className={className}>
        {ESCALAS.map((e) => (
          <Chip key={e.id} ativo={valor.escala === e.id} onClick={() => aoMudar(e.id)}>
            {e.nome}
          </Chip>
        ))}
        <Chip ativo={valor.escala === null} onClick={abrir}>
          <CalendarRange size={16} />
          {valor.escala === null ? rotuloPeriodo(valor) : "Escolher datas"}
        </Chip>
      </FaixaRolavel>

      {/* No body: o cabeçalho anima com transform, e a folha é fixed */}
      {createPortal(
      <Folha
        aberta={aberta}
        aoFechar={() => setAberta(false)}
        titulo="Escolher datas"
        rodape={
          <Botao className="w-full" disabled={!valido} onClick={confirmar}>
            Ver período
          </Botao>
        }
      >
        <div className="flex flex-col gap-6 pt-2">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <CampoData rotulo="De" valor={de} aoMudar={setDe} max={hoje} />
            <CampoData rotulo="Até" valor={ate} aoMudar={setAte} max={hoje} />
          </div>
          <div className="flex flex-col gap-2">
            <Rotulo>Atalhos</Rotulo>
            <div className="flex flex-wrap gap-2">
              {atalhos.map((a) => (
                <Chip
                  key={a.nome}
                  ativo={de === a.de && ate === a.ate}
                  onClick={() => {
                    setDe(a.de);
                    setAte(a.ate);
                  }}
                >
                  {a.nome}
                </Chip>
              ))}
            </div>
          </div>
          {valido && (
            <p className="text-sm text-suave">
              {diasEntre(de <= ate ? de : ate, de <= ate ? ate : de) + 1} dias ·{" "}
              {rotuloPeriodo({ escala: null, periodo: de <= ate ? { de, ate } : { de: ate, ate: de }, codigo: "" })}
            </p>
          )}
        </div>
      </Folha>,
        document.body,
      )}
    </>
  );
}

function CampoData({ rotulo, valor, aoMudar, max }: { rotulo: string; valor: string; aoMudar: (v: string) => void; max: string }) {
  return (
    <label className="flex min-w-0 flex-col gap-2">
      <span className="text-sm text-suave">{rotulo}</span>
      <input
        type="date"
        value={valor}
        max={max}
        onChange={(e) => e.target.value && aoMudar(e.target.value)}
        className="num h-12 w-full min-w-0 rounded-2xl bg-white px-4 text-base text-tinta ring-1 ring-linha outline-none ring-inset focus:ring-2 focus:ring-turquesa"
      />
    </label>
  );
}

/* ------------------------------------------------------------------ */
/* Catálogo                                                            */
/* ------------------------------------------------------------------ */

export type IdRelatorio = "clientes" | "produtos" | "cliente" | "periodo" | "formas" | "aberto" | "estoque" | "produto";

export const RELATORIOS: Record<
  IdRelatorio,
  { titulo: string; icone: LucideIcon; secao: "quem" | "dinheiro" | "estoque"; usaPeriodo: boolean }
> = {
  clientes: { titulo: "Clientes que mais compram", icone: Trophy, secao: "quem", usaPeriodo: true },
  produtos: { titulo: "Produtos mais vendidos", icone: Package, secao: "quem", usaPeriodo: true },
  cliente: { titulo: "Vendas por cliente", icone: UserSearch, secao: "quem", usaPeriodo: true },
  periodo: { titulo: "Vendas por período", icone: BarChart3, secao: "dinheiro", usaPeriodo: true },
  formas: { titulo: "Vendas por forma de pagamento", icone: Wallet, secao: "dinheiro", usaPeriodo: true },
  aberto: { titulo: "Valores em aberto", icone: HandCoins, secao: "dinheiro", usaPeriodo: false },
  estoque: { titulo: "Situação do estoque", icone: Boxes, secao: "estoque", usaPeriodo: false },
  produto: { titulo: "Movimentação de um produto", icone: ArrowLeftRight, secao: "estoque", usaPeriodo: true },
};

function ehRelatorio(r: string | null): r is IdRelatorio {
  return r !== null && r in RELATORIOS;
}

/* ------------------------------------------------------------------ */
/* Tela de um relatório                                                */
/* ------------------------------------------------------------------ */

export function TelaRelatorio() {
  const params = useSearchParams();
  const r = params.get("r");
  const id = params.get("id");
  // O período não entra na chave: trocar de período anima, não remonta.
  return (
    <Tela chave={`${r ?? ""}:${id ?? ""}`}>
      <Relatorio r={r} id={id} />
    </Tela>
  );
}

function Relatorio({ r, id }: { r: string | null; id: string | null }) {
  const [periodo, mudarPeriodo] = usePeriodo();
  const reduzir = useReducedMotion();
  const voltar = { href: `/relatorios?p=${encodeURIComponent(periodo.codigo)}`, rotulo: "Voltar para relatórios" };

  if (!ehRelatorio(r)) {
    return (
      <div className="grade gap-y-6 pt-6 md:pt-8">
        <CabecalhoPagina className="tudo" voltar={voltar} titulo="Relatório não encontrado" />
      </div>
    );
  }

  const info = RELATORIOS[r];
  const props = { periodo, id };
  return (
    <div className="grade gap-y-6 pt-6 pb-12 md:pt-8">
      <motion.div {...entrada(0, reduzir)} className="tudo flex flex-col gap-4">
        <CabecalhoPagina
          voltar={voltar}
          titulo={info.titulo}
          linha={info.usaPeriodo ? rotuloPeriodo(periodo) : "Hoje"}
        />
        {info.usaPeriodo && <SeletorPeriodo valor={periodo} aoMudar={mudarPeriodo} />}
      </motion.div>

      {r === "clientes" && <RelClientes {...props} />}
      {r === "produtos" && <RelProdutos {...props} />}
      {r === "cliente" && <RelCliente {...props} />}
      {r === "periodo" && <RelPeriodo {...props} />}
      {r === "formas" && <RelFormas {...props} />}
      {r === "aberto" && <RelAberto />}
      {r === "estoque" && <RelEstoque {...props} />}
      {r === "produto" && <RelProduto {...props} />}
    </div>
  );
}

type PropsRel = { periodo: ValorPeriodo; id: string | null };

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** Bloco com a entrada em cascata, ocupando a linha toda. */
function Bloco({ i, children, className }: { i: number; children: ReactNode; className?: string }) {
  const reduzir = useReducedMotion();
  return (
    <motion.div {...entrada(i, reduzir)} className={cx("tudo min-w-0", className)}>
      {children}
    </motion.div>
  );
}

function Vazio({ children }: { children: ReactNode }) {
  return <p className="py-8 text-center text-sm text-suave">{children}</p>;
}

/** Link de linha de lista: área de toque grande e realce no hover. */
const LINK_LINHA = "group pressiona -mx-2 block rounded-2xl px-2 py-2 hover:bg-fundo";

/** Ordem dos rankings: valor, quantidade ou margem real (rodada de 22/12). */
function ChipsOrdem({
  valor,
  aoMudar,
  quantidade,
}: {
  valor: OrdemRanking;
  aoMudar: (o: OrdemRanking) => void;
  /** Como a quantidade se chama aqui: "Mais pedidos", "Mais unidades". */
  quantidade: string;
}) {
  const opcoes: [OrdemRanking, string][] = [
    ["valor", "Maior valor"],
    ["quantidade", quantidade],
    ["margem", "Maior margem"],
  ];
  return (
    <FaixaRolavel>
      {opcoes.map(([o, nome]) => (
        <Chip key={o} ativo={valor === o} onClick={() => aoMudar(o)}>
          {nome}
        </Chip>
      ))}
    </FaixaRolavel>
  );
}

/** A linha de baixo da ordem por margem: de onde o percentual saiu. */
const lucroSobreCusto = (l: { lucro: number; custo: number }) =>
  l.custo > 0 ? `Lucro ${moeda(l.lucro)} sobre custo de ${moeda(l.custo)}` : "Sem custo cadastrado";

/* H2 ---------------------------------------------------------------- */

function RelClientes({ periodo }: PropsRel) {
  const { estado } = useLoja();
  const { de, ate } = periodo.periodo;
  const [ordem, setOrdem] = useState<OrdemRanking>("valor");
  const linhas = useMemo(() => topClientes(estado, { de, ate }, undefined, ordem), [estado, de, ate, ordem]);
  const [todos, setTodos] = useState(false);
  const total = linhas.reduce((s, l) => s + l.valor, 0);
  const pedidos = linhas.reduce((s, l) => s + l.pedidos, 0);
  const visiveis = todos ? linhas : linhas.slice(0, 15);
  return (
    <>
      <Bloco i={1} className="grid grid-cols-2 gap-4 lg:gap-6">
        <Indicador rotulo="Total vendido" valor={<NumeroVivo valor={total} formatar={moedaCurta} />} linha={plural(pedidos, "pedido", "pedidos")} />
        <Indicador rotulo="Clientes" valor={<NumeroVivo valor={linhas.length} formatar={(v) => String(Math.round(v))} />} linha="compraram" />
      </Bloco>
      <Bloco i={2}>
        <PainelLista
          sempreCaixa
          tituloOculto
          titulo="Do maior para o menor"
          filtros={<ChipsOrdem valor={ordem} aoMudar={setOrdem} quantidade="Mais pedidos" />}
        >
          <Ranking
            vazio="Ninguém comprou"
            linhas={visiveis.map((l, i) => ({
              chave: l.cliente.id,
              rotulo: (
                <>
                  <span className="num mr-2 text-suave">{i + 1}</span>
                  {l.cliente.nome}
                </>
              ),
              sub:
                ordem === "margem"
                  ? lucroSobreCusto(l)
                  : `${ordem === "quantidade" ? moedaCurta(l.valor) : plural(l.pedidos, "pedido", "pedidos")} · última ${diaMes(l.ultima)}`,
              valor: ordem === "margem" ? Math.max(0, l.margem) : ordem === "quantidade" ? l.pedidos : l.valor,
              texto:
                ordem === "margem"
                  ? l.custo > 0 ? pct(l.margem) : "—"
                  : ordem === "quantidade"
                    ? plural(l.pedidos, "pedido", "pedidos")
                    : moedaCurta(l.valor),
              href: `/clientes/ficha?id=${l.cliente.id}`,
            }))}
            renderLinha={(l, conteudo) => (
              <Ir href={l.href!} className={cx(LINK_LINHA, "flex min-w-0 items-center gap-2")}>
                <div className="min-w-0 flex-1">{conteudo}</div>
                <ChevronRight size={16} aria-hidden className="shrink-0 text-suave transition-transform group-hover:translate-x-0.5" />
              </Ir>
            )}
          />
          {linhas.length > 15 && (
            <Botao variante="fantasma" onClick={() => setTodos((v) => !v)}>
              {todos ? "Mostrar menos" : `Ver todos (${linhas.length})`}
            </Botao>
          )}
        </PainelLista>
      </Bloco>
    </>
  );
}

/* H3 ---------------------------------------------------------------- */

function RelProdutos({ periodo }: PropsRel) {
  const { estado } = useLoja();
  const { de, ate } = periodo.periodo;
  const [ordem, setOrdem] = useState<OrdemRanking>("quantidade");
  const linhas = useMemo(() => topProdutos(estado, { de, ate }, undefined, ordem), [estado, de, ate, ordem]);
  const [todos, setTodos] = useState(false);
  const unidades = linhas.reduce((s, l) => s + l.qtd, 0);
  const visiveis = todos ? linhas : linhas.slice(0, 15);
  return (
    <>
      <Bloco i={1} className="grid grid-cols-2 gap-4 lg:gap-6">
        <Indicador rotulo="Vendidas" valor={<NumeroVivo valor={unidades} formatar={(v) => `${Math.round(v)} un`} />} linha={noPeriodo(periodo)} />
        <Indicador rotulo="Produtos" valor={<NumeroVivo valor={linhas.length} formatar={(v) => String(Math.round(v))} />} linha="diferentes" />
      </Bloco>
      <Bloco i={2}>
        <PainelLista
          sempreCaixa
          tituloOculto
          titulo="Produtos mais vendidos"
          filtros={<ChipsOrdem valor={ordem} aoMudar={setOrdem} quantidade="Mais unidades" />}
        >
          <Ranking
            vazio="Nada vendido"
            linhas={visiveis.map((l, i) => ({
              chave: l.chave,
              rotulo: (
                <>
                  <span className="num mr-2 text-suave">{i + 1}</span>
                  {nomeComCodigo(l)}
                </>
              ),
              sub:
                ordem === "margem"
                  ? lucroSobreCusto(l)
                  : `${ordem === "valor" ? `${l.qtd} un` : moedaCurta(l.valor)} · ${plural(l.clientes, "cliente", "clientes")}${l.produtoId ? "" : " · fora da lista"}`,
              valor: ordem === "margem" ? Math.max(0, l.margem) : ordem === "valor" ? l.valor : l.qtd,
              texto: ordem === "margem" ? (l.custo > 0 ? pct(l.margem) : "—") : ordem === "valor" ? moedaCurta(l.valor) : `${l.qtd} un`,
              href: l.produtoId ? hrefRelatorio("produto", periodo.codigo, `&id=${l.produtoId}`) : undefined,
            }))}
            renderLinha={(l, conteudo) =>
              l.href ? (
                <Ir href={l.href} className={cx(LINK_LINHA, "flex min-w-0 items-center gap-2")}>
                  <div className="min-w-0 flex-1">{conteudo}</div>
                  <ChevronRight size={16} aria-hidden className="shrink-0 text-suave transition-transform group-hover:translate-x-0.5" />
                </Ir>
              ) : (
                // sem link: o vão da seta mantém as barras alinhadas
                <div className="flex min-w-0 items-center gap-2 py-2">
                  <div className="min-w-0 flex-1">{conteudo}</div>
                  <span aria-hidden className="w-4 shrink-0" />
                </div>
              )
            }
          />
          {linhas.length > 15 && (
            <Botao variante="fantasma" onClick={() => setTodos((v) => !v)}>
              {todos ? "Mostrar menos" : `Ver todos (${linhas.length})`}
            </Botao>
          )}
        </PainelLista>
      </Bloco>
    </>
  );
}

/* Vendas por cliente ------------------------------------------------ */

function RelCliente({ periodo, id }: PropsRel) {
  const { estado } = useLoja();
  const { trocar } = useIr();
  const reduzir = useReducedMotion();
  const { de, ate } = periodo.periodo;
  const c = acharCliente(estado, id);
  const vendas = useMemo(
    () =>
      c
        ? vendasNoPeriodo(estado, { de, ate })
            .filter((v) => v.clienteId === c.id)
            .sort((a, b) => b.data.localeCompare(a.data) || (b.hora ?? "").localeCompare(a.hora ?? ""))
        : [],
    [estado, c, de, ate],
  );

  if (!c) return <EscolherCliente periodo={periodo} />;

  const total = vendas.reduce((s, v) => s + v.total, 0);
  const ultima = ultimaCompra(estado, c.id);
  return (
    <>
      <Bloco i={1}>
        <div className="cartao flex min-w-0 items-center gap-4 p-4 lg:p-6">
          <AvatarCliente cliente={c} tamanho={48} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-titulo text-xl font-bold text-naval">{c.nome}</p>
            <p className="truncate text-sm text-suave">{[c.bairro, c.cidade].filter(Boolean).join(", ") || "Sem endereço"}</p>
          </div>
          <Botao
            variante="contorno"
            tamanho="p"
            onClick={() => trocar(hrefRelatorio("cliente", periodo.codigo), "aba")}
          >
            Trocar
          </Botao>
        </div>
      </Bloco>
      <Bloco i={2} className="grid grid-cols-2 gap-4 lg:gap-6">
        <Indicador rotulo="Comprou" valor={<NumeroVivo valor={total} formatar={moedaCurta} />} linha={plural(vendas.length, "pedido", "pedidos")} />
        <Indicador
          rotulo="Por pedido"
          valor={<NumeroVivo valor={vendas.length ? total / vendas.length : 0} formatar={moedaCurta} />}
          linha={ultima ? `última ${diaMes(ultima)}` : "nunca comprou"}
        />
      </Bloco>
      <Bloco i={3}>
        <PainelLista
          sempreCaixa
          titulo="Pedidos"
          acao={
            <Ir href={`/clientes/ficha?id=${c.id}`} className="group inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold text-naval hover:bg-fundo">
              Abrir ficha <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
            </Ir>
          }
        >
          {vendas.length === 0 ? (
            <Vazio>Nenhum pedido</Vazio>
          ) : (
            <>
              <ul className="flex flex-col">
                <AnimatePresence mode="popLayout" initial={false}>
                  {vendas.map((v, i) => (
                    <motion.li
                      key={v.id}
                      layout={!reduzir}
                      {...entrada(i, reduzir)}
                      exit={reduzir ? undefined : saida}
                      className="flex min-w-0 items-center gap-4 py-3 shadow-[inset_0_-1px_0_var(--color-linha)]"
                    >
                      <span className="num grid size-12 shrink-0 place-items-center rounded-2xl bg-fundo text-sm text-naval">{diaMes(v.data)}</span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-tinta">Pedido {numeroPedido(v.id)}</p>
                        <p className="truncate text-sm text-suave">
                          {NOME_FORMA[v.forma]} · {plural(v.itens.reduce((s, x) => s + x.qtd, 0), "item", "itens")}
                        </p>
                      </div>
                      <span className="num shrink-0 text-base text-naval">{moeda(v.total)}</span>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
              <div className="flex items-center justify-between gap-4 rounded-2xl bg-fundo px-4 py-3">
                <span className="text-sm font-semibold text-tinta">Total {noPeriodo(periodo)}</span>
                <NumeroVivo valor={total} formatar={moeda} className="num text-lg text-naval" />
              </div>
            </>
          )}
        </PainelLista>
      </Bloco>
    </>
  );
}

function EscolherCliente({ periodo }: { periodo: ValorPeriodo }) {
  const { estado } = useLoja();
  const { trocar } = useIr();
  const reduzir = useReducedMotion();
  const [busca, setBusca] = useState("");
  const { de, ate } = periodo.periodo;
  const compraram = useMemo(() => topClientes(estado, { de, ate }), [estado, de, ate]);
  const valorDe = new Map(compraram.map((l) => [l.cliente.id, l]));
  const termo = busca.trim();
  const lista = [...estado.clientes]
    .filter((c) => !termo || contem(`${c.nome} ${c.cidade} ${c.bairro} ${c.contato}`, termo))
    .sort((a, b) => (valorDe.get(b.id)?.valor ?? -1) - (valorDe.get(a.id)?.valor ?? -1) || a.nome.localeCompare(b.nome));
  const visiveis = termo ? lista : lista.slice(0, 30);

  return (
    <Bloco i={1} className="flex flex-col gap-4">
      <Busca valor={busca} aoMudar={setBusca} rotulo="Buscar cliente" dica="Nome, cidade ou contato" className="w-full lg:max-w-md" />
      <PainelLista titulo="Escolha o cliente">
        <ul className="grid grid-cols-1 gap-2 xl:grid-cols-2">
          <AnimatePresence mode="popLayout" initial={false}>
            {visiveis.map((c, i) => {
              const l = valorDe.get(c.id);
              return (
                <motion.li key={c.id} layout={!reduzir} {...entrada(i, reduzir)} exit={reduzir ? undefined : saida}>
                  <button
                    type="button"
                    onClick={() => trocar(hrefRelatorio("cliente", periodo.codigo, `&id=${c.id}`), "aba")}
                    className="pressiona flex w-full min-w-0 items-center gap-4 rounded-2xl bg-white p-4 text-left ring-1 ring-linha ring-inset hover:bg-fundo"
                  >
                    <AvatarCliente cliente={c} tamanho={40} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-tinta">{c.nome}</span>
                      <span className="block truncate text-sm text-suave">
                        {l ? `${plural(l.pedidos, "pedido", "pedidos")} ${noPeriodo(periodo)}` : c.cidade || "Sem cidade"}
                      </span>
                    </span>
                    {l && <span className="num shrink-0 text-sm text-naval">{moedaCurta(l.valor)}</span>}
                  </button>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
        {visiveis.length === 0 && <Vazio>Nenhum cliente</Vazio>}
        {!termo && lista.length > visiveis.length && (
          <p className="text-center text-sm text-suave">Mais {lista.length - visiveis.length} na busca</p>
        )}
      </PainelLista>
    </Bloco>
  );
}

/* Vendas por período ------------------------------------------------ */

/** Meses do gráfico: 12 no Ano, 6 em Dia/Semana/Mês; datas à mão: os meses que elas cobrem (3 a 12). */
function mesesDoGrafico(v: ValorPeriodo) {
  if (v.escala === "ano") return 12;
  if (v.escala) return 6;
  const { de, ate } = v.periodo;
  const n = (Number(ate.slice(0, 4)) - Number(de.slice(0, 4))) * 12 + Number(ate.slice(5, 7)) - Number(de.slice(5, 7)) + 1;
  return Math.min(12, Math.max(3, n));
}

function RelPeriodo({ periodo }: PropsRel) {
  const { estado, hoje } = useLoja();
  const { de, ate } = periodo.periodo;
  const escala = periodo.escala;
  const meses = mesesDoGrafico(periodo);
  const fim = escala ? hoje : ate;
  const serie = useMemo(() => serieMensal(estado, fim, meses), [estado, fim, meses]);
  const resumo = useMemo(() => resumoDoPeriodo(estado, { de, ate }), [estado, de, ate]);
  const inicioSel = `${de.slice(0, 7)}-01`;
  const lista = [...serie].reverse();

  return (
    <>
      <Bloco i={1} className="grid grid-cols-2 gap-4 lg:gap-6">
        <Indicador
          rotulo="Vendido"
          valor={<NumeroVivo valor={resumo.vendas} formatar={moedaCurta} />}
          linha={plural(resumo.pedidos, "pedido", "pedidos")}
        />
        <Indicador
          rotulo="Recebido"
          valor={<NumeroVivo valor={resumo.recebido} formatar={moedaCurta} />}
          linha={`${moedaCurta(resumo.ficouEmAberto)} no fiado`}
        />
      </Bloco>
      <Bloco i={2}>
        <Painel titulo={`Últimos ${meses} meses`}>
          {/* Em 360 px, 12 meses × 2 barras não cabem: a faixa rola para o lado */}
          <div className="sem-barra -mx-4 overflow-x-auto px-4 lg:mx-0 lg:px-0">
            <div style={{ minWidth: meses > 6 ? meses * 40 + 48 : undefined }}>
              <Colunas
                key={`${fim}-${meses}`}
                colunas={serie.map((p) => ({
                  rotulo: p.rotulo,
                  valores: [p.vendido, p.recebido],
                  destaque: p.mes >= inicioSel && p.mes <= ate,
                }))}
                series={[
                  { chave: "vendido", rotulo: "Vendido", cor: COR_VENDIDO },
                  { chave: "recebido", rotulo: "Recebido", cor: COR_RECEBIDO },
                ]}
                formatar={moedaCurta}
                formatarEixo={eixoReais}
              />
            </div>
          </div>
        </Painel>
      </Bloco>
      <Bloco i={3}>
        <PainelLista sempreCaixa titulo="Mês a mês">
          <ul className="flex flex-col">
            {lista.map((p) => {
              const nome = mesAno(p.mes);
              return (
                <li
                  key={p.mes}
                  className={cx(
                    "flex min-w-0 items-center gap-4 py-3 shadow-[inset_0_-1px_0_var(--color-linha)] last:shadow-none",
                    p.mes >= inicioSel && p.mes <= ate && "font-semibold",
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-tinta first-letter:uppercase">{nome}</p>
                    <p className="truncate text-xs font-normal text-suave">
                      recebido {moedaCurta(p.recebido)}
                      {p.aberto > 0 ? ` · ${moedaCurta(p.aberto)} em aberto` : ""}
                    </p>
                  </div>
                  <NumeroVivo valor={p.vendido} formatar={moedaCurta} className="num shrink-0 text-base text-naval" />
                </li>
              );
            })}
          </ul>
        </PainelLista>
      </Bloco>
    </>
  );
}

/* Formas de pagamento ----------------------------------------------- */

function RelFormas({ periodo }: PropsRel) {
  const { estado } = useLoja();
  const reduzir = useReducedMotion();
  const { de, ate } = periodo.periodo;
  const linhas = useMemo(() => vendasPorForma(estado, { de, ate }), [estado, de, ate]);
  const total = linhas.reduce((s, l) => s + l.valor, 0);
  const pedidos = linhas.reduce((s, l) => s + l.pedidos, 0);
  const visiveis = linhas.filter((l) => l.valor > 0).sort((a, b) => b.valor - a.valor);
  const fiado = linhas.find((l) => l.forma === "fiado")?.valor ?? 0;
  return (
    <>
      <Bloco i={1} className="grid grid-cols-2 gap-4 lg:gap-6">
        <Indicador rotulo="Vendido" valor={<NumeroVivo valor={total} formatar={moedaCurta} />} linha={plural(pedidos, "pedido", "pedidos")} />
        <Indicador
          rotulo="No fiado"
          valor={<NumeroVivo valor={total ? (fiado / total) * 100 : 0} formatar={(v) => `${Math.round(v)}%`} />}
          linha={moedaCurta(fiado)}
        />
      </Bloco>
      <Bloco i={2}>
        <Painel titulo="Como vendeu">
          {total === 0 ? (
            <Vazio>Nada vendido</Vazio>
          ) : (
            <>
              <div className="pt-8">
                <BarraEmpilhada key={periodo.codigo} partes={partesPorForma(linhas)} formatar={moeda} legenda={false} altura={24} />
              </div>
              <ul className="flex flex-col">
                <AnimatePresence mode="popLayout" initial={false}>
                  {visiveis.map((l, i) => (
                    <motion.li
                      key={l.forma}
                      layout={!reduzir}
                      {...entrada(i, reduzir)}
                      exit={reduzir ? undefined : saida}
                      className="flex min-w-0 items-center gap-4 py-3 shadow-[inset_0_-1px_0_var(--color-linha)] last:shadow-none"
                    >
                      <span aria-hidden className="size-3 shrink-0 rounded-full" style={{ backgroundColor: COR_FORMA[l.forma] }} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-tinta">{NOME_FORMA[l.forma]}</p>
                        <p className="truncate text-xs text-suave">{plural(l.pedidos, "pedido", "pedidos")}</p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end">
                        <NumeroVivo valor={l.valor} formatar={moeda} className="num text-base text-naval" />
                        <NumeroVivo valor={(l.valor / total) * 100} formatar={(v) => `${Math.round(v)}%`} className="text-xs text-suave" />
                      </div>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
              {fiado > 0 && (
                <ComDica
                  rotulo="Por que o fiado conta como vendido"
                  dica="Fiado entra como vendido, mas o dinheiro ainda não chegou."
                  className="rounded-2xl bg-fundo px-4 py-2"
                >
                  {(botao) => (
                    <div className="flex min-w-0 items-center justify-between gap-2">
                      <Ir
                        href={hrefRelatorio("aberto", periodo.codigo)}
                        className="group -ml-4 inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold text-naval hover:bg-white"
                      >
                        Ver valores em aberto
                        <ArrowRight size={16} className="shrink-0 transition-transform group-hover:translate-x-0.5" />
                      </Ir>
                      {botao}
                    </div>
                  )}
                </ComDica>
              )}
            </>
          )}
        </Painel>
      </Bloco>
    </>
  );
}

/* Valores em aberto ------------------------------------------------- */

function RelAberto() {
  const { estado, hoje } = useLoja();
  const reduzir = useReducedMotion();
  const { linhas, resumo } = useMemo(
    () => ({ linhas: valoresEmAberto(estado, hoje), resumo: resumoFiado(estado, hoje) }),
    [estado, hoje],
  );
  const atrasados = linhas.filter((l) => l.fiado.status === "atrasado").length;
  return (
    <>
      <Bloco i={1} className="grid grid-cols-2 gap-4 lg:gap-6">
        <Indicador rotulo="Total na rua" valor={<NumeroVivo valor={resumo.total} formatar={moedaCurta} />} linha={plural(linhas.length, "cliente", "clientes")} />
        <Indicador
          alerta={resumo.atrasado > 0}
          rotulo="Atrasado"
          valor={<NumeroVivo valor={resumo.atrasado} formatar={moedaCurta} />}
          linha={plural(atrasados, "cliente", "clientes")}
        />
      </Bloco>
      <Bloco i={2}>
        <PainelLista titulo="Quem deve">
          {linhas.length === 0 ? (
            <Vazio>Ninguém deve</Vazio>
          ) : (
            <ul className="grid grid-cols-1 gap-2 xl:grid-cols-2">
              {linhas.map((l, i) => {
                const atrasado = l.fiado.status === "atrasado";
                const dias = diasEntre(l.desde, hoje);
                return (
                  <motion.li key={l.cliente.id} {...entrada(i + 2, reduzir)}>
                    <Ir
                      href={`/clientes/ficha?id=${l.cliente.id}`}
                      className="pressiona flex min-w-0 items-center gap-4 rounded-2xl bg-white p-4 ring-1 ring-linha ring-inset hover:bg-fundo"
                    >
                      <AvatarCliente cliente={l.cliente} tamanho={40} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-tinta">{l.cliente.nome}</p>
                        <p className="truncate text-sm text-suave">
                          desde {diaMes(l.desde)} · {dias === 0 ? "hoje" : plural(dias, "dia", "dias")}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span className={cx("num text-base", atrasado ? "text-atrasado" : "text-naval")}>{moeda(l.fiado.saldo)}</span>
                        <Selo tom={atrasado ? "atrasado" : "aberto"}>{atrasado ? "Atrasado" : "Em aberto"}</Selo>
                      </div>
                    </Ir>
                  </motion.li>
                );
              })}
            </ul>
          )}
        </PainelLista>
      </Bloco>
    </>
  );
}

/* Situação do estoque ----------------------------------------------- */

const ORDEM_ESTOQUE: Record<StatusEstoque, number> = { repor: 0, no_limite: 1, ok: 2 };
const NOME_STATUS: Record<StatusEstoque, string> = { repor: "Repor", no_limite: "No limite", ok: "OK" };
const COR_STATUS: Record<StatusEstoque, { barra: string; texto: string; selo: "atrasado" | "neutro" | "ok" }> = {
  repor: { barra: "bg-atrasado", texto: "text-atrasado", selo: "atrasado" },
  no_limite: { barra: "bg-naval", texto: "text-tinta", selo: "neutro" },
  ok: { barra: "bg-turquesa", texto: "text-turquesa-700", selo: "ok" },
};

function RelEstoque({ periodo }: PropsRel) {
  const { estado } = useLoja();
  const reduzir = useReducedMotion();
  const [filtro, setFiltro] = useState<StatusEstoque | "todos">("todos");
  const linhas = estado.produtos
    .filter((p) => !p.inativoEm)
    .map((p) => ({ p, st: statusEstoque(p.estoque, p.minimo) }))
    .sort(
      (a, b) =>
        ORDEM_ESTOQUE[a.st] - ORDEM_ESTOQUE[b.st] ||
        a.p.estoque / Math.max(1, a.p.minimo) - b.p.estoque / Math.max(1, b.p.minimo) ||
        a.p.nome.localeCompare(b.p.nome),
    );
  const conta = (s: StatusEstoque) => linhas.filter((l) => l.st === s).length;
  const lista = linhas.filter((l) => filtro === "todos" || l.st === filtro);

  return (
    <>
      <Bloco i={1}>
        <div className="cartao grid grid-cols-3 divide-x divide-linha p-4 lg:p-6">
          {(["repor", "no_limite", "ok"] as const).map((s) => (
            <div key={s} className="flex min-w-0 flex-col items-center gap-1 px-2">
              <span className={cx("num text-3xl", COR_STATUS[s].texto)}>{conta(s)}</span>
              <span className="truncate text-sm text-suave">{NOME_STATUS[s]}</span>
            </div>
          ))}
        </div>
      </Bloco>
      <Bloco i={2}>
        <PainelLista
          titulo="O que repor primeiro"
          filtros={
            <FaixaRolavel>
            <Chip ativo={filtro === "todos"} onClick={() => setFiltro("todos")}>
              Todos <span className="opacity-60">{linhas.length}</span>
            </Chip>
            {(["repor", "no_limite", "ok"] as const).map((s) => (
              <Chip key={s} ativo={filtro === s} onClick={() => setFiltro(s)}>
                {NOME_STATUS[s]} <span className="opacity-60">{conta(s)}</span>
              </Chip>
            ))}
          </FaixaRolavel>
          }
        >
          <ul className="grid grid-cols-1 gap-2 xl:grid-cols-2">
            <AnimatePresence mode="popLayout">
              {lista.map(({ p, st }, i) => {
                const cheio = Math.max(p.minimo * 2, p.estoque, 1);
                return (
                  <motion.li key={p.id} layout={!reduzir} {...entrada(i + 3, reduzir)} exit={reduzir ? undefined : saida}>
                    <Ir
                      href={hrefRelatorio("produto", periodo.codigo, `&id=${p.id}`)}
                      className="pressiona flex min-w-0 flex-col gap-3 rounded-2xl bg-white p-4 ring-1 ring-linha ring-inset hover:bg-fundo"
                    >
                      <div className="flex min-w-0 items-center gap-4">
                        <FotoProduto produto={p} tamanho={40} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold text-tinta">{nomeComCodigo(p)}</p>
                          <p className="truncate text-sm text-suave">
                            <span className={cx("num", COR_STATUS[st].texto)}>{p.estoque}</span> no estoque · mínimo {p.minimo}
                          </p>
                        </div>
                        <Selo tom={COR_STATUS[st].selo}>{NOME_STATUS[st]}</Selo>
                      </div>
                      {/* Barra fina: a marca no meio é o mínimo */}
                      <div className="relative h-1.5 w-full rounded-full bg-fundo">
                        <motion.div
                          className={cx("h-full rounded-full", COR_STATUS[st].barra)}
                          style={{ transformOrigin: "left" }}
                          initial={reduzir ? false : { scaleX: 0 }}
                          animate={{ scaleX: Math.min(1, p.estoque / cheio) }}
                          transition={{ duration: 0.6, delay: reduzir ? 0 : Math.min(i, 10) * 0.04, ease: [0.2, 0.8, 0.2, 1] }}
                        />
                        <span
                          aria-hidden
                          className="absolute -top-0.5 h-2.5 w-0.5 rounded-full bg-suave/60"
                          style={{ left: `${(p.minimo / cheio) * 100}%` }}
                        />
                      </div>
                    </Ir>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
          {lista.length === 0 && <Vazio>Nenhum produto</Vazio>}
        </PainelLista>
      </Bloco>
    </>
  );
}

/* H4 Movimentação de um produto ------------------------------------- */

function RelProduto({ periodo, id }: PropsRel) {
  const { estado } = useLoja();
  const { trocar } = useIr();
  const reduzir = useReducedMotion();
  const [busca, setBusca] = useState("");
  const produto = estado.produtos.find((p) => p.id === id);
  const termo = busca.trim();
  const achados = termo
    ? estado.produtos
        .filter((p) => contem(`${p.sku} ${p.nome} ${p.descricao ?? ""} ${p.categoria}`, termo))
        .slice(0, 8)
    : [];
  const escolher = (p: Produto) => {
    setBusca("");
    trocar(hrefRelatorio("produto", periodo.codigo, `&id=${p.id}`), "aba");
  };

  return (
    <>
      <Bloco i={1} className="relative z-10 flex flex-col gap-2">
        <Busca
          valor={busca}
          aoMudar={setBusca}
          rotulo="Buscar produto"
          dica={produto ? "Buscar outro produto" : "Código, nome ou categoria"}
          className="w-full lg:max-w-md"
        />
        <AnimatePresence>
          {termo && (
            <motion.ul
              initial={reduzir ? false : { opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduzir ? undefined : { opacity: 0, y: -8, transition: { duration: 0.15 } }}
              transition={{ duration: 0.2 }}
              className="cartao flex flex-col p-2 lg:max-w-md"
            >
              {achados.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => escolher(p)}
                    className="pressiona flex w-full min-w-0 items-center gap-4 rounded-2xl p-2 text-left hover:bg-fundo"
                  >
                    <FotoProduto produto={p} tamanho={40} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-tinta">{nomeComCodigo(p)}</span>
                      <span className="block truncate text-xs text-suave">
                        Código {p.sku} · {p.estoque} no estoque
                      </span>
                    </span>
                  </button>
                </li>
              ))}
              {achados.length === 0 && <li className="p-4 text-center text-sm text-suave">Nenhum produto</li>}
            </motion.ul>
          )}
        </AnimatePresence>
      </Bloco>
      {produto ? <Movimento produto={produto} periodo={periodo} /> : <EscolherProduto periodo={periodo} aoEscolher={escolher} />}
    </>
  );
}

function EscolherProduto({ periodo, aoEscolher }: { periodo: ValorPeriodo; aoEscolher: (p: Produto) => void }) {
  const { estado } = useLoja();
  const reduzir = useReducedMotion();
  const { de, ate } = periodo.periodo;
  const vendidos = useMemo(() => topProdutos(estado, { de, ate }), [estado, de, ate]);
  const qtdDe = new Map(vendidos.filter((l) => l.produtoId).map((l) => [l.produtoId!, l.qtd]));
  const lista = [...estado.produtos].sort(
    (a, b) => (qtdDe.get(b.id) ?? 0) - (qtdDe.get(a.id) ?? 0) || a.nome.localeCompare(b.nome),
  );
  return (
    <Bloco i={2}>
      <PainelLista titulo="Escolha o produto">
        {lista.length === 0 ? (
          <Vazio>Nenhum produto cadastrado</Vazio>
        ) : (
          <ul className="grid grid-cols-1 gap-2 xl:grid-cols-2">
            {lista.map((p, i) => {
              const qtd = qtdDe.get(p.id) ?? 0;
              return (
                <motion.li key={p.id} {...entrada(i + 3, reduzir)}>
                  <button
                    type="button"
                    onClick={() => aoEscolher(p)}
                    className="pressiona flex w-full min-w-0 items-center gap-4 rounded-2xl bg-white p-4 text-left ring-1 ring-linha ring-inset hover:bg-fundo"
                  >
                    <FotoProduto produto={p} tamanho={40} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-tinta">{nomeComCodigo(p)}</span>
                      <span className="block truncate text-sm text-suave">
                        {qtd ? `${qtd} vendidas · ` : ""}{p.estoque} no estoque
                      </span>
                    </span>
                    <ArrowRight size={16} className="shrink-0 text-suave" />
                  </button>
                </motion.li>
              );
            })}
          </ul>
        )}
      </PainelLista>
    </Bloco>
  );
}

const EVENTO: Record<Movimentacao["eventos"][number]["tipo"], { nome: string; icone: LucideIcon; tom: string }> = {
  venda: { nome: "Venda", icone: ShoppingBag, tom: "bg-fundo text-naval" },
  entrada: { nome: "Entrada", icone: PackagePlus, tom: "bg-turquesa-50 text-turquesa-700" },
  ajuste: { nome: "Ajuste", icone: SlidersHorizontal, tom: "bg-fundo text-suave" },
  cancelamento: { nome: "Cancelamento", icone: Undo2, tom: "bg-fundo text-suave" },
};

function Movimento({ produto, periodo }: { produto: Produto; periodo: ValorPeriodo }) {
  const { estado } = useLoja();
  const reduzir = useReducedMotion();
  const [verQuem, setVerQuem] = useState(false);
  const [tudo, setTudo] = useState(false);
  const { de, ate } = periodo.periodo;
  const mov = useMemo(() => movimentacaoDoProduto(estado, produto.id, { de, ate }), [estado, produto.id, de, ate]);
  const fornecedor = estado.fornecedores.find((f) => f.id === produto.fornecedorId)?.nome;
  const st = statusEstoque(mov.estoque, mov.minimo);
  const eventos = tudo ? mov.eventos : mov.eventos.slice(0, 20);
  const un = (v: number) => `${Math.round(v)} un`;

  return (
    <>
      <Bloco i={2}>
        <div className="flex min-w-0 items-center gap-4">
          <FotoProduto produto={produto} tamanho={56} />
          <div className="min-w-0 flex-1">
            <p className="line-clamp-2 font-titulo text-xl font-bold text-naval">{nomeComCodigo(produto)}</p>
            <p className="truncate text-sm text-suave">
              Código {produto.sku} · {produto.categoria}
              {fornecedor ? ` · ${fornecedor}` : ""}
            </p>
          </div>
        </div>
      </Bloco>

      <Bloco i={3} className="grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-6">
        <Quadro rotulo="Vendido" valor={<NumeroVivo valor={mov.vendido} formatar={un} />} linha={<NumeroVivo valor={mov.valorVendido} formatar={moeda} />} />
        <Quadro rotulo="Entrou no estoque" valor={<NumeroVivo valor={mov.entrou} formatar={un} />} />
        <Quadro
          rotulo="Clientes"
          valor={<NumeroVivo valor={mov.clientes.length} formatar={(v) => String(Math.round(v))} />}
          linha={mov.clientes.length ? (verQuem ? "Esconder" : "Ver quem comprou") : undefined}
          aberto={mov.clientes.length ? verQuem : undefined}
          aoTocar={mov.clientes.length ? () => setVerQuem((v) => !v) : undefined}
        />
        <Quadro
          rotulo="Estoque hoje"
          valor={<NumeroVivo valor={mov.estoque} formatar={un} />}
          linha={
            st === "repor" ? (
              <span className="text-atrasado">abaixo do mínimo ({mov.minimo})</span>
            ) : (
              <span className={st === "ok" ? "text-turquesa-700" : undefined}>mínimo {mov.minimo}</span>
            )
          }
        />
      </Bloco>

      <AnimatePresence initial={false}>
        {verQuem && mov.clientes.length > 0 && (
          <motion.div
            key="quem"
            className="tudo min-w-0 overflow-hidden"
            initial={reduzir ? { opacity: 0 } : { height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={reduzir ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }}
          >
            <Painel titulo="Quem comprou">
              <ul className="flex flex-col">
                {mov.clientes.map((q, i) => (
                  <motion.li key={q.cliente.id} {...entrada(i, reduzir)}>
                    <Ir href={`/clientes/ficha?id=${q.cliente.id}`} className={cx(LINK_LINHA, "flex min-w-0 items-center gap-4")}>
                      <AvatarCliente cliente={q.cliente} tamanho={40} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-tinta">{q.cliente.nome}</span>
                        <span className="block truncate text-xs text-suave">
                          {q.cliente.cidade || "Sem cidade"} · última {diaMes(q.ultima)}
                        </span>
                      </span>
                      <span className="num shrink-0 text-base text-naval">{q.qtd} un</span>
                    </Ir>
                  </motion.li>
                ))}
              </ul>
            </Painel>
          </motion.div>
        )}
      </AnimatePresence>

      <Bloco i={4}>
        <PainelLista sempreCaixa titulo={`Linha do tempo · ${mov.eventos.length}`}>
          {mov.eventos.length === 0 ? (
            <Vazio>Nada no período</Vazio>
          ) : (
            <ol className="flex flex-col">
              <AnimatePresence mode="popLayout" initial={false}>
                {eventos.map((ev, i) => {
                  const novoMes = i === 0 || eventos[i - 1].data.slice(0, 7) !== ev.data.slice(0, 7);
                  const t = EVENTO[ev.tipo];
                  const Icone = t.icone;
                  return (
                    <motion.li
                      key={`${ev.data}-${ev.tipo}-${ev.detalhe}-${i}`}
                      layout={!reduzir}
                      {...entrada(i, reduzir)}
                      exit={reduzir ? undefined : saida}
                      className="flex flex-col"
                    >
                      {novoMes && (
                        <p className={cx("pb-2 text-xs font-semibold tracking-wide text-suave uppercase", i > 0 && "pt-4")}>{mesAno(ev.data)}</p>
                      )}
                      <div className="flex min-w-0 items-start gap-4 px-2 py-3">
                        <span className={cx("grid size-8 shrink-0 place-items-center rounded-full", t.tom)}>
                          <Icone size={16} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-tinta">{t.nome}</p>
                          <p className="truncate text-sm text-suave">
                            {diaMes(ev.data)} · {ev.detalhe}
                          </p>
                        </div>
                        <span className={cx("num shrink-0 text-base", ev.qtd > 0 ? "text-turquesa-700" : "text-tinta")}>
                          {ev.qtd > 0 ? "+" : ev.qtd < 0 ? "−" : ""}
                          {Math.abs(ev.qtd)} un
                        </span>
                      </div>
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ol>
          )}
          {mov.eventos.length > 20 && (
            <Botao variante="fantasma" onClick={() => setTudo((v) => !v)}>
              {tudo ? "Mostrar menos" : `Ver tudo (${mov.eventos.length})`}
            </Botao>
          )}
        </PainelLista>
      </Bloco>
    </>
  );
}

/**
 * Quadro do 2×2 da H4. Diferente do Indicador, o rótulo e a linha de apoio
 * podem quebrar em duas linhas (em 360 px o quadro tem ~150 px).
 */
function Quadro({
  rotulo,
  valor,
  linha,
  aberto,
  aoTocar,
}: {
  rotulo: string;
  valor: ReactNode;
  linha?: ReactNode;
  aberto?: boolean;
  aoTocar?: () => void;
}) {
  const corpo = (
    <>
      <span className="line-clamp-2 text-sm font-medium text-suave">{rotulo}</span>
      <span className="num mt-auto block truncate text-2xl text-naval lg:text-3xl">{valor}</span>
      {linha && (
        <span className={cx("line-clamp-2 text-xs", aoTocar ? "font-semibold text-naval" : "text-suave")}>
          {linha}
          {aoTocar && (
            <motion.span aria-hidden className="ml-1 inline-block" animate={{ rotate: aberto ? 90 : 0 }}>
              <ArrowRight size={12} className="inline" />
            </motion.span>
          )}
        </span>
      )}
    </>
  );
  const classe = "cartao flex h-full min-w-0 flex-col gap-2 p-4 text-left lg:p-6";
  if (aoTocar) {
    return (
      <button
        type="button"
        aria-expanded={aberto}
        onClick={aoTocar}
        className={cx(classe, "pressiona ring-inset hover:bg-fundo", aberto && "ring-2 ring-naval/16")}
      >
        {corpo}
      </button>
    );
  }
  return <div className={classe}>{corpo}</div>;
}
