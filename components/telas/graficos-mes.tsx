"use client";
// F1.1 O mês em gráficos: vendido × recebido, semanas contra o mês
// passado, como o dinheiro entrou, quem mais comprou e o que mais saiu.
// Gráficos de components/graficos (paleta validada; valores sempre
// escritos ao lado, porque três cores ficam abaixo de 3:1 no branco).
import { motion, useReducedMotion } from "motion/react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useLoja } from "@/lib/dados/loja";
import {
  entradaPorForma,
  mesDe,
  periodoAnterior,
  resumoDoPeriodo,
  serieMensal,
  topClientes,
  topProdutos,
  vendasPorSemana,
  type Periodo,
} from "@/lib/dados/relatorios";
import { mesAno, somarMeses } from "@/lib/domain/datas";
import { moeda, NOME_FORMA, pct } from "@/lib/formato";
import { Colunas, COR_FORMA, COR_RECEBIDO, COR_VENDIDO, eixoReais, Ranking } from "../graficos";
import { CabecalhoPagina, FaixaRolavel, Painel } from "../ds";
import { Ir } from "../nav";
import { Chip, entrada, NumeroVivo } from "../ui";

type Janela = "mes" | "6" | "12";

/** Mês passado: cinza de contexto (não é uma série de cor). */
const COR_ANTES = "#C9CFD7";

export function TelaGraficosMes() {
  const { estado, hoje } = useLoja();
  const reduzir = useReducedMotion();
  const params = useSearchParams();
  const mes = params.get("mes") ?? `${hoje.slice(0, 7)}-01`;
  const [janela, setJanela] = useState<Janela>("mes");

  const doMes = mesDe(mes);
  const meses = janela === "mes" ? 1 : Number(janela);
  const periodo: Periodo = { de: somarMeses(doMes.de, -(meses - 1)), ate: doMes.ate };
  const r = resumoDoPeriodo(estado, periodo);
  // a série termina no mês escolhido, não em hoje
  const serie = serieMensal(estado, doMes.de, Math.max(meses, 2)).slice(-meses);
  const semanas = vendasPorSemana(estado, doMes);
  const semanasAntes = vendasPorSemana(estado, periodoAnterior("mes", doMes));
  const entrou = entradaPorForma(estado, periodo).filter((f) => f.valor > 0);
  const totalEntrou = entrou.reduce((s, f) => s + f.valor, 0);
  const clientes = topClientes(estado, periodo, 5);
  const produtos = topProdutos(estado, periodo, 5);
  const semanaAtual = hoje.slice(0, 7) === mes.slice(0, 7) ? Math.min(3, Math.floor((Number(hoje.slice(8)) - 1) / 7)) : -1;
  const recebidoPct = r.vendas > 0 ? Math.min(1, r.recebido / r.vendas) : 0;
  const rotuloPeriodo = janela === "mes" ? mesAno(mes) : `${mesAno(periodo.de)} a ${mesAno(mes)}`;

  return (
    <div className="grade gap-y-6 pt-6 pb-12 md:pt-8">
      <motion.div {...entrada(0, reduzir)} className="tudo flex flex-col gap-4">
        <CabecalhoPagina
          titulo="O mês em gráficos"
          linha={rotuloPeriodo}
          voltar={{ href: "/fechamento", rotulo: "Voltar ao fechamento" }}
        />
        <FaixaRolavel>
          {(
            [
              ["mes", "Este mês"],
              ["6", "6 meses"],
              ["12", "1 ano"],
            ] as const
          ).map(([id, t]) => (
            <Chip key={id} ativo={janela === id} onClick={() => setJanela(id)}>
              {t}
            </Chip>
          ))}
        </FaixaRolavel>
      </motion.div>

      <motion.div {...entrada(1, reduzir)} className="col-span-4 lg:col-span-7">
        <Painel
          titulo={janela === "mes" ? "Vendido, recebido e em aberto" : "Vendido × recebido por mês"}
          detalhe={`${pct(recebidoPct)} já entrou`}
        >
          {janela === "mes" ? (
            <TresBarras vendido={r.vendas} recebido={r.recebido} aberto={r.ficouEmAberto} />
          ) : (
            <Colunas
              colunas={serie.map((s) => ({ rotulo: s.rotulo, valores: [s.vendido, s.recebido], destaque: s.mes === doMes.de }))}
              series={[
                { chave: "vendido", rotulo: "Vendido", cor: COR_VENDIDO },
                { chave: "recebido", rotulo: "Recebido", cor: COR_RECEBIDO },
              ]}
              formatar={moeda}
              formatarEixo={eixoReais}
            />
          )}
        </Painel>
      </motion.div>

      {janela === "mes" && (
        <motion.div {...entrada(2, reduzir)} className="col-span-4 lg:col-span-5">
          <Painel titulo="Vendas por semana" detalhe={semanaAtual >= 0 ? `${semanaAtual + 1}ª semana em andamento` : undefined}>
            <Colunas
              colunas={semanas.map((v, i) => ({
                rotulo: `${i + 1}ª sem`,
                valores: [semanasAntes[i], v],
                destaque: i === semanaAtual,
              }))}
              series={[
                { chave: "antes", rotulo: "Mês passado", cor: COR_ANTES },
                { chave: "agora", rotulo: "Este mês", cor: COR_VENDIDO },
              ]}
              formatar={moeda}
              formatarEixo={eixoReais}
              altura={144}
            />
          </Painel>
        </motion.div>
      )}

      <motion.div {...entrada(3, reduzir)} className="col-span-4 lg:col-span-5">
        <Painel titulo="Como o dinheiro entrou" detalhe={`${moeda(totalEntrou)} recebido`}>
          <Ranking
            linhas={entrou.map((f) => ({
              chave: f.forma,
              rotulo: NOME_FORMA[f.forma],
              sub: `${pct(totalEntrou ? f.valor / totalEntrou : 0)} · ${f.pedidos} ${f.pedidos === 1 ? "pagamento" : "pagamentos"}`,
              valor: f.valor,
              texto: moeda(f.valor),
              cor: COR_FORMA[f.forma],
            }))}
            vazio="Nada recebido"
          />
        </Painel>
      </motion.div>

      <motion.div {...entrada(4, reduzir)} className="col-span-4 lg:col-span-6">
        <Painel
          titulo="Quem mais comprou"
          acao={
            <Ir href={`/relatorios/ver?r=clientes&p=${periodo.de}_${periodo.ate}`} className="text-sm font-semibold text-naval">
              Ver todos
            </Ir>
          }
        >
          <Ranking
            linhas={clientes.map((c) => ({
              chave: c.cliente.id,
              rotulo: c.cliente.nome,
              sub: `${c.pedidos} ${c.pedidos === 1 ? "pedido" : "pedidos"}${c.cliente.cidade ? ` · ${c.cliente.cidade}` : ""}`,
              valor: c.valor,
              texto: moeda(c.valor),
            }))}
          />
        </Painel>
      </motion.div>

      <motion.div {...entrada(5, reduzir)} className="col-span-4 lg:col-span-6">
        <Painel
          titulo="Produtos mais vendidos"
          acao={
            <Ir href={`/relatorios/ver?r=produtos&p=${periodo.de}_${periodo.ate}`} className="text-sm font-semibold text-naval">
              Ver todos
            </Ir>
          }
        >
          <Ranking
            linhas={produtos.map((p) => ({
              chave: p.chave,
              rotulo: p.nome,
              sub: `${p.sku ? `${p.sku} · ` : ""}${moeda(p.valor)}`,
              valor: p.qtd,
              texto: `${p.qtd} un`,
            }))}
          />
        </Painel>
      </motion.div>
    </div>
  );
}

