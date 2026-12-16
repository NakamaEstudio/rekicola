"use client";
// Telas da administração e da contadora: entram na próxima etapa,
// depois que o fluxo de campo do Renato for validado.
import { motion, useReducedMotion } from "motion/react";
import { CabecalhoPagina, Ladrilho, Linha, Painel } from "../ds";
import { entrada } from "../ui";

export function ProximaEtapa({ titulo, itens }: { titulo: string; itens: string[] }) {
  const reduzir = useReducedMotion();
  return (
    <div className="grade gap-y-6 pt-6 md:pt-8">
      <motion.div {...entrada(0, reduzir)} className="tudo">
        <CabecalhoPagina titulo={titulo} linha="Chega na próxima etapa do protótipo" />
      </motion.div>
      <motion.div {...entrada(1, reduzir)} className="col-span-4 lg:col-span-6">
        <Painel titulo="O que vai ter aqui" detalhe={`${itens.length} partes`}>
          <ul className="flex flex-col gap-2">
            {itens.map((i, n) => (
              <motion.li key={i} {...entrada(n + 2, reduzir)}>
                <Linha duasLinhas inicio={<Ladrilho>{n + 1}</Ladrilho>} titulo={i} />
              </motion.li>
            ))}
          </ul>
        </Painel>
      </motion.div>
    </div>
  );
}
