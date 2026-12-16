"use client";

// Marca oficial da Rekicola (desenhos em ./marca-desenhos.ts, vindos do SVG
// da pasta "01. Logomarca"). Cores da marca: azul #1B365D e verde #00BCAA.
import { motion, useReducedMotion } from "motion/react";
import { LOGO, LOGO_COM_TAG, SIMBOLO } from "./marca-desenhos";

const AZUL = "#1B365D";
const VERDE = "#00BCAA";
const [, , SIMBOLO_L, SIMBOLO_A] = SIMBOLO.viewBox.split(" ").map(Number);

/**
 * Logo REKICOLA. `altura` é a altura das letras em px (a tagline, quando
 * pedida, soma cerca de 50% abaixo). `animado` faz a chevron do K entrar.
 */
export function Logo({
  altura = 24,
  tom = "azul",
  tag = false,
  animado = false,
  className = "",
}: {
  altura?: number;
  tom?: "azul" | "branca";
  tag?: boolean;
  animado?: boolean;
  className?: string;
}) {
  const reduzir = useReducedMotion();
  const desenho = tag ? LOGO_COM_TAG : LOGO;
  const [, , w, h] = desenho.viewBox.split(" ").map(Number);
  // As letras ocupam 49,134 unidades de altura nas duas versões.
  const escala = altura / 49.134;
  const mexe = animado && !reduzir;
  return (
    <svg
      role="img"
      aria-label="Rekicola"
      width={w * escala}
      height={h * escala}
      viewBox={desenho.viewBox}
      className={`block shrink-0 ${className}`}
    >
      <g fill={tom === "branca" ? "#fff" : AZUL}>
        {desenho.letras.map((d) => (
          <path key={d.slice(0, 32)} d={d} />
        ))}
        {tag && LOGO_COM_TAG.tag.map((d) => <path key={d.slice(0, 32)} d={d} />)}
      </g>
      <motion.path
        d={desenho.chevron}
        fill={VERDE}
        initial={mexe ? { opacity: 0, x: 24 } : false}
        animate={{ opacity: 1, x: 0 }}
        transition={{ type: "spring", stiffness: 260, damping: 18, delay: 0.25 }}
      />
    </svg>
  );
}

/**
 * Símbolo da marca (a chevron do K). No original aponta para a esquerda;
 * `direita` espelha, como nos grafismos da marca (progresso, comemoração).
 */
export function Simbolo({
  altura = 24,
  cor = VERDE,
  contorno = false,
  direita = false,
  className = "",
}: {
  altura?: number;
  cor?: string;
  contorno?: boolean;
  direita?: boolean;
  className?: string;
}) {
  return (
    <svg
      width={(SIMBOLO_L / SIMBOLO_A) * altura}
      height={altura}
      viewBox={SIMBOLO.viewBox}
      overflow="visible"
      className={`block shrink-0 ${className}`}
      aria-hidden
    >
      <CaminhoSimbolo direita={direita} fill={contorno ? "none" : cor} stroke={contorno ? cor : undefined} />
    </svg>
  );
}

/** O caminho do símbolo, para usar dentro de outro <svg> com viewBox do símbolo. */
export function CaminhoSimbolo({
  direita = false,
  ...resto
}: { direita?: boolean } & React.ComponentProps<typeof motion.path>) {
  return (
    <motion.path
      d={SIMBOLO.d}
      transform={direita ? `matrix(-1 0 0 1 ${SIMBOLO_L} 0)` : undefined}
      strokeWidth={2}
      vectorEffect="non-scaling-stroke"
      {...resto}
    />
  );
}

export const SIMBOLO_VIEWBOX = SIMBOLO.viewBox;

/** Avatar provisório do Renato (o personagem da marca entra aqui). */
export function AvatarRenato({ tamanho = 56 }: { tamanho?: number }) {
  return (
    <span
      className="inline-grid shrink-0 place-items-center rounded-full bg-naval font-titulo font-bold text-white"
      style={{ width: tamanho, height: tamanho, fontSize: tamanho * 0.42, lineHeight: `${tamanho}px` }}
      aria-hidden
    >
      R
    </span>
  );
}
