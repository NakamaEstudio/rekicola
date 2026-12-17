"use client";
// Observações e oportunidades (R43): o Renato anota o que o cliente falou
// com uma etiqueta (ideia de produto, preço ou concorrência, geral) e,
// se souber, quanto ele paga hoje. Tudo vai para o Radar de ideias (C4).
import { Check, Lightbulb, PackageX, StickyNote, Tag, type LucideIcon } from "lucide-react";
import { useState, type FormEvent } from "react";
import { novoId } from "@/lib/dados/estado";
import { useLoja } from "@/lib/dados/loja";
import type { EtiquetaObservacao, Observacao } from "@/lib/dados/tipos";
import { haQuanto } from "@/lib/domain/datas";
import { lerValor, moeda } from "@/lib/formato";
import { AvatarCliente } from "../imagens";
import { Ir } from "../nav";
import { Botao, Chip, cx, Selo } from "../ui";

export const ETIQUETA: Record<EtiquetaObservacao, { nome: string; curto: string; icone: LucideIcon }> = {
  produto: { nome: "Ideia de produto", curto: "Produto", icone: Lightbulb },
  preco: { nome: "Preço ou concorrência", curto: "Preço", icone: Tag },
  faltou: { nome: "Faltou no carro", curto: "Faltou", icone: PackageX },
  geral: { nome: "Geral", curto: "Geral", icone: StickyNote },
};

/** Etiquetas que o Renato escolhe na ficha; "faltou" nasce na venda (R16). */
const ESCOLHA: EtiquetaObservacao[] = ["produto", "preco", "geral"];

const DICA: Record<EtiquetaObservacao, string> = {
  produto: "O que ele pediu e a gente não tem",
  preco: "Quem vende mais barato e o quê",
  geral: "Lembrete para a próxima visita",
  faltou: "",
};

export function NovaNota({ clienteId }: { clienteId: string }) {
  const { agir, hoje } = useLoja();
  const [etiqueta, setEtiqueta] = useState<EtiquetaObservacao>("produto");
  const [texto, setTexto] = useState("");
  const [paga, setPaga] = useState("");
  const [salvou, setSalvou] = useState(false);
  const campo =
    "h-12 w-full min-w-0 rounded-2xl bg-white px-4 text-base outline-none ring-1 ring-inset ring-linha placeholder:text-suave/70 focus:ring-2 focus:ring-turquesa";

  function salvar(e: FormEvent) {
    e.preventDefault();
    const t = texto.trim();
    if (!t) return;
    const valor = lerValor(paga);
    agir({
      tipo: "observar",
      observacao: {
        id: novoId("ob"),
        clienteId,
        etiqueta,
        texto: t,
        data: hoje,
        pagaHoje: etiqueta !== "geral" && valor > 0 ? valor : undefined,
      },
    });
    setTexto("");
    setPaga("");
    setSalvou(true);
    setTimeout(() => setSalvou(false), 1800);
  }

  return (
    <form onSubmit={salvar} className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Etiqueta">
        {ESCOLHA.map((et) => {
          const Icone = ETIQUETA[et].icone;
          return (
            <Chip key={et} ativo={etiqueta === et} onClick={() => setEtiqueta(et)}>
              <Icone size={16} /> {ETIQUETA[et].nome}
            </Chip>
          );
        })}
      </div>
      <input
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        placeholder={DICA[etiqueta]}
        aria-label="O que o cliente falou"
        className={campo}
      />
      <div className="flex gap-2">
        {etiqueta !== "geral" && (
          <label className="flex h-12 min-w-0 flex-1 items-center gap-2 rounded-2xl bg-white px-4 ring-1 ring-inset ring-linha focus-within:ring-2 focus-within:ring-turquesa">
            <span className="shrink-0 text-sm text-suave">Paga hoje R$</span>
            <input
              value={paga}
              onChange={(e) => setPaga(e.target.value)}
              inputMode="decimal"
              placeholder="opcional"
              aria-label="Quanto ele paga hoje"
              className="num w-full min-w-0 bg-transparent text-base outline-none placeholder:font-sans placeholder:font-normal placeholder:text-suave/70"
            />
          </label>
        )}
        <Botao type="submit" variante="contorno" disabled={!texto.trim()} className={etiqueta === "geral" ? "flex-1" : "shrink-0"}>
          {salvou ? <Check size={16} className="text-turquesa-700" /> : null}
          {salvou ? "Salvo" : "Salvar"}
        </Botao>
      </div>
    </form>
  );
}

/** Uma nota, na ficha ou no Radar. */
export function CartaoNota({
  nota,
  cliente,
  acao,
}: {
  nota: Observacao;
  /** No Radar: nome e cidade do cliente, com o link "Abrir cliente". */
  cliente?: { id: string; nome: string; cidade: string; foto?: string };
  acao?: React.ReactNode;
}) {
  const { agir, hoje } = useLoja();
  const et = ETIQUETA[nota.etiqueta];
  const Icone = et.icone;
  return (
    <div
      className={cx(
        "flex h-full min-w-0 flex-col gap-4 rounded-2xl bg-white p-4 ring-1 ring-inset ring-linha",
        nota.resolvida && "opacity-60",
      )}
    >
      <div className="flex min-w-0 items-start gap-4">
        <span
          className={cx(
            "grid size-10 shrink-0 place-items-center rounded-2xl",
            nota.etiqueta === "produto" ? "bg-naval-50 text-naval" : nota.etiqueta === "faltou" ? "bg-atrasado-50 text-atrasado" : "bg-fundo text-suave",
          )}
        >
          <Icone size={16} />
        </span>
        <div className="min-w-0 flex-1">
          <p className={cx("text-base font-semibold text-pretty text-tinta", nota.resolvida && "line-through")}>{nota.texto}</p>
          <p className="truncate text-sm text-suave">
            {et.nome} · {haQuanto(nota.data, hoje)}
            {nota.resolvida && " · resolvida"}
          </p>
        </div>
        {nota.pagaHoje ? (
          <div className="flex shrink-0 flex-col items-end">
            <span className="text-xs text-suave">Paga hoje</span>
            <span className="num text-lg text-naval">{moeda(nota.pagaHoje)}</span>
          </div>
        ) : null}
      </div>
      {(cliente || acao || !nota.resolvida) && (
        <div className="flex min-w-0 items-center justify-between gap-2 pt-4 shadow-[inset_0_1px_0_var(--color-linha)]">
          {cliente ? (
            <Ir
              href={`/clientes/ficha?id=${cliente.id}`}
              className="group flex min-w-0 items-center gap-2 text-sm font-semibold text-naval"
            >
              <AvatarCliente cliente={cliente} tamanho={32} />
              <span className="min-w-0 truncate underline-offset-2 group-hover:underline">
                {cliente.nome} <span className="font-normal text-suave">· {cliente.cidade}</span>
              </span>
            </Ir>
          ) : (
            <Selo tom={nota.etiqueta === "produto" ? "naval" : "neutro"}>{et.curto}</Selo>
          )}
          <div className="flex shrink-0 items-center gap-2">
            {acao}
            {!nota.resolvida && (
              <button
                type="button"
                onClick={() => agir({ tipo: "resolver_obs", id: nota.id })}
                className="pressiona h-10 rounded-full px-4 text-sm font-medium text-suave hover:bg-fundo hover:text-naval"
              >
                Resolvida
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
