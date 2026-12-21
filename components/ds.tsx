"use client";
// Peças de estrutura do design system (hierarquia da tela):
//   CabecalhoPagina → Indicadores → Painéis com Linhas.
// Regras: respiro de 16 px no celular e 24 px no desktop; texto nunca passa
// do respiro (min-w-0 + truncate); valores e selos não encolhem; no máximo
// um botão cheio por tela.
import { ArrowLeft, Search } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Ir } from "./nav";
import { ComDica, cx } from "./ui";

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
  dica,
  className,
}: {
  rotulo: string;
  valor: ReactNode;
  linha?: ReactNode;
  alerta?: boolean;
  /** Como o número é calculado: abre no toque do "i" ao lado do rótulo. */
  dica?: ReactNode;
  className?: string;
}) {
  const corpo = (botao?: ReactNode) => (
    <>
      <div className="flex h-6 min-w-0 items-center gap-1">
        <p className="flex min-w-0 items-center gap-2 truncate text-sm font-medium text-suave">
          {alerta && <span aria-hidden className="size-2 shrink-0 rounded-full bg-atrasado" />}
          <span className="truncate">{rotulo}</span>
        </p>
        {botao}
      </div>
      <div className="mt-2 min-w-0 lg:mt-4">
        {/* Cartão estreito (2 por linha em 360 px): número um passo menor para não cortar "R$ 34.612" */}
        <div className={cx("num truncate text-2xl @[10rem]:text-3xl lg:text-4xl", alerta ? "text-atrasado" : "text-naval")}>{valor}</div>
        {linha && <p className="truncate text-sm text-suave">{linha}</p>}
      </div>
    </>
  );
  const caixa = cx("cartao @container flex min-w-0 flex-col p-4 lg:p-6", className);
  if (!dica) return <div className={caixa}>{corpo()}</div>;
  return (
    <ComDica dica={dica} rotulo={`Como se calcula: ${rotulo}`} className={caixa}>
      {corpo}
    </ComDica>
  );
}

/** Caixa branca com título, para resumo, gráfico ou dados. Lista de itens usa PainelLista. */
export function Painel({
  titulo,
  detalhe,
  acao,
  children,
  className,
  as: Tag = "section",
  dica,
}: {
  titulo?: ReactNode;
  detalhe?: ReactNode;
  /** Explicação curta que abre no toque do "i" ao lado do título. */
  dica?: ReactNode;
  acao?: ReactNode;
  children: ReactNode;
  className?: string;
  as?: "section" | "div" | "aside";
}) {
  return (
    <Tag className={cx("cartao flex min-w-0 flex-col gap-4 p-4 lg:gap-6 lg:p-6", className)}>
      {(titulo || acao) && (
        <header className="flex min-h-12 flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          {dica ? (
            <ComDica dica={dica} rotulo={typeof titulo === "string" ? `Entenda: ${titulo}` : "Entenda"} className="min-w-0">
              {(botao) => <TituloPainel titulo={titulo} detalhe={detalhe} botao={botao} />}
            </ComDica>
          ) : (
            <TituloPainel titulo={titulo} detalhe={detalhe} />
          )}
          {acao && <div className="flex min-w-0 items-center gap-2 xl:shrink-0">{acao}</div>}
        </header>
      )}
      {children}
    </Tag>
  );
}

/**
 * Padrão das listas: dentro da caixa só os itens. Os filtros (ou o título,
 * quando não há filtros) ficam acima, fora dela. Com filtros, o chip ativo
 * já diz qual é a lista, então o título fica só para leitor de tela.
 */
export function PainelLista({
  titulo,
  filtros,
  acao,
  children,
  sempreCaixa = false,
  tituloOculto = false,
}: {
  titulo: string;
  filtros?: ReactNode;
  acao?: ReactNode;
  children: ReactNode;
  /** Itens separados por linha precisam da caixa também no celular. */
  sempreCaixa?: boolean;
  /** O título da tela já diz qual é a lista. */
  tituloOculto?: boolean;
}) {
  return (
    <section className="flex min-w-0 flex-col gap-4">
      {filtros || tituloOculto ? (
        <>
          <h2 className="sr-only">{titulo}</h2>
          {filtros}
        </>
      ) : (
        <header className="flex min-h-10 min-w-0 items-center justify-between gap-4">
          <h2 className="min-w-0 truncate font-titulo text-xl font-bold text-naval">{titulo}</h2>
          {acao && <div className="shrink-0">{acao}</div>}
        </header>
      )}
      <div className={cx("flex min-w-0 flex-col gap-4 lg:cartao lg:p-6", sempreCaixa && "cartao p-4")}>{children}</div>
    </section>
  );
}

function TituloPainel({ titulo, detalhe, botao }: { titulo?: ReactNode; detalhe?: ReactNode; botao?: ReactNode }) {
  return (
    <div className="min-w-0">
      {titulo && (
        <div className="flex min-w-0 items-center gap-1">
          <h2 className="truncate font-titulo text-xl font-bold text-naval">{titulo}</h2>
          {botao}
        </div>
      )}
      {detalhe && <p className="truncate text-sm text-suave">{detalhe}</p>}
    </div>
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
        // Sem nada para rolar, um tremor do mouse no clique não pode virar arraste
        if (e.pointerType !== "mouse" || !ref.current || !(lados.esq || lados.dir)) return;
        arraste.current = { x: e.clientX, inicio: ref.current.scrollLeft, moveu: false };
      }}
      onPointerMove={(e) => {
        const a = arraste.current;
        if (!a || !ref.current) return;
        const dx = e.clientX - a.x;
        if (Math.abs(dx) > 10) a.moveu = true;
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
