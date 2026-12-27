"use client";
// D2 Dar entrada (R46, R47): o que está para repor já vem sugerido; cada
// produto mostra "tem X · fica Y", a quantidade e o custo desta compra.
import { useNaoSalvo } from "../sair";
import { Plus, Search, TriangleAlert, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { contem } from "@/lib/busca";
import { useLoja } from "@/lib/dados/loja";
import { lerEntradaRapida, statusEstoque } from "@/lib/domain/estoque";
import { lerValor, moeda, nomeComCodigo } from "@/lib/formato";
import { Botao, CheckDesenhado, Chip, ComDica, cx, entrada, Rotulo, saida } from "../ui";
import { Passo, textoValor } from "./comum";

type LinhaEntrada = { produtoId: string; qtd: number; custoTxt: string };

export function DarEntrada({ aoFechar }: { aoFechar: () => void }) {
  const { estado, agir, hoje } = useLoja();
  const reduzir = useReducedMotion();
  // R46: o que está abaixo do mínimo entra sugerido, até o dobro do mínimo
  const [linhas, setLinhas] = useState<LinhaEntrada[]>(() =>
    estado.produtos
      .filter((p) => !p.inativoEm && statusEstoque(p.estoque, p.minimo) === "repor")
      .map((p) => ({ produtoId: p.id, qtd: Math.max(1, p.minimo * 2 - p.estoque), custoTxt: textoValor(p.custo) })),
  );
  const [busca, setBusca] = useState("");
  const [fornecedorId, setFornecedorId] = useState<string | undefined>();
  const [feito, setFeito] = useState<{ produtos: number; unidades: number; total: number } | null>(null);
  const [inicial] = useState(linhas);
  // 3.2: mexeu na entrada (a sugestão de repor que já vem pronta não conta)
  useNaoSalvo(!feito && (linhas !== inicial || fornecedorId !== undefined));

  const produto = (id: string) => estado.produtos.find((p) => p.id === id);
  const naLista = new Set(linhas.map((l) => l.produtoId));

  const rapida = lerEntradaRapida(busca);
  const daRapida = rapida ? estado.produtos.find((p) => p.sku.toUpperCase() === rapida.codigo) : undefined;
  const q = busca.trim();
  const casam =
    q && !rapida
      ? estado.produtos
          .filter((p) => contem(`${p.sku} ${p.nome} ${p.descricao ?? ""}`, q))
      : [];
  // Quem já está na compra não aparece de novo
  const achados = casam.filter((p) => !naLista.has(p.id)).slice(0, 6);

  function adicionar(produtoId: string, qtd: number) {
    const p = produto(produtoId);
    if (!p) return;
    setLinhas((ls) =>
      ls.some((l) => l.produtoId === produtoId)
        ? ls.map((l) => (l.produtoId === produtoId ? { ...l, qtd: l.qtd + qtd } : l))
        : [{ produtoId, qtd, custoTxt: textoValor(p.custo) }, ...ls],
    );
    setBusca("");
  }

  const validas = linhas.filter((l) => l.qtd > 0 && lerValor(l.custoTxt) > 0);
  const total = validas.reduce((s, l) => s + l.qtd * lerValor(l.custoTxt), 0);

  function confirmar() {
    agir({
      tipo: "dar_entrada",
      data: hoje,
      fornecedorId,
      itens: validas.map((l) => ({ produtoId: l.produtoId, qtd: l.qtd, custo: lerValor(l.custoTxt) })),
    });
    setFeito({ produtos: validas.length, unidades: validas.reduce((s, l) => s + l.qtd, 0), total });
  }

  if (feito) {
    return (
      <div className="flex flex-col items-center gap-4 py-8 text-center">
        <CheckDesenhado />
        <div>
          <p className="font-titulo text-2xl font-bold text-naval">Entrada feita</p>
          <p className="text-sm text-suave">
            <span className="num">{feito.unidades}</span> unidades em <span className="num">{feito.produtos}</span>{" "}
            {feito.produtos === 1 ? "produto" : "produtos"} · {moeda(feito.total)}
          </p>
        </div>
        <Botao variante="contorno" className="w-full" onClick={aoFechar}>
          Voltar ao estoque
        </Botao>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (rapida && daRapida) adicionar(daRapida.id, rapida.qtd);
            else if (achados.length === 1) adicionar(achados[0].id, 1);
          }}
          className="flex h-12 items-center gap-2 rounded-2xl bg-white px-4 ring-1 ring-linha ring-inset focus-within:ring-2 focus-within:ring-turquesa"
        >
          <Search size={16} className="shrink-0 text-suave" />
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar produto ou “24x6”"
            aria-label="Buscar produto para dar entrada"
            className="w-full min-w-0 bg-transparent outline-none"
          />
          {q && (
            <button
              type="button"
              aria-label="Limpar a busca"
              onClick={() => setBusca("")}
              className="pressiona -mr-2 grid size-8 shrink-0 place-items-center rounded-full text-suave hover:bg-fundo"
            >
              <X size={16} />
            </button>
          )}
        </form>
        {rapida && (
          <button
            type="button"
            disabled={!daRapida}
            onClick={() => daRapida && adicionar(daRapida.id, rapida.qtd)}
            className="pressiona flex min-h-12 items-center gap-4 rounded-2xl bg-turquesa-50 px-4 py-2 text-left disabled:bg-atrasado-50"
          >
            {daRapida ? (
              <>
                <Plus size={16} className="shrink-0 text-turquesa-700" />
                <span className="min-w-0 flex-1 truncate text-sm font-semibold text-tinta">
                  <span className="num">{rapida.qtd}</span> × {daRapida.nome}
                </span>
              </>
            ) : (
              <span className="text-sm text-atrasado">Código {rapida.codigo} não existe</span>
            )}
          </button>
        )}
        {achados.length > 0 && (
          <ul className="flex flex-col gap-1">
            {achados.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => adicionar(p.id, 1)}
                  className="pressiona flex w-full items-center gap-4 rounded-2xl px-2 py-2 text-left hover:bg-fundo"
                >
                  <span className="num grid size-10 shrink-0 place-items-center rounded-2xl bg-white text-naval ring-1 ring-linha ring-inset">
                    {p.sku}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{nomeComCodigo(p)}</span>
                    <span className="block text-xs text-suave">tem {p.estoque} · mín. {p.minimo}</span>
                  </span>
                  <Plus size={16} className="shrink-0 text-naval" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {q && !rapida && achados.length === 0 && (
          <p className="px-2 text-sm text-suave">{casam.length > 0 ? "Já está nesta compra" : `Nada com “${q}”`}</p>
        )}
      </div>

      {/* Enquanto procura, só o resultado: a lista da compra volta ao escolher */}
      {!q && estado.fornecedores.length > 0 && (
        <section className="flex flex-col gap-2">
          <Rotulo>Comprou de</Rotulo>
          <div className="flex flex-wrap gap-2">
            {estado.fornecedores.map((f) => (
              <Chip
                key={f.id}
                ativo={fornecedorId === f.id}
                onClick={() => setFornecedorId((x) => (x === f.id ? undefined : f.id))}
              >
                <span className="max-w-48 truncate">{f.nome}</span>
              </Chip>
            ))}
          </div>
        </section>
      )}

      <section className={cx("flex flex-col gap-2", q && "hidden")}>
        <ComDica
          rotulo="Sobre a lista da compra"
          dica={
            <>
              Quem está para repor já vem na lista, completando até o dobro do mínimo. Na busca, “24x6” põe 24
              unidades do código 6.
            </>
          }
        >
          {(botao) => (
            <div className="flex items-center gap-1">
              <Rotulo>Nesta compra</Rotulo>
              {botao}
            </div>
          )}
        </ComDica>
        {linhas.length === 0 && (
          <p className="rounded-2xl bg-fundo px-4 py-6 text-center text-sm text-suave">Nenhum produto</p>
        )}
        <ul className="flex flex-col gap-2">
          <AnimatePresence mode="popLayout" initial={false}>
            {linhas.map((l, i) => {
              const p = produto(l.produtoId);
              if (!p) return null;
              const custo = lerValor(l.custoTxt);
              const mudou = custo > 0 && Math.abs(custo - p.custo) >= 0.005;
              const st = statusEstoque(p.estoque, p.minimo);
              return (
                <motion.li
                  key={l.produtoId}
                  layout={!reduzir}
                  {...entrada(i, reduzir)}
                  exit={reduzir ? undefined : saida}
                  className="flex flex-col gap-4 rounded-2xl bg-white p-4 ring-1 ring-linha ring-inset"
                >
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-sm font-semibold text-tinta">
                        <span className="num text-suave">{p.sku}</span> · {p.nome}
                      </p>
                      <p className="text-sm text-suave">
                        tem <span className={cx("num", st === "repor" && "text-atrasado")}>{p.estoque}</span> · fica{" "}
                        <span className="num font-semibold text-turquesa-700">{p.estoque + l.qtd}</span> · mín. {p.minimo}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label={`Tirar ${p.nome} da entrada`}
                      onClick={() => setLinhas((ls) => ls.filter((x) => x.produtoId !== l.produtoId))}
                      className="pressiona -mt-2 -mr-2 grid size-10 shrink-0 place-items-center rounded-full text-suave hover:bg-fundo"
                    >
                      <X size={16} />
                    </button>
                  </div>
                  <div className="flex flex-wrap items-end gap-2">
                    <Passo
                      valor={l.qtd}
                      rotulo={p.nome}
                      aoMudar={(qtd) => setLinhas((ls) => ls.map((x) => (x.produtoId === l.produtoId ? { ...x, qtd } : x)))}
                    />
                    <label className="min-w-32 flex-1">
                      <span className="mb-1 block truncate text-xs text-suave">Custo · era {moeda(p.custo)}</span>
                      <span className="flex h-12 items-center gap-2 rounded-2xl bg-white px-4 ring-1 ring-linha ring-inset focus-within:ring-2 focus-within:ring-turquesa">
                        <span className="text-sm text-suave">R$</span>
                        <input
                          value={l.custoTxt}
                          inputMode="decimal"
                          aria-label={`Custo unitário de ${p.nome}`}
                          onChange={(e) =>
                            setLinhas((ls) =>
                              ls.map((x) => (x.produtoId === l.produtoId ? { ...x, custoTxt: e.target.value } : x)),
                            )
                          }
                          className="num w-full min-w-0 bg-transparent text-base text-tinta outline-none"
                        />
                      </span>
                    </label>
                  </div>
                  {mudou && (
                    <p className="flex items-start gap-2 rounded-2xl bg-atrasado-50 px-4 py-2 text-sm text-tinta">
                      <TriangleAlert size={16} className="mt-0.5 shrink-0 text-atrasado" />
                      <span>
                        Novo custo vale para todas as <span className="num">{p.estoque + l.qtd}</span> unidades
                      </span>
                    </p>
                  )}
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      </section>

      <div
        className={cx(
          "sticky -bottom-6 -mx-6 -mb-6 flex-col gap-2 bg-white px-6 pt-4 pb-6 shadow-[inset_0_1px_0_#E5E8EC]",
          q ? "hidden" : "flex",
        )}
      >
        <div className="flex items-center justify-between text-sm">
          <span className="text-suave">Total da compra</span>
          <span className="num text-lg text-naval">{moeda(total)}</span>
        </div>
        <Botao tamanho="g" className="w-full" disabled={validas.length === 0} onClick={confirmar}>
          {validas.length === 0
            ? "Dar entrada"
            : `Dar entrada em ${validas.length} ${validas.length === 1 ? "produto" : "produtos"}`}
        </Botao>
      </div>
    </div>
  );
}
