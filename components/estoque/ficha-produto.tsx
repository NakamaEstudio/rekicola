"use client";
// Ficha do produto: preço, margem e estoque, D4 Ajustar estoque (R48) e a
// movimentação (entradas, ajustes e vendas), do mais novo para o mais velho.
import { useNaoSalvo } from "../sair";
import { Pencil, SlidersHorizontal } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useState, type ReactNode } from "react";
import { acharCliente } from "@/lib/dados/consultas";
import { useLoja } from "@/lib/dados/loja";
import type { MotivoAjuste } from "@/lib/dados/tipos";
import { diaMes } from "@/lib/domain/datas";
import { statusEstoque } from "@/lib/domain/estoque";
import { precoSugerido } from "@/lib/domain/preco";
import { moeda, pct, nomeComCodigo } from "@/lib/formato";
import { FotoProduto } from "../imagens";
import { Botao, Chip, ComDica, cx, entrada, Rotulo, Selo } from "../ui";
import { Campo, Passo } from "./comum";

export const NOME_MOTIVO: Record<MotivoAjuste, string> = {
  perda: "Perda ou quebra",
  brinde: "Dei de brinde",
  contagem: "Contagem errada",
  outro: "Outro",
};

const NOME_STATUS = { repor: "Repor", no_limite: "No limite", ok: "OK" } as const;

type Mov = {
  id: string;
  data: string;
  qtd: number;
  tipo: "entrada" | "ajuste" | "venda";
  linha: string;
};

