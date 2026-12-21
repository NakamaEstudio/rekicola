"use client";
// A2 "Resumo do total" (R17, R18, R20): a conta na ordem em que é feita (ver
// lib/domain/preco.ts). Duas partes separadas de propósito: em cima o que o
// cliente paga; embaixo, só para o vendedor, o lucro. Na reunião de 18/12 os
// dois números lado a lado confundiam.
import { EyeOff } from "lucide-react";
import { IMPOSTO_PADRAO, type FormaPagamento, type ResumoVenda } from "@/lib/domain/preco";
import { moeda, NOME_FORMA, pct, pctExato } from "@/lib/formato";
import { ComDica, cx, NumeroVivo, Rotulo } from "../ui";

export function ResumoTotal({ r, forma, taxa }: { r: ResumoVenda; forma: FormaPagamento; taxa: number }) {
  const negativo = r.lucro < 0;
  return (
    <div className="flex flex-col gap-4">
      <div>
        <Rotulo className="mb-2">Conta do cliente</Rotulo>
        <dl className="flex flex-col gap-1 text-sm">
          <Linha rotulo="Produtos" valor={r.produtos} />
          {r.desconto > 0 && <Linha rotulo="Desconto" valor={-r.desconto} />}
          {r.imposto > 0 && <Linha rotulo={`Imposto da nota (${pct(IMPOSTO_PADRAO)})`} valor={r.imposto} soma />}
          {r.taxa > 0 && (
            <Linha rotulo={`Taxa do ${NOME_FORMA[forma].toLowerCase()} (${pctExato(taxa)})`} valor={r.taxa} soma />
          )}
        </dl>
        <div className="mt-2 flex items-baseline justify-between gap-4 pt-2 shadow-[inset_0_1px_0_var(--color-linha)]">
          <p className="font-semibold text-tinta">Cliente paga</p>
          <NumeroVivo valor={r.total} formatar={moeda} className="num text-3xl text-naval" />
        </div>
      </div>

      <div className="rounded-2xl bg-fundo p-4">
        <ComDica
          rotulo="Como o lucro é calculado"
          dica="Lucro = produtos com desconto − custo. O imposto e a taxa são pagos pelo cliente e não mudam o lucro."
        >
          {(botao) => (
            <Rotulo className="flex items-center gap-2">
              <EyeOff size={16} aria-hidden /> Só você vê {botao}
            </Rotulo>
          )}
        </ComDica>
        <dl className="mt-2 flex flex-col gap-1 text-sm">
          <Linha rotulo={r.desconto > 0 ? "Produtos com desconto" : "Produtos"} valor={r.base} />
          <Linha rotulo="Custo dos produtos" valor={-r.custo} />
        </dl>
        <div className="mt-2 flex items-baseline justify-between gap-4 pt-2 shadow-[inset_0_1px_0_var(--color-linha)]">
          <p className="text-sm font-semibold text-tinta">{negativo ? "Prejuízo" : "Seu lucro"}</p>
          <p className={cx("num text-lg", negativo ? "text-atrasado" : "text-turquesa-700")}>
            <NumeroVivo valor={r.lucro} formatar={moeda} />
            {r.custo > 0 && <span className="ml-2 text-sm">margem {pct(r.margem)}</span>}
          </p>
        </div>
      </div>
    </div>
  );
}

function Linha({ rotulo, valor, soma }: { rotulo: string; valor: number; soma?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="min-w-0 truncate text-suave">{rotulo}</dt>
      <dd className="num shrink-0 text-tinta">
        <NumeroVivo valor={valor} formatar={(v) => (v < 0 ? `− ${moeda(-v)}` : soma ? `+ ${moeda(v)}` : moeda(v))} />
      </dd>
    </div>
  );
}
