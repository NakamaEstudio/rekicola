"use client";
// Termômetro do fiado: anel dividido por idade (atrasado × no prazo).
import { motion, useReducedMotion } from "motion/react";
import type { FiadoCliente } from "@/lib/dados/consultas";

export function partesFiado(f: FiadoCliente, hoje: string) {
  const atrasado = f.compras
    .filter((c) => c.vencimento < hoje)
    .reduce((s, c) => s + c.aberto, 0);
  return { atrasado, noPrazo: Math.max(0, f.saldo - atrasado) };
}

export function AnelFiado({
  fiado,
  hoje,
  tamanho = 64,
  espessura = 7,
  children,
}: {
  fiado: FiadoCliente;
  hoje: string;
  tamanho?: number;
  espessura?: number;
  children?: React.ReactNode;
}) {
  const reduzir = useReducedMotion();
  const { atrasado } = partesFiado(fiado, hoje);
  const r = (tamanho - espessura) / 2;
  const fracAtrasado = fiado.saldo > 0 ? atrasado / fiado.saldo : 0;
  const centro = tamanho / 2;
  const arco = {
    cx: centro,
    cy: centro,
    r,
    fill: "none",
    strokeWidth: espessura,
    strokeLinecap: "round" as const,
    transform: `rotate(-90 ${centro} ${centro})`,
  };
  return (
    <span className="relative inline-grid shrink-0 place-items-center" style={{ width: tamanho, height: tamanho }}>
      <svg width={tamanho} height={tamanho} aria-hidden>
        <circle {...arco} stroke="#F3F4F6" />
        {fiado.saldo > 0 && (
          <motion.circle
            {...arco}
            stroke="#1B365D"
            initial={reduzir ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.35 }}
          />
        )}
        {fracAtrasado > 0 && (
          <motion.circle
            {...arco}
            stroke="#D64545"
            initial={reduzir ? false : { pathLength: 0 }}
            animate={{ pathLength: fracAtrasado }}
            transition={{ duration: 0.35, delay: 0.1 }}
          />
        )}
      </svg>
      <span className="absolute inset-0 grid place-items-center">{children}</span>
    </span>
  );
}
