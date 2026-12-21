"use client";
// Peças comuns das folhas do estoque (D2, D3, D4): campo com rótulo,
// passo de quantidade e conversões de preço.
import { Minus, Plus } from "lucide-react";
import { useId, type InputHTMLAttributes, type ReactNode } from "react";
import { IMPOSTO_PADRAO, TAXA_CARTAO_PADRAO } from "@/lib/domain/preco";
import { cx } from "../ui";

export const CAMPO =
  "h-12 w-full min-w-0 rounded-2xl bg-white px-4 text-base text-tinta outline-none ring-1 ring-linha ring-inset placeholder:text-suave focus:ring-2 focus:ring-turquesa";

/** Campo de texto com rótulo em cima e erro embaixo. */
export function Campo({
  rotulo,
  erro,
  dica,
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { rotulo: ReactNode; erro?: string; dica?: ReactNode }) {
  const id = useId();
  return (
    <label htmlFor={id} className={cx("block min-w-0", className)}>
      <span className="mb-2 block truncate text-sm text-suave">{rotulo}</span>
      <input
        id={id}
        {...props}
        aria-invalid={erro ? true : undefined}
        className={cx(CAMPO, erro && "ring-2 ring-atrasado focus:ring-atrasado", props.inputMode && "num")}
      />
      {erro ? (
        <span className="mt-1 block text-sm text-atrasado">{erro}</span>
      ) : (
        dica && <span className="mt-1 block text-xs text-suave">{dica}</span>
      )}
    </label>
  );
}

/** Quantidade com − e + de 48 px. */
export function Passo({
  valor,
  aoMudar,
  rotulo,
  minimo = 0,
}: {
  valor: number;
  aoMudar: (n: number) => void;
  rotulo: string;
  minimo?: number;
}) {
  const botao =
    "pressiona grid size-12 shrink-0 place-items-center rounded-full text-naval hover:bg-fundo disabled:opacity-35";
  return (
    <div className="flex h-12 shrink-0 items-center rounded-full bg-white ring-1 ring-linha ring-inset">
      <button
        type="button"
        className={botao}
        aria-label={`Menos ${rotulo}`}
        disabled={valor <= minimo}
        onClick={() => aoMudar(Math.max(minimo, valor - 1))}
      >
        <Minus size={16} />
      </button>
      <input
        value={valor}
        inputMode="numeric"
        aria-label={`Quantidade de ${rotulo}`}
        onChange={(e) => aoMudar(Math.max(minimo, Number(e.target.value.replace(/\D/g, "")) || 0))}
        className="num w-10 bg-transparent text-center text-base text-tinta outline-none"
      />
      <button type="button" className={botao} aria-label={`Mais ${rotulo}`} onClick={() => aoMudar(valor + 1)}>
        <Plus size={16} />
      </button>
    </div>
  );
}

/** 62 → "62,00" para pôr num campo de valor. */
export function textoValor(v: number) {
  return v.toFixed(2).replace(".", ",");
}

const FATOR = (1 + IMPOSTO_PADRAO) * (1 + TAXA_CARTAO_PADRAO);

/** Inverso do precoSugerido (R17): que margem dá este preço com este custo. */
export function margemDoPreco(preco: number, custo: number) {
  if (custo <= 0) return 0;
  return preco / (custo * FATOR) - 1;
}

/** Lucro de uma unidade, já sem imposto e taxa embutidos no preço. */
export function lucroUnidade(preco: number, custo: number) {
  return preco / FATOR - custo;
}
