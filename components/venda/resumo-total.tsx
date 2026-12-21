"use client";
// A2 "Resumo do total" (R17, R18, R20): a conta volta na ordem em que o
// preço foi montado. Do total pago sai 1º a taxa (só no cartão), 2º o
// imposto, 3º o custo; o que fica é o lucro (o mesmo número do Lucro ao
// vivo e do que a venda grava). Fora do cartão, se a taxa ficou no preço,
// ela não sai: fica no lucro, e a nota verde mostra quanto é.
import { AnimatePresence, motion } from "motion/react";
import { EyeOff } from "lucide-react";
import type { FormaPagamento, ResumoVenda } from "@/lib/domain/preco";
import { IMPOSTO_PADRAO, TAXA_CARTAO_PADRAO, arredondar } from "@/lib/domain/preco";
import { moeda, pct } from "@/lib/formato";
import { ComDica, cx, NumeroVivo } from "../ui";

export function sobraDaTaxa(r: ResumoVenda, forma: FormaPagamento, taxaOn: boolean) {
  if (!taxaOn || forma === "cartao") return 0;
  return arredondar(r.total - r.total / (1 + TAXA_CARTAO_PADRAO));
}

export function ResumoTotal({
  r,
  forma,
  taxaOn,
  impostoOn,
  className,
}: {
  r: ResumoVenda;
  forma: FormaPagamento;
  taxaOn: boolean;
  impostoOn: boolean;
  className?: string;
}) {
  const sobra = sobraDaTaxa(r, forma, taxaOn);
  // Wireframe A2: a sobra fica fora da margem. Lucro da margem + sobra =
  // lucro da venda (o mesmo de r.lucro, do Lucro ao vivo e da venda salva).
  const lucroMargem = arredondar(r.lucro - sobra);
  const margem = r.custo > 0 ? lucroMargem / r.custo : 0;
  const negativo = lucroMargem < 0;
  const cartao = forma === "cartao";

  const linhas: { chave: string; rotulo: string; valor: number; apagada?: boolean; nota?: string }[] = [
    {
      chave: "taxa",
      rotulo: `Taxa do cartão (${pct(TAXA_CARTAO_PADRAO)})`,
      valor: cartao ? r.taxa : sobra,
      apagada: !cartao,
      nota: !taxaOn ? "tirada" : !cartao ? "vira sobra" : undefined,
    },
    {
      chave: "imposto",
      rotulo: `Imposto (${pct(IMPOSTO_PADRAO)})`,
      valor: r.imposto,
      nota: !impostoOn ? "tirado" : undefined,
    },
    { chave: "custo", rotulo: "Custo", valor: r.custo },
  ];

  return (
    <div className={cx("rounded-2xl bg-fundo p-4", className)}>
      <ComDica
        rotulo="Como a conta é feita"
        dica="Do total sai a taxa (só no cartão), o imposto e o custo. O que fica é o lucro; a % é sobre o custo."
      >
        {(botao) => (
          <p className="flex items-center gap-2 text-xs font-semibold tracking-wide text-suave uppercase">
            Resumo do total <EyeOff size={16} aria-label="Só você vê" />
            {botao}
          </p>
        )}
      </ComDica>

      <dl className="mt-4 flex flex-col gap-2 text-sm">
        {r.desconto > 0 && (
          <>
            <Linha rotulo="Soma dos itens" valor={r.subtotal} />
            <Linha rotulo="Desconto" valor={-r.desconto} />
          </>
        )}
        <Linha rotulo="Total pago" valor={r.total} forte />
        {linhas.map((l) => (
          <Linha
            key={l.chave}
            rotulo={l.rotulo}
            nota={l.nota}
            valor={l.apagada ? l.valor : -l.valor}
            apagada={l.apagada || l.valor === 0}
          />
        ))}
      </dl>

      <div className="my-4 h-px bg-linha" />

      <div className="flex items-end justify-between gap-4">
        <p className="min-w-0 text-sm font-semibold text-tinta">{sobra > 0 ? "= Lucro da margem" : "= Lucro da venda"}</p>
        <div className="shrink-0 text-right">
          <NumeroVivo
            valor={lucroMargem}
            formatar={moeda}
            className={cx("num block text-2xl", negativo ? "text-atrasado" : "text-naval")}
          />
          <motion.span
            key={negativo ? "neg" : "pos"}
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className={cx(
              "num inline-flex h-6 items-center rounded-full px-2 text-xs",
              negativo ? "bg-atrasado-50 text-atrasado" : "bg-turquesa-50 text-turquesa-700",
            )}
          >
            {pct(margem)}
          </motion.span>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {sobra > 0 && (
          <motion.div
            key="sobra"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.2, 0.8, 0.2, 1] }}
            className="overflow-hidden"
          >
            <ComDica
              rotulo="O que é a sobra da taxa"
              dica="Fora do cartão a taxa não é paga e fica com você. Para repassar ao cliente, use Tirar taxa."
              className="mt-4 rounded-xl bg-turquesa-50 p-4 text-sm text-turquesa-700"
            >
              {(botao) => (
                <p className="flex items-center justify-between gap-4 font-semibold">
                  <span className="flex items-center gap-1">+ Sobra da taxa {botao}</span>
                  <span className="num">{moeda(sobra)}</span>
                </p>
              )}
            </ComDica>
            <div className="mt-4 flex items-end justify-between gap-4">
              <p className="text-sm font-semibold text-tinta">= Lucro da venda</p>
              <NumeroVivo valor={r.lucro} formatar={moeda} className="num text-xl text-naval" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Linha({
  rotulo,
  valor,
  nota,
  forte,
  apagada,
}: {
  rotulo: string;
  valor: number;
  nota?: string;
  forte?: boolean;
  apagada?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className={cx("min-w-0", forte ? "font-semibold text-tinta" : "text-suave", apagada && "opacity-60")}>
        <span className="block truncate">{rotulo}</span>
        {nota && <span className="block truncate text-xs">{nota}</span>}
      </dt>
      <dd className={cx("num shrink-0", forte ? "text-base" : "text-sm", apagada ? "text-suave line-through" : "text-tinta")}>
        <NumeroVivo valor={valor} formatar={(v) => (v < 0 ? `− ${moeda(-v)}` : moeda(v))} />
      </dd>
    </div>
  );
}
