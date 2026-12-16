"use client";
// D1 Estoque (R46): o que tem no carro, com Repor / No limite / OK.
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { useLoja } from "@/lib/dados/loja";
import { statusEstoque, type StatusEstoque } from "@/lib/domain/estoque";
import { precoSugerido } from "@/lib/domain/preco";
import { moeda } from "@/lib/formato";
import { Busca, CabecalhoPagina, Indicador, Linha, Painel, FaixaRolavel } from "../ds";
import { Chip, cx, entrada, saida, useCelular } from "../ui";

const COR: Record<StatusEstoque, string> = {
  repor: "text-atrasado",
  no_limite: "text-tinta",
  ok: "text-turquesa-700",
};

const NOME: Record<StatusEstoque, string> = {
  repor: "Repor",
  no_limite: "No limite",
  ok: "OK",
};

export function TelaEstoque() {
  const { estado } = useLoja();
  const [filtro, setFiltro] = useState<StatusEstoque | "todos">("todos");
  const [busca, setBusca] = useState("");
  const reduzir = useReducedMotion();
  const celular = useCelular();
  const linhas = estado.produtos.map((p) => ({
    p,
    st: statusEstoque(p.estoque, p.minimo),
  }));
  const conta = (s: StatusEstoque) => linhas.filter((l) => l.st === s).length;
  const lista = linhas
    .filter((l) => filtro === "todos" || l.st === filtro)
    .filter((l) =>
      `${l.p.sku} ${l.p.nome} ${l.p.categoria}`
        .toLowerCase()
        .includes(busca.toLowerCase()),
    )
    .sort((a, b) => a.p.estoque / a.p.minimo - b.p.estoque / b.p.minimo);


  return (
    <div className="grade gap-y-6 pt-6 md:pt-8">
      <motion.div {...entrada(0, reduzir)} className="tudo">
        <CabecalhoPagina
          titulo="Estoque do carro"
          linha={`${linhas.length} produtos · ${linhas.reduce((s, l) => s + l.p.estoque, 0)} unidades`}
          acoes={
            <Busca
              valor={busca}
              aoMudar={setBusca}
              rotulo="Buscar produto"
              dica="Código, nome ou categoria"
              className="w-full xl:w-80"
            />
          }
        />
      </motion.div>

      {celular ? (
        conta("repor") > 0 && (
          <motion.button
            {...entrada(1, reduzir)}
            type="button"
            onClick={() => setFiltro("repor")}
            className="tudo pressiona flex h-14 items-center justify-between gap-4 rounded-2xl bg-white px-4 text-left text-atrasado ring-1 ring-atrasado/40 ring-inset"
          >
            <span className="font-semibold">
              <span className="num">{conta("repor")}</span> {conta("repor") === 1 ? "produto" : "produtos"} para repor
            </span>
            <span className="text-sm">Ver</span>
          </motion.button>
        )
      ) : (
        <motion.div {...entrada(1, reduzir)} className="tudo grid grid-cols-2 gap-4 xl:grid-cols-4 lg:gap-6">
          <Indicador alerta={conta("repor") > 0} rotulo="Repor" valor={conta("repor")} linha="abaixo do mínimo" />
          <Indicador rotulo="No limite" valor={conta("no_limite")} linha="perto do mínimo" />
          <Indicador rotulo="OK" valor={conta("ok")} linha="com folga" />
          <Indicador rotulo="Produtos" valor={linhas.length} linha="no carro" />
        </motion.div>
      )}

      <motion.div {...entrada(2, reduzir)} className="tudo">
        <Painel
          soltoNoCelular
          titulo={filtro === "todos" ? "Todos os produtos" : NOME[filtro]}
          detalhe="Ordenado do mais perto do mínimo"
          acao={
            <FaixaRolavel>
              <Chip ativo={filtro === "todos"} onClick={() => setFiltro("todos")}>
                Todos <span className="opacity-60">{linhas.length}</span>
              </Chip>
              {(["repor", "no_limite", "ok"] as const).map((s) => (
                <Chip key={s} ativo={filtro === s} onClick={() => setFiltro(s)}>
                  {NOME[s]} <span className="opacity-60">{conta(s)}</span>
                </Chip>
              ))}
            </FaixaRolavel>
          }
        >
          <ul className="grid grid-cols-1 gap-2 xl:grid-cols-2">
            <AnimatePresence mode="popLayout">
              {lista.map(({ p, st }, i) => (
                <motion.li key={p.id} layout={!reduzir} {...entrada(i + 3, reduzir)} exit={reduzir ? undefined : saida}>
                  <Linha
                    className="h-full"
                    duasLinhas="celular"
                    titulo={`${p.sku} · ${p.nome}`}
                    meta={`${p.categoria} · mín. ${p.minimo} · ${moeda(precoSugerido(p.custo, p.margem))}`}
                    fim={
                      <div className="flex flex-col items-end">
                        <span className={cx("num text-2xl", st === "repor" ? "text-atrasado" : "text-naval")}>
                          {p.estoque}
                        </span>
                        <span className={cx("text-xs font-semibold", COR[st])}>{NOME[st]}</span>
                      </div>
                    }
                  />
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
          {lista.length === 0 && <p className="py-8 text-center text-suave">Nenhum produto.</p>}
        </Painel>
      </motion.div>
    </div>
  );
}
