"use client";
// Seletor de mês do Painel e do Fechamento: setas e o nome do mês que
// desliza para o lado em que se andou.
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { mesAno, somarMeses } from "@/lib/domain/datas";
import type { DataISO } from "@/lib/domain/datas";

export function SeletorMes({
  mes,
  aoMudar,
  primeiro,
  ultimo,
}: {
  /** Primeiro dia do mês. */
  mes: DataISO;
  aoMudar: (mes: DataISO) => void;
  /** "2026-02": não volta antes disso. */
  primeiro: string;
  /** "2026-12": não passa disso. */
  ultimo: string;
}) {
  const reduzir = useReducedMotion();
  const [sentido, setSentido] = useState(1);
  const mudar = (d: number) => {
    setSentido(d);
    aoMudar(somarMeses(mes, d));
  };
  return (
    <div className="flex h-12 w-full items-center gap-1 rounded-full bg-white px-1 shadow-cartao xl:w-auto">
      <button
        type="button"
        aria-label="Mês anterior"
        disabled={mes.slice(0, 7) <= primeiro}
        onClick={() => mudar(-1)}
        className="pressiona grid size-10 place-items-center rounded-full text-naval hover:bg-fundo disabled:opacity-30"
      >
        <ChevronLeft size={20} />
      </button>
      <div className="relative h-6 min-w-0 flex-1 overflow-hidden text-center xl:w-44 xl:flex-none" aria-live="polite">
        <AnimatePresence initial={false} mode="popLayout">
          <motion.span
            key={mes}
            initial={reduzir ? false : { x: sentido * 40, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={reduzir ? undefined : { x: sentido * -40, opacity: 0 }}
            transition={{ type: "spring", stiffness: 420, damping: 36 }}
            className="absolute inset-0 truncate font-semibold text-naval first-letter:uppercase"
          >
            {mesAno(mes)}
          </motion.span>
        </AnimatePresence>
      </div>
      <button
        type="button"
        aria-label="Próximo mês"
        disabled={mes.slice(0, 7) >= ultimo}
        onClick={() => mudar(1)}
        className="pressiona grid size-10 place-items-center rounded-full text-naval hover:bg-fundo disabled:opacity-30"
      >
        <ChevronRight size={20} />
      </button>
    </div>
  );
}