/** Este mês: três barras na mesma escala (o vendido é a régua). */
function TresBarras({ vendido, recebido, aberto }: { vendido: number; recebido: number; aberto: number }) {
  const reduzir = useReducedMotion();
  const base = Math.max(vendido, recebido, aberto, 1);
  const linhas = [
    { rotulo: "Vendido", valor: vendido, cor: COR_VENDIDO },
    { rotulo: "Recebido", valor: recebido, cor: COR_RECEBIDO },
    { rotulo: "Ficou em aberto", valor: aberto, cor: COR_ANTES },
  ];
  return (
    <ul className="flex flex-col gap-4">
      {linhas.map((l, i) => (
        <li key={l.rotulo} className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-4">
            <span className="flex items-center gap-2 text-sm text-tinta">
              <span aria-hidden className="size-2.5 rounded-full" style={{ backgroundColor: l.cor }} />
              {l.rotulo}
            </span>
            <NumeroVivo valor={l.valor} formatar={moeda} className="num text-base text-tinta" />
          </div>
          <div className="h-6 w-full rounded-[4px] bg-fundo">
            <motion.div
              className="h-full rounded-[4px]"
              style={{ backgroundColor: l.cor, transformOrigin: "left" }}
              initial={reduzir ? false : { scaleX: 0 }}
              animate={{ scaleX: l.valor / base }}
              transition={{ duration: 0.6, delay: reduzir ? 0 : i * 0.08, ease: [0.2, 0.8, 0.2, 1] }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
