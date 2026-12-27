"use client";
// B2 (R35): "Quais produtos entram nesta NF?". Os pedidos fiado em aberto
// do cliente, do mais antigo para o mais novo, com os itens que ainda não
// foram para nenhuma NF. Já vem marcado o que cabe no valor pago; o
// Renato ajusta. Os marcados vão para a contadora (G2) com qtd e valor.
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { numeroPedido, type PedidoParaNF } from "@/lib/dados/fiscal";
import type { ItemNF } from "@/lib/dados/tipos";
import { diaMes } from "@/lib/domain/datas";
import { arredondar } from "@/lib/domain/preco";
import { moeda } from "@/lib/formato";
import { ComDica, cx } from "../ui";

export const chaveItem = (i: ItemNF) => `${i.vendaId}:${i.indice}`;

export function CaixaItensNF({
  pedidos,
  marcados,
  aoMudar,
  valorPago,
}: {
  pedidos: PedidoParaNF[];
  marcados: Set<string>;
  aoMudar: (m: Set<string>) => void;
  valorPago: number;
}) {
  const reduzir = useReducedMotion();
  // O pedido mais antigo começa aberto; os outros, fechados.
  const [abertos, setAbertos] = useState<Set<string>>(
    () => new Set(pedidos.slice(0, 1).map((p) => p.venda.id)),
  );

  const todos = pedidos.flatMap((p) => p.itens);
  const escolhidos = todos.filter((i) => marcados.has(chaveItem(i)));
  const totalNF = arredondar(escolhidos.reduce((s, i) => s + i.valor, 0));
  const diferenca = arredondar(totalNF - valorPago);

  function trocar(chaves: string[], marcar: boolean) {
    const m = new Set(marcados);
    for (const c of chaves) {
      if (marcar) m.add(c);
      else m.delete(c);
    }
    aoMudar(m);
  }

  if (todos.length === 0) {
    return (
      <ComDica
        rotulo="Por que sem produtos"
        dica="Os produtos dos pedidos em aberto já entraram em outras notas."
        className="rounded-2xl bg-fundo p-4"
      >
        {(botao) => <p className="flex items-center gap-1 text-sm text-suave">NF vai só com o valor {botao}</p>}
      </ComDica>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="overflow-hidden rounded-2xl bg-white ring-1 ring-linha ring-inset">
        <ComDica
          rotulo="Como funciona"
          dica="Os marcados vão para a contadora com quantidade e valor, igual ao pedido. Os desmarcados podem entrar na NF de outro pagamento."
          className="px-4 pt-4 pb-2"
        >
          {(botao) => (
            <p className="flex items-center gap-1 text-sm font-semibold text-tinta">Quais produtos entram nesta NF? {botao}</p>
          )}
        </ComDica>
        <ul className="divide-y divide-linha">
          {pedidos
            .filter((p) => p.itens.length > 0)
            .map((p) => {
              const chaves = p.itens.map(chaveItem);
              const n = chaves.filter((c) => marcados.has(c)).length;
              const estado = n === 0 ? "nenhum" : n === chaves.length ? "todos" : "alguns";
              const aberto = abertos.has(p.venda.id);
              return (
                <li key={p.venda.id}>
                  <div className="flex items-center gap-2 px-2">
                    <Marcador
                      estado={estado}
                      rotulo={`Marcar todos do pedido ${numeroPedido(p.venda.id)}`}
                      aoTocar={() => trocar(chaves, estado !== "todos")}
                    />
                    <button
                      type="button"
                      aria-expanded={aberto}
                      onClick={() =>
                        setAbertos((a) => {
                          const b = new Set(a);
                          if (b.has(p.venda.id)) b.delete(p.venda.id);
                          else b.add(p.venda.id);
                          return b;
                        })
                      }
                      className="flex min-h-16 min-w-0 flex-1 items-center gap-2 py-2 pr-2 text-left"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-tinta">
                          Pedido {numeroPedido(p.venda.id)} · {diaMes(p.venda.data)}
                        </span>
                        <span className="block truncate text-xs text-suave">
                          {/* 2.3: quanto do pedido ainda falta pagar, na frente */}
                          <span className="font-semibold text-tinta">
                            Falta <span className="num">{moeda(p.aberto)}</span> de{" "}
                            <span className="num">{moeda(p.venda.total)}</span>
                          </span>{" "}
                          · <span className="num">{p.itens.length}</span>{" "}
                          {p.itens.length === 1 ? "produto" : "produtos"}
                          {n > 0 && (
                            <>
                              {" "}· <span className="font-semibold text-turquesa-700">{n} {n === 1 ? "marcado" : "marcados"}</span>
                            </>
                          )}
                        </span>
                      </span>
                      <ChevronDown
                        size={16}
                        className={cx("shrink-0 text-suave transition-transform duration-200", aberto && "rotate-180")}
                      />
                    </button>
                  </div>
                  <AnimatePresence initial={false}>
                    {aberto && (
                      <motion.ul
                        initial={reduzir ? false : { height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={reduzir ? undefined : { height: 0, opacity: 0 }}
                        transition={{ duration: 0.24, ease: [0.2, 0.8, 0.2, 1] }}
                        className="overflow-hidden bg-fundo/60"
                      >
                        {p.itens.map((i) => {
                          const c = chaveItem(i);
                          const ok = marcados.has(c);
                          return (
                            <li key={c}>
                              <label className="flex min-h-12 cursor-pointer items-center gap-2 px-2 py-1 pl-6">
                                <Marcador
                                  estado={ok ? "todos" : "nenhum"}
                                  rotulo={i.nome}
                                  aoTocar={() => trocar([c], !ok)}
                                />
                                <span className={cx("min-w-0 flex-1 truncate text-sm", ok ? "text-tinta" : "text-suave")}>
                                  <span className="num">{i.qtd}</span> × {i.sku ? `${i.sku} · ` : ""}
                                  {i.nome}
                                </span>
                                <span className={cx("num shrink-0 pr-2 text-sm", ok ? "text-tinta" : "text-suave")}>
                                  {moeda(i.valor)}
                                </span>
                              </label>
                            </li>
                          );
                        })}
                      </motion.ul>
                    )}
                  </AnimatePresence>
                </li>
              );
            })}
        </ul>
        <div className="flex items-center justify-between gap-4 bg-naval-50 px-4 py-4">
          <span className="min-w-0 text-sm text-naval">
            Total da NF
            <span className="block text-xs text-suave">
              <span className="num">{escolhidos.length}</span> {escolhidos.length === 1 ? "marcado" : "marcados"}
            </span>
          </span>
          <motion.span
            key={totalNF}
            initial={reduzir ? false : { scale: 1.08 }}
            animate={{ scale: 1 }}
            className="num shrink-0 text-xl text-naval"
          >
            {moeda(totalNF)}
          </motion.span>
        </div>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {valorPago > 0 && escolhidos.length > 0 && (
          <motion.p
            key={diferenca === 0 ? "bate" : diferenca > 0 ? "acima" : "abaixo"}
            initial={reduzir ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className={cx(
              "rounded-2xl px-4 py-2 text-sm",
              diferenca === 0 ? "bg-turquesa-50 text-turquesa-700" : "bg-fundo text-tinta",
            )}
          >
            {diferenca === 0
              ? "Bate com o valor pago"
              : `${moeda(Math.abs(diferenca))} ${diferenca > 0 ? "acima" : "abaixo"} do valor pago`}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Caixa de marcar com o check desenhado (e o traço do "alguns"). */
export function Marcador({
  estado,
  rotulo,
  aoTocar,
}: {
  estado: "todos" | "alguns" | "nenhum";
  rotulo: string;
  aoTocar: () => void;
}) {
  const reduzir = useReducedMotion();
  const cheio = estado !== "nenhum";
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={estado === "alguns" ? "mixed" : estado === "todos"}
      aria-label={rotulo}
      onClick={(e) => {
        e.preventDefault();
        aoTocar();
      }}
      className="pressiona grid size-10 shrink-0 place-items-center"
    >
      <motion.span
        animate={{
          backgroundColor: cheio ? "#00BCAA" : "#FFFFFF",
          boxShadow: cheio ? "inset 0 0 0 2px #00BCAA" : "inset 0 0 0 2px #C9CFD7",
        }}
        transition={{ duration: reduzir ? 0 : 0.16 }}
        className="grid size-6 place-items-center rounded-md"
      >
        <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
          {estado === "alguns" ? (
            <motion.path d="M6 12 H18" stroke="white" strokeWidth={3} strokeLinecap="round" />
          ) : (
            <motion.path
              d="M5 12.5 L10 17 L19 7"
              fill="none"
              stroke="white"
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={false}
              animate={{ pathLength: estado === "todos" ? 1 : 0 }}
              transition={{ duration: reduzir ? 0 : 0.2 }}
            />
          )}
        </svg>
      </motion.span>
    </button>
  );
}
