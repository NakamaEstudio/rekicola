"use client";
// Mapa da rota em SVG: ruas claras, rota pontilhada em turquesa e pinos
// numerados na ordem da visita. Funciona sem sinal (não baixa mapa).
// Quando houver internet garantida, o MapLibre pode substituir este fundo.
import { CaminhoSimbolo, SIMBOLO_VIEWBOX } from "../marca";
import { motion, useReducedMotion } from "motion/react";
import type { Cliente, Visita } from "@/lib/dados/tipos";

const L = 400;
const A = 220;

type ItemMapa = { visita: Visita; cliente: Cliente; numero: number };
type Ponto = ItemMapa & { x: number; y: number };

function projetar(itens: ItemMapa[]): Ponto[] {
  const lats = itens.map((i) => i.cliente.lat);
  const lngs = itens.map((i) => i.cliente.lng);
  const [minLat, maxLat] = [Math.min(...lats), Math.max(...lats)];
  const [minLng, maxLng] = [Math.min(...lngs), Math.max(...lngs)];
  const margem = 34;
  const escala = Math.min(
    (L - margem * 2) / Math.max(maxLng - minLng, 0.001),
    (A - margem * 2) / Math.max(maxLat - minLat, 0.001),
  );
  const offX = (L - (maxLng - minLng) * escala) / 2;
  const offY = (A - (maxLat - minLat) * escala) / 2;
  return itens.map((i) => ({
    ...i,
    x: offX + (i.cliente.lng - minLng) * escala,
    y: offY + (maxLat - i.cliente.lat) * escala,
  }));
}

function caminho(pts: Ponto[]) {
  if (pts.length === 0) return "";
  let d = `M${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    // curva suave: desloca o ponto de controle na perpendicular
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const cx = mx - dy * 0.18;
    const cy = my + dx * 0.18;
    d += ` Q${cx.toFixed(1)},${cy.toFixed(1)} ${b.x.toFixed(1)},${b.y.toFixed(1)}`;
  }
  return d;
}

// Ruas fixas de fundo (decorativas), no estilo claro do Dribbble.
const RUAS = [
  "M-10 40 C 80 60, 160 20, 260 50 S 380 90, 420 70",
  "M-10 120 C 90 100, 150 150, 240 130 S 360 110, 420 150",
  "M-10 190 C 70 170, 180 210, 300 185 S 400 200, 420 205",
  "M60 -10 C 70 60, 40 120, 80 230",
  "M170 -10 C 150 80, 200 140, 175 230",
  "M290 -10 C 300 60, 270 150, 310 230",
  "M360 -10 C 350 90, 380 160, 365 230",
];

export function MapaRota({
  itens,
  className = "",
}: {
  /** Na ordem em que aparecem na tela (atendidos primeiro). */
  itens: ItemMapa[];
  className?: string;
}) {
  const reduzir = useReducedMotion();
  const pts = projetar(itens);
  const proximo = pts.find((p) => p.visita.resultado === "a_visitar");
  const feitos = pts.filter((p) => p.visita.resultado !== "a_visitar");
  const ultimoFeito = feitos.at(-1);
  const trechoFeito = ultimoFeito ? pts.slice(0, pts.indexOf(ultimoFeito) + 1) : [];

  return (
    <div className={`relative overflow-hidden ${className}`}>
      <svg viewBox={`0 0 ${L} ${A}`} preserveAspectRatio="xMidYMid slice" className="block h-full w-full" role="img" aria-label={`Mapa da rota com ${pts.length} clientes`}>
        <rect width={L} height={A} fill="#ECEEF1" />
        <path d={`M${L} ${A * 0.25} C ${L * 0.86} ${A * 0.45}, ${L * 0.93} ${A * 0.75}, ${L * 0.8} ${A} L ${L} ${A} Z`} fill="#DCEFEF" />
        {RUAS.map((d) => (
          <path key={d} d={d} fill="none" stroke="#FFFFFF" strokeWidth="7" strokeLinecap="round" />
        ))}
        {RUAS.slice(0, 3).map((d) => (
          <path key={`f${d}`} d={d} fill="none" stroke="#F7F8FA" strokeWidth="2.5" />
        ))}
        {/* rota inteira, pontilhada */}
        <path d={caminho(pts)} fill="none" stroke="#00BCAA" strokeOpacity="0.45" strokeWidth="2.5" strokeDasharray="2 6" strokeLinecap="round" />
        {/* trecho já percorrido */}
        {trechoFeito.length > 1 && (
          <motion.path
            d={caminho(trechoFeito)}
            fill="none"
            stroke="#00BCAA"
            strokeWidth="3"
            strokeDasharray="7 6"
            strokeLinecap="round"
            initial={reduzir ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.6 }}
          />
        )}
        {pts.map((p) => {
          const feito = p.visita.resultado !== "a_visitar";
          const ehProximo = p === proximo;
          return (
            <g key={p.visita.id} transform={`translate(${p.x} ${p.y})`}>
              {ehProximo && !reduzir && (
                <motion.circle
                  r="12"
                  fill="#00BCAA"
                  initial={{ opacity: 0.35, scale: 1 }}
                  animate={{ opacity: 0, scale: 2.1 }}
                  transition={{ duration: 1.6, repeat: Infinity, ease: "easeOut" }}
                />
              )}
              <circle
                r={ehProximo ? 12 : 10}
                fill={feito ? "#1B365D" : ehProximo ? "#00BCAA" : "#FFFFFF"}
                stroke={feito || ehProximo ? "#FFFFFF" : "#1B365D"}
                strokeWidth="2"
              />
              {feito ? (
                <path d="M-4 0 L-1 3 L4.5 -3" fill="none" stroke="white" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              ) : (
                <text
                  textAnchor="middle"
                  dy="4"
                  fontSize="11"
                  fontWeight="700"
                  fontFamily="var(--font-barlow)"
                  fill={ehProximo ? "#FFFFFF" : "#1B365D"}
                >
                  {p.numero}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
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
