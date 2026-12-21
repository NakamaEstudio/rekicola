"use client";
// Mapa da rota: a rota pontilhada em turquesa e os pinos numerados na ordem
// da visita, sobre um mapa que arrasta e dá zoom.
import { CaminhoSimbolo, SIMBOLO_VIEWBOX } from "../marca";
import { Maximize2 } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import type { Cliente, Visita } from "@/lib/dados/tipos";
import { enquadrar, type Vista } from "@/lib/domain/mapa";
import { BotaoMapa, Mapa, type Tamanho } from "../mapa";

type ItemMapa = { visita: Visita; cliente: Cliente; numero: number };

export function MapaRota({
  itens,
  className = "",
}: {
  /** Na ordem em que aparecem na tela (atendidos primeiro). */
  itens: ItemMapa[];
  className?: string;
}) {
  const reduzir = useReducedMotion();
  const [tamanho, setTamanho] = useState<Tamanho | null>(null);
  // null = rota inteira na tela, até alguém arrastar ou dar zoom
  const [livre, setLivre] = useState<Vista | null>(null);
  if (itens.length === 0) return null;

  const pontos = itens.map((i) => i.cliente);
  const inteira = enquadrar(pontos, tamanho?.w ?? 400, tamanho?.h ?? 220);
  const vista = livre ?? inteira;
  const proximo = itens.find((i) => i.visita.resultado === "a_visitar");
  const nFeitos = itens.filter((i) => i.visita.resultado !== "a_visitar").length;

  return (
    <Mapa
      vista={vista}
      aoMudar={(m) => setLivre((v) => (typeof m === "function" ? m(v ?? inteira) : m))}
      aoMedir={setTamanho}
      rotulo={`Mapa da rota com ${itens.length} clientes`}
      className={className}
      // Da rota inteira, o + vai para a próxima parada; depois, para onde a pessoa arrastou
      foco={livre ? undefined : proximo?.cliente}
      controles={
        livre && (
          <BotaoMapa rotulo="Ver a rota inteira" onClick={() => setLivre(null)}>
            <Maximize2 size={16} />
          </BotaoMapa>
        )
      }
    >
      {(projetar, t) => {
        const pts = itens.map((i) => ({ ...i, ...projetar(i.cliente.lat, i.cliente.lng) }));
        const linha = (ps: typeof pts) => ps.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
        return (
          <svg width={t.w} height={t.h} className="absolute inset-0" aria-hidden>
            {/* rota inteira, pontilhada; o trecho já percorrido, cheio */}
            <polyline points={linha(pts)} fill="none" stroke="#00806F" strokeOpacity="0.6" strokeWidth="3" strokeDasharray="2 7" strokeLinecap="round" />
            <polyline points={linha(pts.slice(0, nFeitos))} fill="none" stroke="#00BCAA" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            {/* o próximo por último: fica por cima dos vizinhos */}
            {[...pts].sort((a, b) => Number(a.visita === proximo?.visita) - Number(b.visita === proximo?.visita)).map((p) => {
              const feito = p.visita.resultado !== "a_visitar";
              const ehProximo = p.visita === proximo?.visita;
              return (
                <g key={p.visita.id} transform={`translate(${p.x} ${p.y})`}>
                  {ehProximo && !reduzir && (
                    <motion.circle
                      r="14"
                      fill="#00BCAA"
                      initial={{ opacity: 0.35, scale: 1 }}
                      animate={{ opacity: 0, scale: 2.1 }}
                      transition={{ duration: 1.6, repeat: Infinity, ease: "easeOut" }}
                    />
                  )}
                  <circle
                    r={ehProximo ? 14 : 12}
                    fill={feito ? "#1B365D" : ehProximo ? "#00806F" : "#FFFFFF"}
                    stroke={feito || ehProximo ? "#FFFFFF" : "#1B365D"}
                    strokeWidth="2"
                  />
                  {feito ? (
                    <path d="M-4 0 L-1 3 L4.5 -3" fill="none" stroke="white" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                  ) : (
                    <text textAnchor="middle" dy="4" fontSize="12" fontWeight="700" fontFamily="var(--font-barlow)" fill={ehProximo ? "#FFFFFF" : "#1B365D"}>
                      {p.numero}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        );
      }}
    </Mapa>
  );
}

// Cada chevron ocupa uma caixa de 16 × 24 com folga em volta do símbolo.
const CAIXA_CHEVRON = (() => {
  const [, , w, h] = SIMBOLO_VIEWBOX.split(" ").map(Number);
  return `-24 -24 ${w + 48} ${h + 48}`;
})();

/** Progresso "3 de 10" como chevrons da marca que se preenchem. */
export function ProgressoChevrons({ feitos, total }: { feitos: number; total: number }) {
  const reduzir = useReducedMotion();
  return (
    <div className="flex h-6 items-center" role="img" aria-label={`${feitos} de ${total} visitados`}>
      {Array.from({ length: total }, (_, i) => (
        <svg key={i} width="16" height="24" viewBox={CAIXA_CHEVRON} aria-hidden>
          <CaminhoSimbolo
            direita
            initial={reduzir ? false : { fill: "#D5DAE0" }}
            animate={{ fill: i < feitos ? "#00BCAA" : "#D5DAE0" }}
            transition={{ duration: reduzir ? 0 : 0.24, delay: reduzir ? 0 : 0.2 + i * 0.06 }}
          />
        </svg>
      ))}
    </div>
  );
}
