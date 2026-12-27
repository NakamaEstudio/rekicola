"use client";
// A2 "Resumo do total" (R17, R18, R20): a conta na ordem em que é feita (ver
// lib/domain/preco.ts). Duas partes separadas de propósito: em cima o que o
// cliente paga; embaixo, só para o vendedor, a conta inteira até o lucro. Na
// reunião de 18/12 os dois números lado a lado confundiam.
// Rodada de 22/12: toda linha de taxa e de nota mostra o percentual de Ajustes
// e o valor desta compra, lado a lado (1.7), e o "Só você vê" desce de
// "Cliente paga" até "Seu lucro" (1.4).
import { EyeOff } from "lucide-react";
import type { FormaPagamento, ResumoVenda } from "@/lib/domain/preco";
import { moeda, NOME_FORMA, pct, pctExato } from "@/lib/formato";
import { ComDica, cx, NumeroVivo, Rotulo } from "../ui";

export function ResumoTotal({
  r,
  forma,
  taxa,
  imposto,
}: {
  r: ResumoVenda;
  forma: FormaPagamento;
  /** Percentuais de Ajustes. */
  taxa: number;
  imposto: number;
}) {
  const negativo = r.lucro < 0;
  const nomeTaxa = `Taxa do ${NOME_FORMA[forma].toLowerCase()}`;
  const fiadoComCredito = forma === "fiado" && r.creditoUsado > 0;
  return (
    <div className="flex flex-col gap-4">
      <div>
        <Rotulo className="mb-2">Conta do cliente</Rotulo>
        <dl className="flex flex-col gap-1 text-sm">
          <Linha rotulo="Produtos" valor={r.produtos} />
          {r.desconto > 0 && <Linha rotulo="Desconto" valor={-r.desconto} />}
          {r.imposto > 0 && <Linha rotulo="Imposto da nota" pct={imposto} valor={r.imposto} />}
          {/* Sem nota e sem o desconto da nota: nunca aparece como "Imposto" */}
          {r.valorNota > 0 && <Linha rotulo="Valor da nota (sem emissão)" pct={imposto} valor={r.valorNota} />}
          {r.taxa > 0 && <Linha rotulo={nomeTaxa} pct={taxa} valor={r.taxa} />}
          {r.creditoUsado > 0 && <Linha rotulo="Crédito usado" valor={-r.creditoUsado} />}
        </dl>
        <div className="mt-2 flex items-baseline justify-between gap-4 pt-2 shadow-[inset_0_1px_0_var(--color-linha)]">
          <p className="font-semibold text-tinta">{fiadoComCredito ? "Vira fiado" : "Cliente paga"}</p>
          <NumeroVivo valor={r.aPagar} formatar={moeda} className="num text-3xl text-naval" />
        </div>
      </div>

      <div className="rounded-2xl bg-fundo p-4">
        <ComDica
          rotulo="Como o lucro é calculado"
          dica="Do que o cliente paga saem a taxa, o imposto da nota e o custo dos produtos. O que sobra é o seu lucro. A taxa e o imposto são repassados: não aumentam nem diminuem o lucro."
        >
          {(botao) => (
            <Rotulo className="flex items-center gap-2">
              <EyeOff size={16} aria-hidden /> Só você vê {botao}
            </Rotulo>
          )}
        </ComDica>
        <dl className="mt-2 flex flex-col gap-1 text-sm">
          <Linha rotulo={r.creditoUsado > 0 ? "Valor da venda" : "Cliente paga"} valor={r.total} />
          {r.taxa > 0 && <Linha rotulo={nomeTaxa} pct={taxa} valor={-r.taxa} />}
          {r.imposto > 0 && <Linha rotulo="Imposto da nota" pct={imposto} valor={-r.imposto} />}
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

/** Com `pct`, o valor sai como "10% · R$ 7,44": percentual de Ajustes e valor desta compra. */
function Linha({ rotulo, valor, pct: percentual }: { rotulo: string; valor: number; pct?: number }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="min-w-0 truncate text-suave">{rotulo}</dt>
      <dd className="num shrink-0 text-tinta">
        {percentual !== undefined && <span className="text-suave">{pctExato(percentual)} · </span>}
        <NumeroVivo valor={valor} formatar={(v) => (v < 0 ? `− ${moeda(-v)}` : moeda(v))} />
      </dd>
    </div>
  );
}
