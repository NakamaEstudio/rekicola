"use client";
// B1 Fiado e cobrança (R32, R33, R34). Celular segue o wireframe B1;
// a partir de 768 px, indicadores e lista em painel.
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { resumoFiado } from "@/lib/dados/consultas";
import { useLoja } from "@/lib/dados/loja";
import { diaMes } from "@/lib/domain/datas";
import { moeda, moedaCurta } from "@/lib/formato";
import { AnelFiado } from "../fiado/anel";
import { BotaoCobrar, FolhaReceber, TextoDiasSemZerar } from "../fiado/receber";
import { CabecalhoPagina, Indicador, Linha, PainelLista, FaixaRolavel } from "../ds";
import { Botao, Chip, ComDica, cx, entrada, NumeroVivo, saida, Selo, useCelular } from "../ui";

const DICA_FIADO = "Cada compra vence dia 5 do mês seguinte. Zerar é deixar o saldo em R$ 0,00.";

type Filtro = "todos" | "atrasado" | "em_aberto";
type Ordem = "vencimento" | "sem_zerar";

export function TelaFiado() {
  const { estado, hoje } = useLoja();
  const r = resumoFiado(estado, hoje);
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [ordem, setOrdem] = useState<Ordem>("vencimento");
  const [receber, setReceber] = useState<string | null>(null);
  const reduzir = useReducedMotion();
  const celular = useCelular();

  const linhas = r.linhas
    .filter((l) => filtro === "todos" || l.fiado.status === filtro)
    .sort((a, b) =>
      ordem === "vencimento"
        ? (a.fiado.vence ?? "").localeCompare(b.fiado.vence ?? "")
        : (b.fiado.diasSemZerar ?? 0) - (a.fiado.diasSemZerar ?? 0),
    );
  const fracAtrasado = r.total > 0 ? r.atrasado / r.total : 0;
  const nAtrasados = r.linhas.filter((l) => l.fiado.status === "atrasado").length;
  // Só o primeiro da lista ganha o botão cheio (um destaque por tela)
  const primeiro = linhas[0]?.cliente.id;

  const chips = (
    <FaixaRolavel>
      {(
        [
          ["todos", "Todos"],
          ["atrasado", "Atrasados"],
          ["em_aberto", "No prazo"],
        ] as const
      ).map(([v, t]) => (
        <Chip key={v} ativo={filtro === v} onClick={() => setFiltro(v)}>
          {t}
        </Chip>
      ))}
      <span className="mx-2 w-px shrink-0 bg-linha" />
      <Chip ativo={ordem === "vencimento"} onClick={() => setOrdem("vencimento")}>
        Vencimento
      </Chip>
      <Chip ativo={ordem === "sem_zerar"} onClick={() => setOrdem("sem_zerar")}>
        Sem zerar
      </Chip>
    </FaixaRolavel>
  );
  const nNoPrazo = r.linhas.length - nAtrasados;

  // Celular: wireframe B1, um resumo e os cartões com Cobrar e Receber.
  if (celular) {
    return (
      <div className="grade gap-y-6 pt-6">
        <ComDica rotulo="Quando vence" dica={DICA_FIADO} className="tudo">
          {(botao) => (
            <motion.h1
              {...entrada(0, reduzir)}
              className="flex items-center gap-1 font-titulo text-3xl font-bold text-naval"
            >
              Fiado {botao}
            </motion.h1>
          )}
        </ComDica>
        <motion.section {...entrada(1, reduzir)} className="tudo cartao flex flex-col gap-4 p-4">
          <div>
            <p className="text-sm text-suave">
              Na rua · <span className="num">{r.linhas.length}</span> {r.linhas.length === 1 ? "cliente" : "clientes"}
            </p>
            <p className="num text-4xl text-naval">
              <NumeroVivo valor={r.total} formatar={moeda} />
            </p>
          </div>
          <div className="grid grid-cols-2 gap-4 pt-4 shadow-[inset_0_1px_0_var(--color-linha)]">
            <div className="min-w-0">
              <p className="truncate text-sm text-suave">Atrasado · {nAtrasados}</p>
              <p className="num truncate text-xl text-atrasado">{moeda(r.atrasado)}</p>
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm text-suave">No prazo · {nNoPrazo}</p>
              <p className="num truncate text-xl text-naval">{moeda(r.noPrazo)}</p>
            </div>
          </div>
          {/* 2.5: fora do fiado na rua */}
          {r.credito > 0 && (
            <div className="flex items-baseline justify-between gap-4 pt-4 shadow-[inset_0_1px_0_var(--color-linha)]">
              <p className="min-w-0 truncate text-sm text-suave">
                Crédito dos clientes · <span className="num">{r.comCredito.length}</span>
              </p>
              <p className="num shrink-0 text-xl text-turquesa-700">{moeda(r.credito)}</p>
            </div>
          )}
        </motion.section>
        <motion.div {...entrada(2, reduzir)} className="tudo">
          {chips}
        </motion.div>
        <ul className="tudo flex flex-col gap-2">
          <AnimatePresence mode="popLayout">
            {linhas.map(({ cliente: c, fiado: f }, i) => {
              const atrasado = f.status === "atrasado";
              return (
                <motion.li
                  key={c.id}
                  layout={!reduzir}
                  {...entrada(i + 3, reduzir)}
                  exit={reduzir ? undefined : saida}
                  className={cx(
                    "flex flex-col gap-4 rounded-2xl bg-white p-4 ring-inset",
                    c.id === primeiro ? "brilho" : "ring-1 ring-linha",
                  )}
                >
                  <div className="flex items-start gap-4">
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 font-semibold text-pretty text-tinta">
                        {c.nome}
                        {c.cidade && <span className="font-normal whitespace-nowrap text-suave"> · {c.cidade}</span>}
                      </p>
                      {f.vence && (
                        <p className="truncate text-sm text-suave">
                          {atrasado ? "Venceu" : "Vence"} {diaMes(f.vence)}
                        </p>
                      )}
                      <p className="truncate text-sm">
                        <TextoDiasSemZerar fiado={f} />
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end">
                      <span className={cx("num text-xl", atrasado ? "text-atrasado" : "text-naval")}>{moeda(f.saldo)}</span>
                      <span className={cx("text-xs font-semibold", atrasado ? "text-atrasado" : "text-suave")}>
                        {atrasado ? "Atrasado" : "No prazo"}
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <BotaoCobrar clienteId={c.id} />
                    <Botao variante={c.id === primeiro ? "principal" : "contorno"} onClick={() => setReceber(c.id)}>
                      Receber
                    </Botao>
                  </div>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
        {linhas.length === 0 && <p className="tudo py-8 text-center text-suave">Ninguém nesta lista</p>}
        <FolhaReceber clienteId={receber} aoFechar={() => setReceber(null)} />
      </div>
    );
  }

  return (
    <div className="grade gap-y-6 pt-8">
      <motion.div {...entrada(0, reduzir)} className="tudo">
        <ComDica rotulo="Quando vence" dica={DICA_FIADO}>
          {(botao) => (
            <CabecalhoPagina
              titulo={
                <span className="inline-flex items-center gap-1">
                  Fiado {botao}
                </span>
              }
            />
          )}
        </ComDica>
      </motion.div>

      <motion.div {...entrada(1, reduzir)} className="tudo grid grid-cols-2 gap-4 xl:grid-cols-4 lg:gap-6">
        <Indicador
          rotulo="Fiado na rua"
          valor={<NumeroVivo valor={r.total} formatar={moedaCurta} />}
          linha={`${Math.round(fracAtrasado * 100)}% já venceu`}
        />
        <Indicador
          alerta
          rotulo="Atrasado"
          valor={<NumeroVivo valor={r.atrasado} formatar={moedaCurta} />}
          linha={`${nAtrasados} ${nAtrasados === 1 ? "cliente" : "clientes"}`}
        />
        <Indicador
          rotulo="No prazo"
          valor={<NumeroVivo valor={r.noPrazo} formatar={moedaCurta} />}
          linha={`${nNoPrazo} ${nNoPrazo === 1 ? "cliente" : "clientes"}`}
        />
        <Indicador
          rotulo="Clientes devendo"
          valor={<NumeroVivo valor={r.linhas.length} formatar={(v) => String(Math.round(v))} />}
        />
        {/* 2.5: o que os clientes pagaram a mais fica separado do fiado na rua */}
        {r.credito > 0 && (
          <Indicador
            rotulo="Crédito dos clientes"
            valor={<span className="text-turquesa-700"><NumeroVivo valor={r.credito} formatar={moedaCurta} /></span>}
            linha={`${r.comCredito.length} ${r.comCredito.length === 1 ? "cliente" : "clientes"} · abate na próxima compra`}
          />
        )}
      </motion.div>

      <motion.div {...entrada(2, reduzir)} className="tudo">
        <PainelLista titulo="Quem deve" filtros={chips}>
          <ul className="flex flex-col gap-2">
            <AnimatePresence mode="popLayout">
              {linhas.map(({ cliente: c, fiado: f }, i) => (
                <motion.li
                  key={c.id}
                  layout={!reduzir}
                  {...entrada(i + 3, reduzir)}
                  exit={reduzir ? undefined : saida}
                >
                  <Linha
                    acoesAoLado
                    duasLinhas="celular"
                    destaque={c.id === primeiro}
                    inicio={<AnelFiado fiado={f} hoje={hoje} tamanho={48} espessura={6} />}
                    titulo={
                      <>
                        {c.nome}
                        {c.cidade && <span className="font-normal whitespace-nowrap text-suave"> · {c.cidade}</span>}
                      </>
                    }
                    meta={<TextoDiasSemZerar fiado={f} />}
                    fim={
                      <div className="flex flex-col items-end xl:flex-row xl:items-center xl:gap-4">
                        {f.vence && (
                          <span className="hidden sm:flex">
                            <Selo tom={f.status === "atrasado" ? "atrasado" : "aberto"}>
                              {f.status === "atrasado" ? `${f.diasAtraso} dias atrasado` : `vence ${diaMes(f.vence)}`}
                            </Selo>
                          </span>
                        )}
                        <span
                          className={cx(
                            "num text-lg xl:w-32 xl:text-right",
                            f.status === "atrasado" ? "text-atrasado" : "text-tinta",
                          )}
                        >
                          {moeda(f.saldo)}
                        </span>
                      </div>
                    }
                    acoes={
                      <div className="grid w-full grid-cols-2 gap-2 xl:flex xl:w-auto">
                        <BotaoCobrar clienteId={c.id} pequeno className="xl:h-12" />
                        <Botao
                          tamanho="p"
                          className="xl:h-12"
                          variante={c.id === primeiro ? "principal" : "contorno"}
                          onClick={() => setReceber(c.id)}
                        >
                          Receber
                        </Botao>
                      </div>
                    }
                  />
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
          {linhas.length === 0 && <p className="py-8 text-center text-suave">Ninguém nesta lista</p>}
        </PainelLista>
      </motion.div>
      <FolhaReceber clienteId={receber} aoFechar={() => setReceber(null)} />
    </div>
  );
}
