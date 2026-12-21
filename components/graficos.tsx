"use client";
// Gráficos do Painel, Fechamento e Relatórios, em SVG/HTML com motion (sem
// biblioteca). Regras da skill de dataviz:
// - cor por identidade, em ordem fixa (a paleta passou no validador de
//   daltonismo; três tons ficam abaixo de 3:1 no branco, então todo
//   gráfico leva legenda com o valor escrito);
// - barras finas (≤ 24 px), ponta arredondada de 4 px, base reta, 2 px de
//   respiro entre segmentos; grade de 1 px recessiva;
// - toque ou mouse mostra o valor de cada marca.
import { motion, useReducedMotion } from "motion/react";
import { useState, type ReactNode } from "react";
import type { FormaPagamento } from "@/lib/domain/preco";
import { NOME_FORMA } from "@/lib/formato";
import { cx } from "./ui";

/** Paleta categórica validada (validador da skill), na ordem de FORMAS. */
export const COR_FORMA: Record<FormaPagamento, string> = {
  pix_pj: "#257de0",
  pix_pf: "#f47230",
  dinheiro: "#00b894",
  cheque: "#f2a600",
  cartao: "#ee7fac",
  // Violeta mais escuro que o slot 7: passa ao lado do azul do PIX PJ
  boleto: "#4a3aa7",
  fiado: "#008a17",
};

/** Duas séries (vendido × recebido): slots 1 e 3, validados juntos. */
export const COR_VENDIDO = "#257de0";
export const COR_RECEBIDO = "#00b894";
/** Uma série só (rankings): o azul-marinho da marca. */
export const COR_UNICA = "#1b365d";

const SUAVE = [0.2, 0.8, 0.2, 1] as const;

export type Parte = { chave: string; rotulo: string; valor: number; cor: string };

/**
 * Barra empilhada horizontal (F1 "Por forma de pagamento"): um segmento por
 * parte, 2 px de respiro entre eles, legenda com valor e % embaixo.
 */
