"use client";
// Lucro ao vivo (R20): barra empilhada que se mexe enquanto o Renato
// negocia. Fica vermelha quando o lucro passa do zero para baixo.
import { motion } from "motion/react";
import { EyeOff } from "lucide-react";
import type { ResumoVenda } from "@/lib/domain/preco";
import { moeda, pct } from "@/lib/formato";
import { cx } from "../ui";

export function LucroAoVivo({ r }: { r: ResumoVenda }) {
  const negativo = r.lucro < 0;
  const base = Math.max(r.total, r.custo + r.imposto + r.taxa, 1);
  const partes = [
    { chave: "custo", rotulo: "Custo", valor: r.custo, cor: "#1B365D" },
    { chave: "imposto", rotulo: "Imposto", valor: r.imposto, cor: "#7A8CA5" },
    { chave: "taxa", rotulo: "Taxa", valor: r.taxa, cor: "#B8C2CF" },
    { chave: "lucro", rotulo: "Lucro", valor: Math.max(0, r.lucro), cor: "#00BCAA" },
  ];
  return (
    <div>
      <div className="mb-2 flex items-end justify-between">
        <p className="flex items-center gap-2 text-xs font-semibold tracking-wide text-suave uppercase">
          Lucro da venda <EyeOff size={16} aria-label="Só você vê" />
        </p>
        <p className={cx("num text-2xl", negativo ? "text-atrasado" : "text-turquesa-700")}>
          {moeda(r.lucro)}
          <span className="ml-2 text-sm">{pct(r.margem)}</span>
        </p>
      </div>
      <div className={cx("flex h-4 overflow-hidden rounded-full bg-fundo", negativo && "ring-2 ring-atrasado")}>
        {partes.map((p) => (
          <motion.span
            key={p.chave}
            className="h-full"
            style={{ backgroundColor: negativo && p.chave === "custo" ? "#D64545" : p.cor }}
            initial={false}
            animate={{ width: `${(p.valor / base) * 100}%` }}
            transition={{ duration: 0.25, ease: [0.2, 0.8, 0.2, 1] }}
          />
        ))}
      </div>
      <dl className="mt-2 grid grid-cols-4 gap-2 text-xs text-suave">
        {partes.map((p) => (
          <div key={p.chave}>
            <dt className="flex items-center gap-2">
              <span className="size-2 rounded-full" style={{ backgroundColor: p.cor }} />
              {p.rotulo}
            </dt>
            <dd className="num text-xs text-tinta">{moeda(p.chave === "lucro" ? r.lucro : p.valor)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
