"use client";
// D1 Estoque (R46): o que tem no estoque, com Repor / No limite / OK.
// Daqui saem D2 Dar entrada, D3 Novo produto e a ficha do produto (D4).
import { PackagePlus, Plus } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useLoja } from "@/lib/dados/loja";
import { contem } from "@/lib/busca";
import { statusEstoque, type StatusEstoque } from "@/lib/domain/estoque";
import { precoSugerido } from "@/lib/domain/preco";
import { diaMes } from "@/lib/domain/datas";
import { moeda, nomeComCodigo } from "@/lib/formato";
import { FotoProduto } from "../imagens";
import { Busca, CabecalhoPagina, Indicador, Linha, PainelLista, FaixaRolavel } from "../ds";
import { DarEntrada } from "../estoque/dar-entrada";
import { FichaProduto } from "../estoque/ficha-produto";
import { FormProduto } from "../estoque/novo-produto";
import { Botao, Chip, cx, entrada, Folha, saida, Selo, useCelular } from "../ui";

type Aberta =
  | { tipo: "entrada" }
  | { tipo: "novo"; nome?: string }
  | { tipo: "editar"; id: string }
  | { tipo: "produto"; id: string }
  | null;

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
  const params = useSearchParams();
  const router = useRouter();
  // O Radar abre aqui com ?novo=<o que o cliente pediu> (D3 já preenchido)
  // ?novo=1 abre o cadastro vazio; ?entrada=1 abre o Dar entrada (Painel do mês)
  const bruto = params.get("novo");
  const pedido = bruto === "1" ? "" : bruto;
  const entradaDireta = params.get("entrada") === "1";
  const [aberta, setAbertaBruto] = useState<Aberta>(() =>
    pedido !== null ? { tipo: "novo", nome: pedido } : entradaDireta ? { tipo: "entrada" } : null,
  );
  // Guarda o último conteúdo de cada folha para ele não sumir na animação de saída
  const [form, setForm] = useState<{ id?: string; nome?: string }>(() => ({ nome: pedido ?? undefined }));
  const [fichaId, setFichaId] = useState<string | null>(null);
  const setAberta = (a: Aberta) => {
    if (a?.tipo === "novo") setForm({ nome: a.nome });
    if (a?.tipo === "editar") setForm({ id: a.id });
    if (a?.tipo === "produto") setFichaId(a.id);
    setAbertaBruto(a);
  };
  const [filtro, setFiltro] = useState<StatusEstoque | "todos">("todos");
  // Inativo fica fora da lista até pedirem para ver
  const [situacao, setSituacao] = useState<"ativos" | "inativos" | "todos">("ativos");
  const [busca, setBusca] = useState("");
  const reduzir = useReducedMotion();
  const celular = useCelular();
  const fechar = () => {
    setAberta(null);
    if (pedido !== null || entradaDireta) router.replace("/estoque");
  };
  const fornecedor = (id?: string) => estado.fornecedores.find((f) => f.id === id)?.nome;
  const todas = estado.produtos.map((p) => ({
    p,
    st: statusEstoque(p.estoque, p.minimo),
  }));
  // Os números do topo e os avisos de repor contam só os ativos
  const linhas = todas.filter((l) => !l.p.inativoEm);
  const inativos = todas.length - linhas.length;
  const conta = (s: StatusEstoque) => linhas.filter((l) => l.st === s).length;
  const lista = (situacao === "ativos" ? linhas : situacao === "inativos" ? todas.filter((l) => l.p.inativoEm) : todas)
    .filter((l) => filtro === "todos" || l.st === filtro)
    .filter((l) =>
      contem(`${l.p.sku} ${l.p.nome} ${l.p.descricao ?? ""} ${l.p.categoria} ${fornecedor(l.p.fornecedorId) ?? ""}`, busca),
    )
    .sort((a, b) => a.p.estoque / Math.max(1, a.p.minimo) - b.p.estoque / Math.max(1, b.p.minimo));

  return (
    <div className="grade gap-y-6 pt-6 md:pt-8">
      <motion.div {...entrada(0, reduzir)} className="tudo">
        <CabecalhoPagina
          titulo="Estoque"
          linha={`${linhas.length} produtos · ${linhas.reduce((s, l) => s + l.p.estoque, 0)} unidades`}
          acoes={
            <>
              <Busca
                valor={busca}
                aoMudar={setBusca}
                rotulo="Buscar produto"
                dica="Código, nome, fornecedor"
                className="w-full xl:w-72"
              />
              <div className="grid w-full grid-cols-2 gap-2 xl:flex xl:w-auto">
                <Botao variante="contorno" className="whitespace-nowrap px-3" onClick={() => setAberta({ tipo: "novo" })}>
                  <Plus size={16} /> Novo produto
                </Botao>
                <Botao className="whitespace-nowrap px-3" onClick={() => setAberta({ tipo: "entrada" })}>
                  <PackagePlus size={16} /> Dar entrada
                </Botao>
              </div>
            </>
          }
        />
      </motion.div>

      {celular ? (
        conta("repor") > 0 && (
          <motion.button
            {...entrada(1, reduzir)}
            type="button"
            onClick={() => setAberta({ tipo: "entrada" })}
            className="tudo pressiona flex h-14 items-center justify-between gap-4 rounded-2xl bg-white px-4 text-left text-atrasado ring-1 ring-atrasado/40 ring-inset"
          >
            <span className="font-semibold">
              <span className="num">{conta("repor")}</span> {conta("repor") === 1 ? "produto" : "produtos"} para repor
            </span>
            <span className="text-sm">Repor agora</span>
          </motion.button>
        )
      ) : (
        <motion.div {...entrada(1, reduzir)} className="tudo grid grid-cols-2 gap-4 xl:grid-cols-4 lg:gap-6">
          <Indicador alerta={conta("repor") > 0} rotulo="Repor" valor={conta("repor")} linha="abaixo do mínimo" />
          <Indicador rotulo="No limite" valor={conta("no_limite")} linha="perto do mínimo" />
          <Indicador rotulo="OK" valor={conta("ok")} />
          <Indicador rotulo="Produtos" valor={linhas.length} />
        </motion.div>
      )}

      <motion.div {...entrada(2, reduzir)} className="tudo">
        <PainelLista
          titulo={filtro === "todos" ? "Produtos" : NOME[filtro]}
          filtros={
            <FaixaRolavel>
              <Chip ativo={filtro === "todos"} onClick={() => setFiltro("todos")}>
                Todos <span className="opacity-60">{linhas.length}</span>
              </Chip>
              {(["repor", "no_limite", "ok"] as const).map((s) => (
                <Chip key={s} ativo={filtro === s} onClick={() => setFiltro(s)}>
                  {NOME[s]} <span className="opacity-60">{conta(s)}</span>
                </Chip>
              ))}
              <span aria-hidden className="mx-1 h-6 w-px shrink-0 self-center bg-linha" />
              <Chip ativo={situacao === "ativos"} onClick={() => setSituacao("ativos")}>
                Ativos
              </Chip>
              <Chip ativo={situacao === "inativos"} onClick={() => setSituacao("inativos")}>
                Inativos <span className="opacity-60">{inativos}</span>
              </Chip>
              <Chip ativo={situacao === "todos"} onClick={() => setSituacao("todos")}>
                Ativos e inativos
              </Chip>
            </FaixaRolavel>
          }
        >
          <ul className="grid grid-cols-1 gap-2 xl:grid-cols-2">
            <AnimatePresence mode="popLayout">
              {lista.map(({ p, st }, i) => (
                <motion.li key={p.id} layout={!reduzir} {...entrada(i + 3, reduzir)} exit={reduzir ? undefined : saida}>
                  <button
                    type="button"
                    onClick={() => setAberta({ tipo: "produto", id: p.id })}
                    aria-label={`Abrir ${p.nome}`}
                    className="pressiona block h-full w-full rounded-2xl text-left transition-shadow hover:shadow-cartao"
                  >
                  <Linha
                    className={cx("h-full", p.inativoEm && "opacity-60 grayscale")}
                    duasLinhas="celular"
                    inicio={<FotoProduto produto={p} />}
                    titulo={nomeComCodigo(p)}
                    meta={`${p.categoria} · mín. ${p.minimo} · ${moeda(precoSugerido(p.custo, p.margem))}`}
                    meta2={
                      p.inativoEm ? (
                        <Selo tom="neutro">Inativo desde {diaMes(p.inativoEm)}</Selo>
                      ) : (
                        fornecedor(p.fornecedorId)
                      )
                    }
                    fim={
                      <div className="flex flex-col items-end">
                        <span className={cx("num text-2xl", st === "repor" ? "text-atrasado" : "text-naval")}>
                          {p.estoque}
                        </span>
                        <span className={cx("text-xs font-semibold", COR[st])}>{NOME[st]}</span>
                      </div>
                    }
                  />
                  </button>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
          {lista.length === 0 && <p className="py-8 text-center text-suave">Nenhum produto</p>}
        </PainelLista>
      </motion.div>

      <Folha aberta={aberta?.tipo === "entrada"} aoFechar={fechar} titulo="Dar entrada">
        <DarEntrada aoFechar={fechar} />
      </Folha>
      <Folha
        aberta={aberta?.tipo === "novo" || aberta?.tipo === "editar"}
        aoFechar={fechar}
        titulo={form.id ? "Editar produto" : "Novo produto"}
      >
        <FormProduto
          key={form.id ?? `novo-${form.nome ?? ""}`}
          produtoId={form.id}
          nomeInicial={form.nome}
          aoSalvar={(id) => {
            if (pedido !== null || entradaDireta) router.replace("/estoque");
            setAberta({ tipo: "produto", id });
          }}
        />
      </Folha>
      <Folha aberta={aberta?.tipo === "produto"} aoFechar={fechar} titulo="Produto">
        {fichaId && (
          <FichaProduto key={fichaId} produtoId={fichaId} aoEditar={() => setAberta({ tipo: "editar", id: fichaId })} />
        )}
      </Folha>
    </div>
  );
}
