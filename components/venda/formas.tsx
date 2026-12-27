"use client";
// Formas de pagamento da venda com a ajuda de cada uma (item 1.5 da rodada de
// 22/12): um "i" amarelo ao lado da forma abre as condições dela. Os
// percentuais vêm sempre de Ajustes, nunca fixos no texto.
import { Info } from "lucide-react";
import { useId, useState } from "react";
import type { FormaPagamento } from "@/lib/domain/preco";
import { NOME_FORMA, pctExato } from "@/lib/formato";
import { cx } from "../ui";

/**
 * O que o balão diz. Cartão e dinheiro são o texto do doc; as outras seguem o
 * mesmo formato com a regra de nota, taxa e desconto que o app aplica hoje
 * (texto a confirmar com o estúdio antes de publicar).
 */
export function condicoesDaForma(forma: FormaPagamento, { taxa, imposto }: { taxa: number; imposto: number }) {
  const t = pctExato(taxa);
  const i = pctExato(imposto);
  switch (forma) {
    case "cartao":
      return `Soma a taxa do cartão (${t}) e o imposto da nota (${i}). A nota é obrigatória.`;
    case "boleto":
      return `Soma a taxa do boleto (${t}) e o imposto da nota (${i}). A nota é obrigatória.`;
    case "dinheiro":
      return `Sem nota e sem taxa. Desconto de no máximo ${pctExato(imposto + taxa)} (${i} da nota + ${t} da taxa).`;
    case "pix_pj":
      return `Sem taxa. A nota é obrigatória e soma o imposto (${i}).`;
    case "pix_pf":
      return `Sem taxa. A nota é opcional: com ela, soma o imposto (${i}).`;
    case "cheque":
      return `Sem taxa. Sem pedido de nota, entra como dinheiro; com nota, soma o imposto (${i}).`;
    case "fiado":
      return "Sem nota e sem desconto: o preço se negocia no item. Vence no dia 5 do mês seguinte, e a nota sai quando o cliente pagar.";
  }
}

export function SeletorForma({
  formas,
  valor,
  aoMudar,
  taxa,
  imposto,
}: {
  formas: FormaPagamento[];
  valor: FormaPagamento;
  aoMudar: (f: FormaPagamento) => void;
  taxa: number;
  imposto: number;
}) {
  const [ajuda, setAjuda] = useState<FormaPagamento | null>(null);
  // A negociação aparece duas vezes na tela (celular e coluna do computador)
  const idAjuda = useId();
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {formas.map((f) => {
          const ativo = valor === f;
          return (
            <span
              key={f}
              className={cx(
                "inline-flex h-10 shrink-0 items-center rounded-full ring-1 ring-inset",
                ativo ? "bg-naval-100 ring-naval/16" : "bg-white ring-linha",
              )}
            >
              <button
                type="button"
                aria-pressed={ativo}
                onClick={() => aoMudar(f)}
                className={cx("pressiona h-10 rounded-l-full pr-1 pl-4 text-sm", ativo ? "font-semibold text-naval" : "font-medium text-tinta")}
              >
                {NOME_FORMA[f]}
              </button>
              <button
                type="button"
                aria-label={`Condições do pagamento em ${NOME_FORMA[f]}`}
                aria-expanded={ajuda === f}
                aria-controls={idAjuda}
                onClick={() => setAjuda(ajuda === f ? null : f)}
                className={cx(
                  "pressiona grid size-10 place-items-center rounded-full text-aviso",
                  ajuda === f && "bg-aviso-50",
                )}
              >
                <Info size={16} strokeWidth={2.5} />
              </button>
            </span>
          );
        })}
      </div>
      <div id={idAjuda} aria-live="polite" data-condicoes>
        {ajuda && (
          <p className="mt-2 rounded-xl bg-aviso-50 px-4 py-2 text-sm text-tinta">
            <b>{NOME_FORMA[ajuda]}.</b> {condicoesDaForma(ajuda, { taxa, imposto })}
          </p>
        )}
      </div>
    </div>
  );
}