export function FichaProduto({ produtoId, aoEditar }: { produtoId: string; aoEditar: () => void }) {
  const { estado, agir, hoje } = useLoja();
  const reduzir = useReducedMotion();
  const p = estado.produtos.find((x) => x.id === produtoId);
  const [ajustando, setAjustando] = useState(false);
  const [contado, setContado] = useState(p?.estoque ?? 0);
  const [motivo, setMotivo] = useState<MotivoAjuste | null>(null);
  const [nota, setNota] = useState("");
  const [ajustou, setAjustou] = useState<number | null>(null);
  const [tudo, setTudo] = useState(false);
  useNaoSalvo(ajustando && Boolean(p) && (contado !== p?.estoque || motivo !== null || nota.trim() !== ""));

  if (!p) return <p className="py-8 text-center text-suave">Produto não encontrado</p>;

  const preco = precoSugerido(p.custo, p.margem);
  const st = statusEstoque(p.estoque, p.minimo);
  const fornecedor = estado.fornecedores.find((f) => f.id === p.fornecedorId);
  const nomeForn = (id?: string) => estado.fornecedores.find((f) => f.id === id)?.nome;

  const movs: Mov[] = [
    ...estado.movimentos
      .filter((m) => m.produtoId === p.id && (m.tipo === "entrada" || m.tipo === "ajuste"))
      .map((m): Mov => {
        if (m.tipo === "entrada") {
          const troca =
            m.custo !== undefined && m.custoAntes !== undefined && Math.abs(m.custo - m.custoAntes) >= 0.005
              ? ` · custo ${moeda(m.custoAntes)} → ${moeda(m.custo)}`
              : m.custo !== undefined
                ? ` · ${moeda(m.custo)} un.`
                : "";
          return { id: m.id, data: m.data, qtd: m.qtd, tipo: "entrada", linha: `Entrada${nomeForn(m.fornecedorId) ? ` · ${nomeForn(m.fornecedorId)}` : ""}${troca}` };
        }
        return {
          id: m.id,
          data: m.data,
          qtd: m.qtd,
          tipo: "ajuste",
          linha: `Ajuste · ${m.motivo ? NOME_MOTIVO[m.motivo] : "contagem"}${m.antes !== undefined ? ` · era ${m.antes}` : ""}${m.nota ? ` · ${m.nota}` : ""}`,
        };
      }),
    ...estado.vendas
      .filter((v) => v.status === "ativa")
      .flatMap((v) =>
        v.itens
          .filter((i) => i.produtoId === p.id)
          .map((i, n): Mov => ({
            id: `${v.id}-${n}`,
            data: v.data,
            qtd: -i.qtd,
            tipo: "venda",
            linha: `Venda · ${acharCliente(estado, v.clienteId)?.nome ?? "cliente"}`,
          })),
      ),
  ].sort((a, b) => b.data.localeCompare(a.data) || a.tipo.localeCompare(b.tipo));
  const mostrados = tudo ? movs : movs.slice(0, 8);
  const vendidoMes = movs
    .filter((m) => m.tipo === "venda" && m.data.slice(0, 7) === hoje.slice(0, 7))
    .reduce((s, m) => s - m.qtd, 0);

  const diferenca = contado - p.estoque;

  function confirmarAjuste() {
    if (!p || !motivo || diferenca === 0) return;
    agir({ tipo: "ajustar_estoque", produtoId: p.id, contado, antes: p.estoque, motivo, nota: nota.trim() || undefined, data: hoje });
    setAjustou(diferenca);
    setAjustando(false);
    setMotivo(null);
    setNota("");
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <div className="flex items-start gap-4">
          <FotoProduto produto={p} tamanho={64} />
          <div className="min-w-0 flex-1">
            <p className="line-clamp-2 font-semibold text-tinta">{nomeComCodigo(p)}</p>
            {p.inativoEm && <Selo tom="neutro">Inativo desde {diaMes(p.inativoEm)}</Selo>}
            <p className="truncate text-sm text-suave">{[p.categoria, p.descricao].filter(Boolean).join(" · ")}</p>
          </div>
        </div>
        <p className="truncate text-sm text-suave">
          Fornecedor: <span className="text-tinta">{fornecedor ? fornecedor.nome : "nenhum"}</span>
          {fornecedor?.cnpj && <span className="num"> · {fornecedor.cnpj}</span>}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Numero rotulo="No estoque" valor={String(p.estoque)} linha={`mín. ${p.minimo}`} selo={<Selo tom={st === "repor" ? "atrasado" : st === "ok" ? "ok" : "neutro"}>{NOME_STATUS[st]}</Selo>} alerta={st === "repor"} />
        <Numero rotulo="Preço de venda" valor={moeda(preco)} linha={`custo ${moeda(p.custo)}`} />
        <Numero rotulo="Margem" valor={pct(p.margem)} linha={`lucro ${moeda(preco - p.custo)} / un.`} />
        <Numero rotulo="Vendido no mês" valor={String(vendidoMes)} />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Botao variante="contorno" onClick={aoEditar}>
          <Pencil size={16} /> Editar
        </Botao>
        <Botao
          variante="contorno"
          aria-expanded={ajustando}
          onClick={() => {
            setContado(p.estoque);
            setAjustou(null);
            setAjustando((a) => !a);
          }}
        >
          <SlidersHorizontal size={16} /> Ajustar
        </Botao>
      </div>

      {ajustou !== null && !ajustando && (
        <p className="rounded-2xl bg-turquesa-50 px-4 py-2 text-sm text-turquesa-700">
          Estoque ajustado ({ajustou > 0 ? "+" : ""}
          {ajustou})
        </p>
      )}

      <AnimatePresence initial={false}>
        {ajustando && (
          <motion.section
            initial={reduzir ? false : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={reduzir ? { opacity: 0 } : { opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="flex flex-col gap-4 rounded-2xl bg-fundo p-4">
              <div className="flex items-end justify-between gap-4">
                <div className="min-w-0">
                  <span className="block text-sm text-suave">O app diz</span>
                  <span className="num text-3xl text-naval">{p.estoque}</span>
                </div>
                <div className="min-w-0">
                  <span className="mb-2 block text-right text-sm text-suave">Você contou</span>
                  <Passo valor={contado} aoMudar={setContado} rotulo="contadas" />
                </div>
              </div>
              <ComDica rotulo="Sobre o ajuste" dica="O ajuste não conta como venda nem entra no fechamento.">
                {(botao) => (
                  <p className="flex items-center gap-1 text-sm">
                    Diferença:{" "}
                    <span className={cx("num font-semibold", diferenca < 0 ? "text-atrasado" : diferenca > 0 ? "text-turquesa-700" : "text-suave")}>
                      {diferenca > 0 ? "+" : ""}
                      {diferenca}
                    </span>
                    {botao}
                  </p>
                )}
              </ComDica>
              <div className="flex flex-col gap-2">
                <Rotulo>Motivo</Rotulo>
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(NOME_MOTIVO) as MotivoAjuste[]).map((m) => (
                    <Chip key={m} ativo={motivo === m} onClick={() => setMotivo(m)}>
                      {NOME_MOTIVO[m]}
                    </Chip>
                  ))}
                </div>
              </div>
              <Campo rotulo="Nota (opcional)" value={nota} onChange={(e) => setNota(e.target.value)} placeholder="O que aconteceu" />
              <Botao tamanho="g" disabled={!motivo || diferenca === 0} onClick={confirmarAjuste}>
                {diferenca === 0 ? "Conta igual ao app" : `Ajustar para ${contado}`}
              </Botao>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      <section className="flex flex-col gap-2">
        <Rotulo>Movimentação</Rotulo>
        {movs.length === 0 && <p className="py-4 text-center text-sm text-suave">Nada ainda</p>}
        <ul className="flex flex-col">
          {mostrados.map((m, i) => (
            <motion.li
              key={m.id}
              {...entrada(i, reduzir)}
              className="flex min-h-12 items-center gap-4 py-2 shadow-[inset_0_-1px_0_#E5E8EC] last:shadow-none"
            >
              <span className="num w-12 shrink-0 text-sm text-suave">{diaMes(m.data)}</span>
              <span className="line-clamp-2 min-w-0 flex-1 text-sm text-tinta" title={m.linha}>
                {m.linha}
              </span>
              <span
                className={cx(
                  "num shrink-0 text-base",
                  m.tipo === "entrada" ? "text-turquesa-700" : m.qtd < 0 && m.tipo === "ajuste" ? "text-atrasado" : "text-naval",
                )}
              >
                {m.qtd > 0 ? "+" : ""}
                {m.qtd}
              </span>
            </motion.li>
          ))}
        </ul>
        {movs.length > 8 && (
          <button
            type="button"
            onClick={() => setTudo((t) => !t)}
            className="h-10 self-start text-sm font-semibold text-naval underline-offset-2 hover:underline"
          >
            {tudo ? "Ver menos" : `Ver os ${movs.length}`}
          </button>
        )}
      </section>
    </div>
  );
}

function Numero({
  rotulo,
  valor,
  linha,
  selo,
  alerta,
}: {
  rotulo: string;
  valor: string;
  linha?: string;
  selo?: ReactNode;
  alerta?: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-2xl bg-white p-4 ring-1 ring-linha ring-inset">
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-xs text-suave">{rotulo}</span>
        {selo}
      </div>
      <span className={cx("num truncate text-xl", alerta ? "text-atrasado" : "text-naval")}>{valor}</span>
      {linha && <span className="truncate text-xs text-suave">{linha}</span>}
    </div>
  );
}
