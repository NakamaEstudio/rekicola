"use client";
// H1 Relatórios: o período em chips e um cartão por relatório, cada um com
// uma prévia viva do período escolhido (troca o período, os números contam).
// Valores em aberto e Situação do estoque são de hoje, não do período.
import { ArrowRight } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useMemo, type ReactNode } from "react";
import { resumoFiado } from "@/lib/dados/consultas";
import { useLoja } from "@/lib/dados/loja";
import { resumoDoPeriodo, topClientes, topProdutos, vendasPorForma } from "@/lib/dados/relatorios";
import { statusEstoque } from "@/lib/domain/estoque";
import { moedaCurta, NOME_FORMA, nomeComCodigo } from "@/lib/formato";
import { CabecalhoPagina } from "../ds";
import { COR_FORMA } from "../graficos";
import { Ir } from "../nav";
import { cx, entrada, NumeroVivo, Rotulo } from "../ui";
import {
  hrefRelatorio,
  noPeriodo,
  RELATORIOS,
  rotuloPeriodo,
  SeletorPeriodo,
  usePeriodo,
  type IdRelatorio,
} from "./relatorio";

const SECOES: { id: "quem" | "dinheiro" | "estoque"; nome: string }[] = [
  { id: "quem", nome: "Quem e o quê" },
  { id: "dinheiro", nome: "Dinheiro" },
  { id: "estoque", nome: "Estoque" },
];

const inteiro = (v: number) => String(Math.round(v));

