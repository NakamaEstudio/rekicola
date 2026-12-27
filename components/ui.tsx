"use client";
// Componentes base da direção visual (chips em tom suave, botões em pílula,
// botões redondos, bottom sheet que vira painel lateral no desktop).
import { animate, AnimatePresence, motion, useDragControls, useReducedMotion } from "motion/react";
import { ChevronDown, Info, X } from "lucide-react";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import { EscopoFolha, pedirSaida } from "./sair";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

type Variante = "principal" | "turquesa" | "contorno" | "fantasma" | "perigo";

const VARIANTES: Record<Variante, string> = {
  principal: "bg-naval text-white hover:bg-naval-700 disabled:bg-naval/30",
  turquesa: "bg-turquesa text-white hover:brightness-95 disabled:opacity-40",
  contorno: "bg-white text-naval ring-1 ring-inset ring-linha hover:bg-fundo disabled:opacity-40",
  fantasma: "text-naval hover:bg-naval/5 disabled:opacity-40",
  perigo: "bg-atrasado text-white hover:brightness-95 disabled:opacity-40",
};

export function Botao({
  variante = "principal",
  tamanho = "m",
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variante?: Variante;
  tamanho?: "p" | "m" | "g";
}) {
  return (
    <button
      type="button"
      {...props}
      className={cx(
        "pressiona inline-flex items-center justify-center gap-2 rounded-full font-semibold [&_svg]:shrink-0",
        tamanho === "p" && "h-10 px-4 text-sm",
        tamanho === "m" && "h-12 px-4 text-base",
        tamanho === "g" && "h-14 px-6 text-base",
        VARIANTES[variante],
        className,
      )}
    />
  );
}

/** Botão redondo flutuante (o par chat/ligar do Dribbble). */
export function BotaoRedondo({
  rotulo,
  cor = "claro",
  tamanho = "m",
  className,
  children,
  href,
  onClick,
}: {
  rotulo: string;
  /** claro = contorno branco (contrasta em qualquer fundo); solto = sem fundo. */
  cor?: "claro" | "solto" | "turquesa" | "naval";
  /** p = 40 px, m = 48 px. Tamanho só por aqui: o cx não resolve classes repetidas. */
  tamanho?: "p" | "m";
  className?: string;
  children: ReactNode;
  href?: string;
  onClick?: () => void;
}) {
  const classes = cx(
    "pressiona inline-grid shrink-0 place-items-center rounded-full",
    tamanho === "p" ? "size-10" : "size-12",
    cor === "claro" && "bg-white text-naval ring-1 ring-inset ring-linha hover:bg-fundo",
    cor === "solto" && "text-naval hover:bg-fundo",
    cor === "turquesa" && "bg-turquesa text-white",
    cor === "naval" && "bg-naval text-white",
    className,
  );
  if (href) {
    return (
      <a href={href} target="_blank" rel="noreferrer" aria-label={rotulo} title={rotulo} onClick={onClick} className={classes}>
        {children}
      </a>
    );
  }
  return (
    <button type="button" aria-label={rotulo} title={rotulo} onClick={onClick} className={classes}>
      {children}
    </button>
  );
}