export function BarraEmpilhada({
  partes,
  formatar,
  legenda = true,
  altura = 16,
}: {
  partes: Parte[];
  formatar: (v: number) => string;
  legenda?: boolean;
  altura?: number;
}) {
  const reduzir = useReducedMotion();
  const [foco, setFoco] = useState<string | null>(null);
  const visiveis = partes.filter((p) => p.valor > 0);
  const total = visiveis.reduce((s, p) => s + p.valor, 0);
  const atual = visiveis.find((p) => p.chave === foco);
  return (
    <div className="flex flex-col gap-4">
      <div className="relative">
        <div className="flex w-full gap-0.5 overflow-hidden rounded-[4px]" style={{ height: altura }}>
          {total === 0 && <span className="h-full w-full rounded-[4px] bg-fundo" />}
          {visiveis.map((p, i) => (
            <motion.button
              key={p.chave}
              type="button"
              aria-label={`${p.rotulo}: ${formatar(p.valor)}`}
              onPointerEnter={(e) => e.pointerType === "mouse" && setFoco(p.chave)}
              onPointerLeave={(e) => e.pointerType === "mouse" && setFoco(null)}
              // no mouse o passar já abre; o clique não fecha. No toque, tocar de novo fecha.
              onPointerUp={(e) => e.pointerType !== "mouse" && setFoco(foco === p.chave ? null : p.chave)}
              onKeyUp={(e) => (e.key === "Enter" || e.key === " ") && setFoco(foco === p.chave ? null : p.chave)}
              initial={reduzir ? false : { scaleX: 0 }}
              animate={{ scaleX: 1, opacity: foco && foco !== p.chave ? 0.35 : 1 }}
              transition={{ duration: 0.5, delay: reduzir ? 0 : 0.06 * i, ease: SUAVE }}
              style={{ flexGrow: p.valor, flexBasis: 0, backgroundColor: p.cor, transformOrigin: "left" }}
              className="h-full min-w-1"
            />
          ))}
        </div>
        {atual && (
          <p className="pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 rounded-full bg-tinta px-4 py-1 text-xs font-semibold whitespace-nowrap text-white shadow-flutua">
            {atual.rotulo} · {formatar(atual.valor)} · {Math.round((atual.valor / total) * 100)}%
          </p>
        )}
      </div>
      {legenda && (
        <ul className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm md:grid-cols-3">
          {visiveis.map((p) => (
            <li key={p.chave} className="flex min-w-0 items-center gap-2">
              <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: p.cor }} />
              <span className="min-w-0 truncate text-suave">{p.rotulo}</span>
              <span className="num ml-auto shrink-0 text-xs text-tinta">{Math.round((p.valor / total) * 100)}%</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function partesPorForma(linhas: { forma: FormaPagamento; valor: number }[]): Parte[] {
  return linhas.map((l) => ({ chave: l.forma, rotulo: NOME_FORMA[l.forma], valor: l.valor, cor: COR_FORMA[l.forma] }));
}

export type LinhaRanking = {
  chave: string;
  rotulo: ReactNode;
  sub?: ReactNode;
  valor: number;
  /** Texto do valor na ponta (um número só). */
  texto: string;
  cor?: string;
  href?: string;
};

/**
 * Ranking em barras horizontais (clientes que mais compram, produtos mais
 * vendidos, como o dinheiro entrou): nome em cima, barra fina, valor à direita.
 */
export function Ranking({
  linhas,
  cor = COR_UNICA,
  vazio = "Nada no período.",
  renderLinha,
}: {
  linhas: LinhaRanking[];
  cor?: string;
  vazio?: string;
  /** Envolve a linha (ex.: num link). */
  renderLinha?: (l: LinhaRanking, conteudo: ReactNode) => ReactNode;
}) {
  const reduzir = useReducedMotion();
  const maior = Math.max(...linhas.map((l) => l.valor), 0);
  if (linhas.length === 0) return <p className="text-sm text-suave">{vazio}</p>;
  return (
    <ol className="flex flex-col gap-4">
      {linhas.map((l, i) => {
        const conteudo = (
          <div className="flex flex-col gap-2">
            <div className="flex min-w-0 items-baseline justify-between gap-4">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-tinta">{l.rotulo}</p>
                {l.sub && <p className="truncate text-xs text-suave">{l.sub}</p>}
              </div>
              <p className="num shrink-0 text-sm text-tinta">{l.texto}</p>
            </div>
            <div className="h-2 w-full rounded-[4px] bg-fundo">
              <motion.div
                className="h-full rounded-[4px]"
                style={{ backgroundColor: l.cor ?? cor, transformOrigin: "left" }}
                initial={reduzir ? false : { scaleX: 0 }}
                animate={{ scaleX: maior > 0 ? l.valor / maior : 0 }}
                transition={{ duration: 0.6, delay: reduzir ? 0 : 0.05 * i, ease: SUAVE }}
              />
            </div>
          </div>
        );
        return <li key={l.chave}>{renderLinha ? renderLinha(l, conteudo) : conteudo}</li>;
      })}
    </ol>
  );
}

export type Serie = { chave: string; rotulo: string; cor: string };
export type Coluna = { rotulo: string; valores: number[]; destaque?: boolean };

/**
 * Colunas agrupadas (vendido × recebido por mês; semanas do mês). Uma
 * escala só, base comum, grade de 1 px. A leitura embaixo mostra a coluna
 * em destaque; tocar noutra coluna troca a leitura.
 */
export function Colunas({
  colunas,
  series,
  formatar,
  formatarEixo,
  altura = 176,
}: {
  colunas: Coluna[];
  series: Serie[];
  formatar: (v: number) => string;
  formatarEixo: (v: number) => string;
  altura?: number;
}) {
  const reduzir = useReducedMotion();
  const [foco, setFoco] = useState<number | null>(null);
  const maior = Math.max(...colunas.flatMap((c) => c.valores), 1);
  const passo = degrau(maior);
  const topo = Math.ceil(maior / passo) * passo;
  const linhas = Array.from({ length: Math.round(topo / passo) + 1 }, (_, i) => i * passo);
  // Sem toque, a leitura mostra a coluna em destaque (ou a última), nunca uma instrução.
  let padrao = colunas.length - 1;
  colunas.forEach((c, i) => {
    if (c.destaque) padrao = i;
  });
  const atual = colunas[foco ?? padrao] ?? null;
  return (
    <div className="flex flex-col gap-4">
      {series.length > 1 && (
        <ul className="flex flex-wrap gap-4 text-sm">
          {series.map((s) => (
            <li key={s.chave} className="flex items-center gap-2 text-suave">
              <span aria-hidden className="size-2.5 rounded-full" style={{ backgroundColor: s.cor }} />
              {s.rotulo}
            </li>
          ))}
        </ul>
      )}
      <div className="relative flex gap-2" style={{ height: altura + 24 }}>
        {/* eixo e grade */}
        <div className="pointer-events-none absolute inset-x-0 top-0" style={{ height: altura }}>
          {linhas.map((v) => (
            <div
              key={v}
              className="absolute inset-x-0 flex items-center gap-2"
              style={{ bottom: `${(v / topo) * 100}%`, transform: "translateY(50%)" }}
            >
              <span className="num w-10 shrink-0 text-right text-xs text-suave">{formatarEixo(v)}</span>
              <span className={cx("h-px flex-1", v === 0 ? "bg-suave/40" : "bg-linha")} />
            </div>
          ))}
        </div>
        <div className="w-10 shrink-0" />
        <div className="relative flex flex-1 items-end justify-around gap-1">
          {colunas.map((c, i) => (
            <button
              key={c.rotulo + i}
              type="button"
              aria-label={`${c.rotulo}: ${c.valores.map((v, n) => `${series[n]?.rotulo} ${formatar(v)}`).join(", ")}`}
              onPointerEnter={(e) => e.pointerType === "mouse" && setFoco(i)}
              onPointerLeave={(e) => e.pointerType === "mouse" && setFoco(null)}
              onPointerUp={(e) => e.pointerType !== "mouse" && setFoco(foco === i ? null : i)}
              onKeyUp={(e) => (e.key === "Enter" || e.key === " ") && setFoco(foco === i ? null : i)}
              className={cx(
                "group relative flex h-full min-w-0 flex-1 flex-col items-center justify-end rounded-xl transition-colors",
                foco === i ? "bg-naval-50/70" : "hover:bg-naval-50/40",
              )}
            >
              <div className="flex w-full items-end justify-center gap-0.5" style={{ height: altura }}>
                {c.valores.map((v, n) => (
                  <motion.span
                    key={n}
                    className="block w-full max-w-6 rounded-t-[4px]"
                    style={{ backgroundColor: series[n]?.cor, transformOrigin: "bottom", height: `${(v / topo) * 100}%` }}
                    initial={reduzir ? false : { scaleY: 0 }}
                    animate={{ scaleY: 1, opacity: foco !== null && foco !== i ? 0.4 : 1 }}
                    transition={{ duration: 0.55, delay: reduzir ? 0 : 0.04 * i + 0.03 * n, ease: SUAVE }}
                  />
                ))}
              </div>
              <span className={cx("mt-2 h-4 text-xs leading-4", c.destaque ? "font-semibold text-naval" : "text-suave")}>
                {c.rotulo}
              </span>
            </button>
          ))}
        </div>
      </div>
      <div aria-live="polite" className="flex min-h-10 flex-wrap items-center gap-x-4 gap-y-1 rounded-2xl bg-fundo px-4 py-2 text-xs">
        {atual && (
          <>
            <span className="font-semibold text-tinta">{atual.rotulo}</span>
            {atual.valores.map((v, n) => (
              <span key={n} className="flex items-center gap-2 text-suave">
                <span aria-hidden className="size-2 rounded-full" style={{ backgroundColor: series[n]?.cor }} />
                {series[n]?.rotulo} <span className="num text-tinta">{formatar(v)}</span>
              </span>
            ))}
          </>
        )}
      </div>
    </div>
  );
}

/** Passo "redondo" do eixo: 1, 2 ou 5 × potência de 10, para ~4 linhas. */
function degrau(maior: number) {
  const bruto = maior / 4;
  const potencia = 10 ** Math.floor(Math.log10(bruto));
  const n = bruto / potencia;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * potencia;
}

/** "R$ 12 mil" para eixos; abaixo de mil, o número cheio. */
export function eixoReais(v: number) {
  if (v === 0) return "0";
  if (v >= 1000) return `${(v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil`;
  return String(Math.round(v));
}