export function TelaRelatorios() {
  const { estado, hoje } = useLoja();
  const reduzir = useReducedMotion();
  const [periodo, mudarPeriodo] = usePeriodo();
  const { de, ate } = periodo.periodo;

  const previa = useMemo(() => {
    const p = { de, ate };
    const resumo = resumoDoPeriodo(estado, p);
    const clientes = topClientes(estado, p);
    const produtos = topProdutos(estado, p, 1);
    const formas = vendasPorForma(estado, p);
    const fiado = resumoFiado(estado, hoje);
    const st = estado.produtos.filter((x) => !x.inativoEm).map((x) => statusEstoque(x.estoque, x.minimo));
    return {
      resumo,
      topCliente: clientes.at(0),
      nClientes: clientes.length,
      topProduto: produtos.at(0),
      formas,
      naRua: fiado.total,
      atrasados: fiado.linhas.filter((l) => l.fiado.status === "atrasado").length,
      devendo: fiado.linhas.length,
      repor: st.filter((s) => s === "repor").length,
      noLimite: st.filter((s) => s === "no_limite").length,
    };
  }, [estado, hoje, de, ate]);

  const quando = noPeriodo(periodo);
  const nada = <p className="truncate text-sm text-suave">Nada vendido {quando}</p>;

  const PREVIAS: Record<IdRelatorio, ReactNode> = {
    clientes: previa.topCliente ? (
      <Previa
        valor={<span className="font-sans text-base font-semibold text-tinta">{previa.topCliente.cliente.nome}</span>}
        linha={
          <>
            <NumeroVivo valor={previa.topCliente.valor} formatar={moedaCurta} className="font-semibold text-naval" /> · de{" "}
            {previa.nClientes} {previa.nClientes === 1 ? "cliente" : "clientes"}
          </>
        }
      />
    ) : (
      nada
    ),
    produtos: previa.topProduto ? (
      <Previa
        valor={<span className="font-sans text-base font-semibold text-tinta">{nomeComCodigo(previa.topProduto)}</span>}
        linha={
          <>
            <NumeroVivo valor={previa.topProduto.qtd} formatar={(v) => `${Math.round(v)} un`} className="font-semibold text-naval" />{" "}
            {quando}
          </>
        }
      />
    ) : (
      nada
    ),
    cliente: (
      <Previa
        rotulo={`Compraram ${quando}`}
        valor={<NumeroVivo valor={previa.nClientes} formatar={(v) => `${Math.round(v)} ${Math.round(v) === 1 ? "cliente" : "clientes"}`} />}
      />
    ),
    periodo: (
      <Previa
        rotulo={`Vendido ${quando}`}
        valor={<NumeroVivo valor={previa.resumo.vendas} formatar={moedaCurta} />}
        linha={
          <>
            recebido <NumeroVivo valor={previa.resumo.recebido} formatar={moedaCurta} className="font-semibold text-naval" />
          </>
        }
      />
    ),
    formas: <PreviaFormas formas={previa.formas} chave={periodo.codigo} vazio={nada} />,
    aberto: (
      <Previa
        rotulo="Na rua hoje"
        valor={<NumeroVivo valor={previa.naRua} formatar={moedaCurta} />}
        linha={
          previa.atrasados ? (
            <span className="text-atrasado">
              {previa.atrasados} {previa.atrasados === 1 ? "cliente atrasado" : "clientes atrasados"}
            </span>
          ) : (
            `${previa.devendo} ${previa.devendo === 1 ? "cliente" : "clientes"}`
          )
        }
      />
    ),
    estoque: (
      <Previa
        rotulo="Para repor hoje"
        alerta={previa.repor > 0}
        valor={<NumeroVivo valor={previa.repor} formatar={(v) => `${Math.round(v)} ${Math.round(v) === 1 ? "produto" : "produtos"}`} />}
        linha={`${previa.noLimite} no limite`}
      />
    ),
    produto: previa.topProduto?.produtoId ? (
      <Previa
        rotulo="Mais saiu"
        valor={<span className="font-sans text-base font-semibold text-tinta">{nomeComCodigo(previa.topProduto)}</span>}
      />
    ) : previa.topProduto ? (
      <p className="truncate text-sm text-suave">Buscar produto</p>
    ) : (
      nada
    ),
  };

  let i = 2;
  return (
    <div className="grade gap-y-6 pt-6 pb-12 md:pt-8">
      <motion.div {...entrada(0, reduzir)} className="tudo flex flex-col gap-4">
        <CabecalhoPagina
          titulo="Relatórios"
          linha={
            <>
              {rotuloPeriodo(periodo)} · <NumeroVivo valor={previa.resumo.pedidos} formatar={inteiro} />{" "}
              {previa.resumo.pedidos === 1 ? "pedido" : "pedidos"}
            </>
          }
        />
        <SeletorPeriodo valor={periodo} aoMudar={mudarPeriodo} />
      </motion.div>

      {SECOES.map((s) => {
        const ids = (Object.keys(RELATORIOS) as IdRelatorio[]).filter((id) => RELATORIOS[id].secao === s.id);
        return (
          <section key={s.id} className="tudo flex min-w-0 flex-col gap-4">
            <motion.div {...entrada(i++, reduzir)}>
              <Rotulo>{s.nome}</Rotulo>
            </motion.div>
            <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 lg:gap-6">
              {ids.map((id) => {
                const info = RELATORIOS[id];
                const Icone = info.icone;
                return (
                  <motion.li key={id} {...entrada(i++, reduzir)} className="min-w-0">
                    <Ir
                      href={hrefRelatorio(id, periodo.codigo)}
                      className="group cartao pressiona flex h-full min-w-0 flex-col gap-4 p-4 hover:-translate-y-0.5 hover:shadow-flutua lg:p-6"
                    >
                      <div className="flex min-w-0 items-center gap-4">
                        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-naval-50 text-naval transition-transform group-hover:scale-105">
                          <Icone size={24} />
                        </span>
                        <p className="min-w-0 flex-1 font-titulo text-lg leading-6 font-bold text-pretty text-naval">{info.titulo}</p>
                        <ArrowRight size={16} className="shrink-0 text-suave transition-transform group-hover:translate-x-0.5 group-hover:text-naval" />
                      </div>
                      <div className="mt-auto min-w-0 rounded-2xl bg-fundo p-4">{PREVIAS[id]}</div>
                    </Ir>
                  </motion.li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

/** Sem `rotulo` quando o título do cartão já diz o que é o número. */
function Previa({ rotulo, valor, linha, alerta }: { rotulo?: string; valor: ReactNode; linha?: ReactNode; alerta?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      {rotulo && <p className="truncate text-xs font-medium text-suave">{rotulo}</p>}
      <div className={cx("num truncate text-2xl", alerta ? "text-atrasado" : "text-naval")}>{valor}</div>
      {linha && <p className="truncate text-sm text-suave">{linha}</p>}
    </div>
  );
}

/**
 * Barra fina por forma de pagamento (as cores validadas de COR_FORMA), sem
 * botões: o cartão inteiro já é um link. O nome e o % da maior vão escritos.
 */
function PreviaFormas({
  formas,
  chave,
  vazio,
}: {
  formas: ReturnType<typeof vendasPorForma>;
  chave: string;
  vazio: ReactNode;
}) {
  const reduzir = useReducedMotion();
  const visiveis = formas.filter((f) => f.valor > 0);
  const total = visiveis.reduce((s, f) => s + f.valor, 0);
  if (total === 0) return vazio;
  const maior = [...visiveis].sort((a, b) => b.valor - a.valor)[0];
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <p className="truncate text-base">
        <span className="font-semibold text-tinta">{NOME_FORMA[maior.forma]}</span>{" "}
        <NumeroVivo valor={(maior.valor / total) * 100} formatar={(v) => `${Math.round(v)}%`} className="num text-naval" />
      </p>
      <div key={chave} className="flex h-2 w-full gap-0.5 overflow-hidden rounded-[4px]" aria-hidden>
        {visiveis.map((f, i) => (
          <motion.span
            key={f.forma}
            className="h-full min-w-1"
            style={{ flexGrow: f.valor, flexBasis: 0, backgroundColor: COR_FORMA[f.forma], transformOrigin: "left" }}
            initial={reduzir ? false : { scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.5, delay: reduzir ? 0 : 0.06 * i, ease: [0.2, 0.8, 0.2, 1] }}
          />
        ))}
      </div>
      <ul className="flex min-w-0 flex-wrap gap-x-4 gap-y-1 text-xs text-suave">
        {visiveis.map((f) => (
          <li key={f.forma} className="flex items-center gap-1">
            <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ backgroundColor: COR_FORMA[f.forma] }} />
            {NOME_FORMA[f.forma]} <span className="num text-tinta">{Math.round((f.valor / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
