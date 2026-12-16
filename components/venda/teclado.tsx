"use client";
// Teclado do caderno (R13): o Renato digita "6x57" e vê produto, preço e
// estoque antes de confirmar. Se faltar no carro, anota para a próxima (R16).
import { AnimatePresence, motion } from "motion/react";
import { Delete, Plus, Search } from "lucide-react";
import { useRef, useState } from "react";
import type { Produto } from "@/lib/dados/tipos";
import { lerEntradaRapida, statusEstoque } from "@/lib/domain/estoque";
import { precoSugerido } from "@/lib/domain/preco";
import { moeda } from "@/lib/formato";
import { cx } from "../ui";

export type Pedido = { produto: Produto; qtd: number; faltou: number };

export function TecladoCaderno({
  produtos,
  noCarrinho,
  aoAdicionar,
  aoBuscar,
}: {
  produtos: Produto[];
  /** Quantidade já lançada de cada produto (para não passar do estoque). */
  noCarrinho: Map<string, number>;
  aoAdicionar: (p: Pedido) => void;
  aoBuscar: () => void;
}) {
  const [texto, setTexto] = useState("");
  const campo = useRef<HTMLInputElement>(null);

  const lido = lerEntradaRapida(texto);
  const produto = lido
    ? produtos.find((p) => p.sku === lido.codigo)
    : undefined;
  const disponivel = produto
    ? produto.estoque - (noCarrinho.get(produto.id) ?? 0)
    : 0;
  const leva =
    lido && produto ? Math.min(lido.qtd, Math.max(0, disponivel)) : 0;
  const faltou = lido && produto ? lido.qtd - leva : 0;

  function tocar(t: string) {
    if (t === "apagar") setTexto((x) => x.slice(0, -1));
    else if (t === "x") setTexto((x) => (x && !/x/i.test(x) ? `${x}x` : x));
    else setTexto((x) => (x.length < 9 ? x + t : x));
  }

  function adicionar() {
    if (!lido || !produto) return;
    aoAdicionar({ produto, qtd: leva, faltou });
    setTexto("");
    campo.current?.focus({ preventScroll: true });
  }

  const teclas = ["1", "2", "3", "x", "4", "5", "6", "apagar", "7", "8", "9"];

  return (
    <div className="cartao p-4 lg:p-6">
      <div className="flex items-center gap-4 rounded-2xl bg-white ring-1 ring-linha ring-inset px-4 py-4">
        <input
          ref={campo}
          value={texto}
          onChange={(e) =>
            setTexto(e.target.value.replace(/[^0-9xX*×]/g, "").slice(0, 9))
          }
          onKeyDown={(e) => e.key === "Enter" && adicionar()}
          inputMode="none"
          placeholder="6x57"
          aria-label="Quantidade x código"
          className="num h-12 w-full bg-transparent text-4xl leading-12 text-naval caret-turquesa outline-none placeholder:text-linha"
        />
        <button
          type="button"
          onClick={aoBuscar}
          className="pressiona grid size-12 shrink-0 place-items-center rounded-full bg-white text-naval shadow-cartao"
          aria-label="Buscar produto por nome"
        >
          <Search size={24} />
        </button>
      </div>

      <div className="min-h-[72px] px-4 pt-4" aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          {lido && produto ? (
            <motion.div
              key={produto.id + lido.qtd}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
            >
              <p className="truncate font-medium text-tinta">{produto.nome}</p>
              <p className="flex flex-wrap items-center gap-x-4 text-sm text-suave">
                <span>
                  <span className="num text-tinta">{lido.qtd}</span> ×{" "}
                  {moeda(precoSugerido(produto.custo, produto.margem))}
                </span>
                <span
                  className={cx(
                    statusEstoque(disponivel, produto.minimo) === "repor" &&
                      "text-tinta",
                    disponivel <= 0 && "text-atrasado",
                  )}
                >
                  tem {Math.max(0, disponivel)} no carro
                </span>
              </p>
              {faltou > 0 && (
                <p className="mt-2 text-sm font-medium text-tinta">
                  Faltam {faltou}: anoto para a próxima visita
                </p>
              )}
            </motion.div>
          ) : lido ? (
            <motion.p
              key="nao"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-sm text-atrasado"
            >
              Código {lido.codigo} não existe
            </motion.p>
          ) : (
            <motion.p
              key="dica"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-sm text-suave"
            >
              Quantidade × código, como no caderno
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      <div className="mt-2 grid grid-cols-4 gap-2">
        {teclas.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => tocar(t)}
            aria-label={t === "apagar" ? "Apagar" : t === "x" ? "Vezes" : t}
            className={cx(
              "pressiona h-14 rounded-2xl text-2xl",
              t === "x"
                ? "num bg-turquesa-50 text-turquesa-700 ring-1 ring-turquesa/40 ring-inset"
                : t === "apagar"
                  ? "bg-white ring-1 ring-linha ring-inset text-suave"
                  : "num bg-white ring-1 ring-linha ring-inset text-naval hover:bg-linha",
            )}
          >
            {t === "apagar" ? (
              <Delete className="mx-auto" size={24} />
            ) : t === "x" ? (
              "×"
            ) : (
              t
            )}
          </button>
        ))}
        <button
          type="button"
          onClick={adicionar}
          disabled={!lido || !produto || (leva === 0 && faltou === 0)}
          className="pressiona row-span-2 flex flex-col items-center justify-center gap-2 rounded-2xl bg-naval text-sm font-semibold text-white disabled:bg-naval/25"
          aria-label="Adicionar item"
        >
          <Plus size={24} strokeWidth={2.5} />
          {leva === 0 && faltou > 0 ? "Anotar" : "Pôr"}
        </button>
        <button
          type="button"
          onClick={() => setTexto("")}
          className="pressiona h-14 rounded-2xl bg-white ring-1 ring-linha ring-inset text-sm font-semibold text-suave"
        >
          Limpar
        </button>
        <button
          type="button"
          onClick={() => tocar("0")}
          className="pressiona num col-span-2 h-14 rounded-2xl bg-white ring-1 ring-linha ring-inset text-2xl text-naval hover:bg-linha"
        >
          0
        </button>
      </div>
    </div>
  );
}
