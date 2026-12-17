"use client";
// Peças de estrutura do design system (hierarquia da tela):
//   CabecalhoPagina → Indicadores → Painéis com Linhas.
// Regras: respiro de 16 px no celular e 24 px no desktop; texto nunca passa
// do respiro (min-w-0 + truncate); valores e selos não encolhem; no máximo
// um botão cheio por tela.
import { ArrowLeft, Search } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Ir } from "./nav";
import { cx } from "./ui";

/** Título da tela, linha de contexto e ações à direita (no desktop). */
export function CabecalhoPagina({
  titulo,
  linha,
  voltar,
  inicio,
  acoes,
  className,
}: {
  titulo: ReactNode;
  linha?: ReactNode;
  voltar?: { href: string; rotulo: string };
  /** Avatar ou foto ao lado do título. */
  inicio?: ReactNode;
  acoes?: ReactNode;
  className?: string;
}) {
  return (
    <header
      className={cx(
        "flex flex-col gap-4 xl:min-h-16 xl:flex-row xl:items-center xl:justify-between xl:gap-8",
        className,
      )}
    >
      <div className="flex min-w-0 items-start gap-4 xl:items-center">
        {voltar && (
          <Ir
            href={voltar.href}
            sentido="volta"
            aria-label={voltar.rotulo}
            className="group pressiona grid size-12 shrink-0 place-items-center rounded-full bg-white text-naval shadow-cartao"
          >
            <ArrowLeft size={24} className="transition-transform group-hover:-translate-x-0.5" />
          </Ir>
        )}
        {inicio}
        <div className="min-w-0">
          <h1 className="line-clamp-2 font-titulo text-3xl font-bold text-naval xl:truncate">{titulo}</h1>
          {linha && <p className="truncate text-sm text-suave">{linha}</p>}
        </div>
      </div>
      {acoes && <div className="flex shrink-0 flex-wrap items-center gap-2">{acoes}</div>}
    </header>
  );
}

/**
 * Indicador do topo da tela: rótulo, número grande e uma linha de apoio.
 * Sempre branco (cor de fundo não carrega sentido); só o número fica
 * vermelho quando é alerta.
 */
export function Indicador({
  rotulo,
  valor,
  linha,
  alerta = false,
  className,
}: {
  rotulo: string;
  valor: ReactNode;
  linha?: ReactNode;
  alerta?: boolean;
  className?: string;
}) {
  return (
    <div className={cx("cartao flex min-w-0 flex-col gap-2 p-4 lg:gap-4 lg:p-6", className)}>
      <p className="flex h-6 items-center gap-2 truncate text-sm font-medium text-suave">
        {alerta && <span aria-hidden className="size-2 shrink-0 rounded-full bg-atrasado" />}
        {rotulo}
      </p>
      <div className="min-w-0">
        <div className={cx("num truncate text-3xl lg:text-4xl", alerta ? "text-atrasado" : "text-naval")}>{valor}</div>
        {linha && <p className="truncate text-sm text-suave">{linha}</p>}
      </div>
    </div>
  );
}

/** Caixa branca com título; o corpo herda o respiro. */
export function Painel({
  titulo,
  detalhe,
  acao,
  children,
  className,
  as: Tag = "section",
  soltoNoCelular = false,
}: {
  titulo?: ReactNode;
  detalhe?: ReactNode;
  acao?: ReactNode;
  children: ReactNode;
  className?: string;
  as?: "section" | "div" | "aside";
  /** No celular as linhas ficam direto no fundo, sem a caixa em volta. */
  soltoNoCelular?: boolean;
}) {
  return (
    <Tag
      className={cx(
        "flex min-w-0 flex-col gap-4 lg:cartao lg:gap-6 lg:p-6",
        !soltoNoCelular && "cartao p-4",
        className,
      )}
    >
      {(titulo || acao) && (
        <header className="flex min-h-12 flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div className="min-w-0">
            {titulo && <h2 className="truncate font-titulo text-xl font-bold text-naval">{titulo}</h2>}
            {detalhe && <p className="truncate text-sm text-suave">{detalhe}</p>}
          </div>
          {acao && <div className="flex min-w-0 items-center gap-2 xl:shrink-0">{acao}</div>}
        </header>
      )}
      {children}
    </Tag>
  );
}

/**
 * Linha de lista dentro de um Painel. `fim` fica na mesma linha (valor,
 * selo); `acoes` desce para baixo no celular e fica à direita no desktop
 * quando `acoesAoLado`.
 */