/** Chip em pílula (filtros, formas de pagamento, períodos); selecionado em tom suave. */
export function Chip({
  ativo,
  onClick,
  children,
  disabled,
  className,
}: {
  ativo?: boolean;
  onClick?: () => void;
  children: ReactNode;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={ativo}
      disabled={disabled}
      onClick={onClick}
      className={cx(
        "pressiona inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-medium",
        ativo
          ? "bg-naval-100 font-semibold text-naval ring-1 ring-inset ring-naval/16"
          : "bg-white text-tinta ring-1 ring-inset ring-linha hover:bg-fundo",
        disabled && "opacity-35",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function Selo({
  tom,
  children,
  className,
}: {
  tom: "atrasado" | "aberto" | "ok" | "neutro" | "naval";
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cx(
        "inline-flex h-6 items-center gap-2 rounded-full px-2 text-xs font-semibold whitespace-nowrap",
        // Três sentidos só: alerta (vermelho), feito (turquesa), o resto neutro.
        tom === "atrasado" && "bg-atrasado-50 text-atrasado",
        (tom === "aberto" || tom === "neutro") && "bg-white text-tinta ring-1 ring-inset ring-linha",
        tom === "ok" && "bg-turquesa-50 text-turquesa-700",
        tom === "naval" && "bg-naval-50 text-naval",
        className,
      )}
    >
      {children}
    </span>
  );
}

/**
 * Rodapé grudado no fim da folha: o botão de ação fica sempre à vista,
 * mesmo com o conteúdo rolando. Vai como último filho do conteúdo da Folha.
 */
export function RodapeFolha({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cx(
        "sticky -bottom-6 z-10 -mx-6 -mb-6 flex flex-col gap-2 bg-white px-6 pt-4 pb-[max(24px,env(safe-area-inset-bottom))] shadow-[inset_0_1px_0_#E5E8EC]",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Bottom sheet no celular (arraste para baixo fecha); painel lateral a partir do tablet. */
export function Folha({
  aberta,
  aoFechar,
  titulo,
  children,
  rodape,
}: {
  aberta: boolean;
  aoFechar: () => void;
  titulo: string;
  children: ReactNode;
  rodape?: ReactNode;
}) {
  const id = useId();
  const reduzir = useReducedMotion();
  const controles = useDragControls();
  const largo = useLargo();
  // X, toque fora, Esc e arrastar perguntam antes se o formulário daqui foi
  // preenchido. Salvar e Cancelar chamam o aoFechar direto.
  const tentarFechar = useCallback(() => pedirSaida(aoFechar, { folha: id }), [aoFechar, id]);

  useEffect(() => {
    if (!aberta) return;
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && tentarFechar();
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [aberta, tentarFechar]);

  const fora = largo ? { x: "110%" } : { y: "100%" };
  return (
    <AnimatePresence>
      {aberta && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-labelledby={id}>
          <motion.div
            className="absolute inset-0 bg-tinta/30 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24 }}
            onClick={tentarFechar}
          />
          <motion.div
            className={cx(
              // overflow-hidden: o rodapé grudado (fundo branco, cantos retos) não passa por cima dos cantos arredondados
              "absolute inset-x-0 bottom-0 flex max-h-[92dvh] flex-col overflow-hidden rounded-t-[32px] bg-white shadow-flutua",
              "md:top-[calc(var(--faixa,0px)+16px)] md:right-4 md:bottom-4 md:left-auto md:max-h-none md:w-[416px] md:rounded-[32px]",
            )}
            initial={reduzir ? { opacity: 0 } : fora}
            animate={{ x: 0, y: 0, opacity: 1 }}
            exit={reduzir ? { opacity: 0 } : fora}
            transition={{ type: "spring", stiffness: 380, damping: 38, mass: 0.9 }}
            drag={largo || reduzir ? false : "y"}
            dragListener={false}
            dragControls={controles}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 120 || info.velocity.y > 600) tentarFechar();
            }}
          >
            <div
              className="flex h-6 shrink-0 cursor-grab touch-none items-end justify-center active:cursor-grabbing md:hidden"
              onPointerDown={(e) => controles.start(e)}
            >
              <span className="h-1 w-10 rounded-full bg-linha" />
            </div>
            <div
              className="flex touch-none items-center justify-between px-6 pt-2 pb-2 md:touch-auto md:pt-6"
              onPointerDown={(e) => !largo && controles.start(e)}
            >
              <h2 id={id} className="font-titulo text-xl font-bold text-naval">
                {titulo}
              </h2>
              <BotaoRedondo rotulo="Fechar" onClick={tentarFechar} className="hover:rotate-90">
                <X size={24} />
              </BotaoRedondo>
            </div>
            <div className="flex-1 overflow-y-auto px-6 pb-6">
              <EscopoFolha id={id}>{children}</EscopoFolha>
            </div>
            {rodape && (
              <div className="px-6 pt-4 pb-[max(16px,env(safe-area-inset-bottom))] shadow-[inset_0_1px_0_#E5E8EC]">
                {rodape}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

/** Celular = abaixo de 768 px, onde some o menu lateral e entra a barra de baixo. */
export function useCelular() {
  return !useLargo();
}

function useLargo() {
  const consulta = "(min-width: 768px)";
  const [largo, setLargo] = useState(() => window.matchMedia(consulta).matches);
  useEffect(() => {
    const m = window.matchMedia(consulta);
    // A impressão troca a largura da página por um instante. Não é troca de
    // aparelho: seguir a largura do papel remontaria a tela e perderia a folha.
    const ouvir = () => {
      if (!window.matchMedia("print").matches) setLargo(m.matches);
    };
    m.addEventListener("change", ouvir);
    return () => m.removeEventListener("change", ouvir);
  }, []);
  return largo;
}

/**
 * Número que acompanha o valor. Na montagem já mostra o valor final (a tela
 * nunca passa por "R$ 0"); só as mudanças seguintes contam, em 0,4 s.
 */
export function NumeroVivo({
  valor,
  formatar,
  className,
  duracao = 0.4,
}: {
  valor: number;
  formatar: (v: number) => string;
  className?: string;
  duracao?: number;
}) {
  const reduzir = useReducedMotion();
  const [mostrado, setMostrado] = useState(valor);
  const atual = useRef(valor);
  useEffect(() => {
    if (reduzir || atual.current === valor) {
      atual.current = valor;
      return;
    }
    const controle = animate(atual.current, valor, {
      duration: Math.min(duracao, 0.45),
      ease: [0.2, 0.8, 0.2, 1],
      onUpdate: (v) => {
        atual.current = v;
        setMostrado(v);
      },
    });
    return () => controle.stop();
  }, [valor, reduzir, duracao]);
  return (
    <span className={cx("tabular-nums", className)} aria-label={formatar(valor)}>
      {formatar(reduzir ? valor : mostrado)}
    </span>
  );
}

/**
 * Entrada em cascata para listas e blocos (16 px de subida, 40 ms entre itens).
 * O atraso vale só para a entrada: reordenar, filtrar e sair respondem na hora.
 */
export function entrada(i = 0, reduzir?: boolean | null) {
  if (reduzir) return {};
  const suave = { duration: 0.36, delay: Math.min(i, 10) * 0.04, ease: [0.2, 0.8, 0.2, 1] as const };
  return {
    initial: { opacity: 0, y: 16 },
    animate: { opacity: 1, y: 0 },
    transition: { opacity: suave, y: suave, layout: { type: "spring" as const, stiffness: 500, damping: 40 } },
  };
}

/** Saída rápida para itens de lista (sem o atraso da entrada). */
export const saida = { opacity: 0, scale: 0.96, transition: { duration: 0.18 } };

export function Rotulo({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cx("text-xs font-semibold tracking-wide text-suave uppercase", className)}>
      {children}
    </p>
  );
}

export function CampoValor({
  valor,
  aoMudar,
  rotulo,
  prefixo = "R$",
  className,
  autoFocus,
}: {
  valor: string;
  aoMudar: (v: string) => void;
  rotulo: string;
  prefixo?: string;
  className?: string;
  autoFocus?: boolean;
}) {
  const id = useId();
  return (
    <label htmlFor={id} className={cx("block", className)}>
      <span className="mb-2 block text-sm text-suave">{rotulo}</span>
      <span className="flex h-12 items-center gap-2 rounded-2xl bg-white px-4 ring-1 ring-linha ring-inset focus-within:ring-2 focus-within:ring-turquesa">
        {prefixo && <span className="text-sm text-suave">{prefixo}</span>}
        <input
          id={id}
          inputMode="decimal"
          autoFocus={autoFocus}
          value={valor}
          onChange={(e) => aoMudar(e.target.value)}
          className="num w-full bg-transparent text-lg text-tinta outline-none"
          placeholder="0,00"
        />
      </span>
    </label>
  );
}

/** Check desenhado no sucesso. */
export function CheckDesenhado({ tamanho = 72 }: { tamanho?: number }) {
  const reduzir = useReducedMotion();
  return (
    <motion.svg
      width={tamanho}
      height={tamanho}
      viewBox="0 0 72 72"
      initial={reduzir ? false : { scale: 0.6, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ duration: 0.25 }}
      aria-hidden
    >
      <circle cx="36" cy="36" r="36" fill="#00BCAA" />
      <motion.path
        d="M22 37 L32 47 L51 27"
        fill="none"
        stroke="white"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={reduzir ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.35, delay: 0.15 }}
      />
    </motion.svg>
  );
}

/**
 * Dica que abre no toque (progressive disclosure). Hover não existe no
 * celular e balão flutuante é cortado dentro da folha, então a explicação
 * abre logo abaixo, no fluxo da tela. Uso:
 *   <ComDica dica="Do total sai a taxa, o imposto e o custo.">
 *     {(botao) => <p>Lucro da venda {botao}</p>}
 *   </ComDica>
 */
export function ComDica({
  dica,
  rotulo = "Entenda",
  children,
  className,
}: {
  dica: ReactNode;
  /** Nome acessível do botão "i". */
  rotulo?: string;
  children: (botao: ReactNode) => ReactNode;
  className?: string;
}) {
  const [aberta, setAberta] = useState(false);
  const reduzir = useReducedMotion();
  const id = useId();
  const botao = (
    <button
      type="button"
      aria-label={rotulo}
      aria-expanded={aberta}
      aria-controls={id}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setAberta((a) => !a);
      }}
      className={cx(
        "pressiona -my-2 inline-grid size-8 shrink-0 place-items-center rounded-full align-middle transition-colors",
        aberta ? "bg-naval-50 text-naval" : "text-suave hover:text-naval",
      )}
    >
      <Info size={16} />
    </button>
  );
  return (
    <div className={className}>
      {children(botao)}
      <AnimatePresence initial={false}>
        {aberta && (
          <motion.div
            id={id}
            initial={reduzir ? false : { height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={reduzir ? undefined : { height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
            className="overflow-hidden"
          >
            <p className="mt-2 rounded-xl bg-naval-50 px-4 py-2 text-xs leading-5 font-normal text-naval">{dica}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Bloco recolhido: um link "Ver detalhes" que expande o conteúdo ali mesmo. */
export function Detalhes({
  rotulo = "Ver detalhes",
  rotuloAberto = "Esconder",
  children,
  className,
}: {
  rotulo?: string;
  rotuloAberto?: string;
  children: ReactNode;
  className?: string;
}) {
  const [aberto, setAberto] = useState(false);
  const reduzir = useReducedMotion();
  const id = useId();
  return (
    <div className={className}>
      <button
        type="button"
        aria-expanded={aberto}
        aria-controls={id}
        onClick={() => setAberto((a) => !a)}
        className="pressiona inline-flex h-8 items-center gap-1 text-sm font-semibold text-naval"
      >
        {aberto ? rotuloAberto : rotulo}
        <ChevronDown size={16} className={cx("transition-transform duration-200", aberto && "rotate-180")} />
      </button>
      <AnimatePresence initial={false}>
        {aberto && (
          <motion.div
            id={id}
            initial={reduzir ? false : { height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={reduzir ? undefined : { height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
            className="overflow-hidden"
          >
            <div className="pt-2">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