export function Linha({
  inicio,
  titulo,
  meta,
  meta2,
  fim,
  acoes,
  extra,
  destaque,
  acoesAoLado,
  duasLinhas,
  className,
}: {
  inicio?: ReactNode;
  titulo: ReactNode;
  meta?: ReactNode;
  /** Segunda linha de apoio, sempre numa linha só. */
  meta2?: ReactNode;
  fim?: ReactNode;
  acoes?: ReactNode;
  extra?: ReactNode;
  destaque?: boolean;
  acoesAoLado?: boolean;
  /** Título pode ocupar duas linhas em vez de cortar ("celular": só abaixo de 1024 px). */
  duasLinhas?: boolean | "celular";
  className?: string;
}) {
  return (
    <div
      className={cx(
        "flex min-w-0 flex-col gap-4 rounded-2xl p-4 ring-1 ring-inset",
        acoesAoLado && "xl:flex-row xl:items-center",
        destaque ? "brilho bg-white ring-transparent" : "bg-white ring-linha",
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 items-start gap-4 xl:items-center">
        {inicio && <div className="flex shrink-0">{inicio}</div>}
        <div className="min-w-0 flex-1">
          <div className={cx("text-base font-semibold text-tinta", duasLinhas === "celular" ? "line-clamp-2 xl:line-clamp-1" : duasLinhas ? "line-clamp-2" : "truncate")}>
            {titulo}
          </div>
          {meta && <div className="line-clamp-2 text-sm text-suave xl:line-clamp-1">{meta}</div>}
          {meta2 && <div className="truncate text-sm text-suave">{meta2}</div>}
        </div>
        {fim && <div className="flex shrink-0 items-center gap-2 whitespace-nowrap">{fim}</div>}
      </div>
      {extra}
      {acoes && (
        <div className={cx("flex items-center gap-2", acoesAoLado ? "xl:shrink-0" : "justify-end")}>{acoes}</div>
      )}
    </div>
  );
}

/** Ladrilho quadrado do começo da linha (número, inicial, ícone). */
export function Ladrilho({
  children,
  tom = "neutro",
  className,
}: {
  children: ReactNode;
  /** neutro = contorno; acento = a parada da vez (turquesa, como no mapa); alerta = vermelho. */
  tom?: "neutro" | "acento" | "alerta";
  className?: string;
}) {
  return (
    <span
      className={cx(
        "num grid size-12 shrink-0 place-items-center rounded-2xl text-base",
        tom === "neutro" && "bg-white text-naval ring-1 ring-inset ring-linha",
        tom === "acento" && "bg-turquesa text-white",
        tom === "alerta" && "bg-atrasado-50 text-atrasado",
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Contador pequeno do menu (pendências). */
export function Contador({ n, tom = "neutro" }: { n: number; tom?: "neutro" | "alerta" }) {
  if (n <= 0) return null;
  return (
    <span
      className={cx(
        "num grid h-6 min-w-6 place-items-center rounded-full px-2 text-xs",
        tom === "alerta" ? "bg-atrasado-50 text-atrasado" : "bg-fundo text-naval",
      )}
    >
      {n}
    </span>
  );
}

/** Campo de busca do cabeçalho (mesma altura dos botões: 48 px). */
export function Busca({
  valor,
  aoMudar,
  rotulo,
  dica,
  className,
}: {
  valor: string;
  aoMudar: (v: string) => void;
  rotulo: string;
  dica: string;
  className?: string;
}) {
  return (
    <label
      className={cx(
        "flex h-12 min-w-0 items-center gap-2 rounded-full bg-white px-4 shadow-cartao ring-turquesa transition-shadow focus-within:ring-2",
        className,
      )}
    >
      <Search size={24} className="shrink-0 text-suave" />
      <input
        value={valor}
        onChange={(e) => aoMudar(e.target.value)}
        placeholder={dica}
        aria-label={rotulo}
        className="w-full min-w-0 bg-transparent outline-none"
      />
    </label>
  );
}

/**
 * Faixa de chips que rola para o lado: sem barra de rolagem, com a borda
 * esmaecida do lado em que ainda tem conteúdo, encaixe em cada chip e
 * arraste com o mouse no desktop. No celular sangra até a borda da tela.
 */
export function FaixaRolavel({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [lados, setLados] = useState({ esq: false, dir: false });
  const arraste = useRef<{ x: number; inicio: number; moveu: boolean } | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = () =>
      setLados({ esq: el.scrollLeft > 1, dir: el.scrollLeft + el.clientWidth < el.scrollWidth - 1 });
    medir();
    el.addEventListener("scroll", medir, { passive: true });
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", medir);
      ro.disconnect();
    };
  }, []);

  const mascara = `linear-gradient(to right, ${lados.esq ? "transparent" : "#000"} 0, #000 ${lados.esq ? "32px" : "0"}, #000 calc(100% - ${lados.dir ? "48px" : "0px"}), ${lados.dir ? "transparent" : "#000"} 100%)`;

  return (
    <div
      ref={ref}
      data-sangria
      style={{ maskImage: mascara, WebkitMaskImage: mascara }}
      onPointerDown={(e) => {
        if (e.pointerType !== "mouse" || !ref.current) return;
        arraste.current = { x: e.clientX, inicio: ref.current.scrollLeft, moveu: false };
      }}
      onPointerMove={(e) => {
        const a = arraste.current;
        if (!a || !ref.current) return;
        const dx = e.clientX - a.x;
        if (Math.abs(dx) > 4) a.moveu = true;
        if (a.moveu) ref.current.scrollLeft = a.inicio - dx;
      }}
      onPointerUp={() => {
        // solta no próximo quadro para o clique de quem arrastou não marcar o chip
        setTimeout(() => (arraste.current = null), 0);
      }}
      onPointerLeave={() => (arraste.current = null)}
      onClickCapture={(e) => {
        if (arraste.current?.moveu) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      className={cx(
        "sem-barra -mx-4 flex min-w-0 flex-1 snap-x snap-proximity scroll-px-4 gap-2 overflow-x-auto px-4 [&>*]:snap-start",
        "md:mx-0 md:flex-wrap md:overflow-visible md:px-0 xl:flex-nowrap",
        lados.dir || lados.esq ? "cursor-grab active:cursor-grabbing" : undefined,
        className,
      )}
    >
      {children}
    </div>
  );
}
