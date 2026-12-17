"use client";
// Moldura do app: faixa de sinal no topo de tudo, barra inferior com
// "Vender" no centro (celular) e menu lateral (tablet e desktop).
// O perfil decide o menu e a tela inicial. Sem login, tudo leva a /entrar.
import { usePathname } from "next/navigation";
import {
  AnimatePresence,
  LayoutGroup,
  motion,
  useReducedMotion,
} from "motion/react";
import {
  Calculator,
  ChevronsUpDown,
  FileText,
  LayoutDashboard,
  LogOut,
  Package,
  Plus,
  Radar,
  RotateCcw,
  Route,
  Users,
  Wallet,
  Wifi,
  WifiOff,
  type LucideIcon,
} from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { useLoja } from "@/lib/dados/loja";
import { perfis } from "@/lib/dados/seed";
import type { Papel } from "@/lib/dados/tipos";
import { Abertura } from "./abertura";
import { Logo } from "./marca";
import { Ir, useIr } from "./nav";
import { resumoFiado } from "@/lib/dados/consultas";
import { statusEstoque } from "@/lib/domain/estoque";
import { Contador } from "./ds";
import { cx, Folha } from "./ui";

type Item = { href: string; rotulo: string; icone: LucideIcon };

export const MENU: Record<Papel, Item[]> = {
  dono: [
    { href: "/rota", rotulo: "Rota", icone: Route },
    { href: "/fiado", rotulo: "Fiado", icone: Wallet },
    { href: "/clientes", rotulo: "Clientes", icone: Users },
    { href: "/estoque", rotulo: "Estoque", icone: Package },
  ],
  admin: [
    { href: "/painel", rotulo: "Painel", icone: LayoutDashboard },
    { href: "/fiado", rotulo: "Fiado", icone: Wallet },
    { href: "/estoque", rotulo: "Estoque", icone: Package },
    { href: "/fechamento", rotulo: "Fechamento", icone: Calculator },
  ],
  contadora: [
    { href: "/nf", rotulo: "Conferir NF", icone: FileText },
    { href: "/fechamento", rotulo: "Fechamento", icone: Calculator },
  ],
};

export const NOME_PAPEL: Record<Papel, string> = {
  dono: "Renato",
  admin: "Administrativo",
  contadora: "Contadora",
};

/** Como cada perfil aparece no cartão do menu. */
const FUNCAO: Record<Papel, string> = {
  dono: "Vendedor",
  admin: "Administrativo",
  contadora: "Contadora",
};

/** Telas de foco: escondem a barra inferior no celular. */
const FOCO = ["/venda", "/fechar"];
const ALTURA_FAIXA = 40;

export function usePerfil() {
  const { estado } = useLoja();
  return perfis.find((p) => p.id === estado.perfilId) ?? perfis[0];
}

export function Moldura({ children }: { children: ReactNode }) {
  const caminho = usePathname();
  const { estado } = useLoja();
  const { trocar } = useIr();
  const perfil = usePerfil();
  const entrando = caminho.startsWith("/entrar");
  const faixa = useFaixaSinal();

  // Guarda de acesso do protótipo
  const destino = !estado.logado && !entrando ? "/entrar" : null;
  useEffect(() => {
    if (destino) trocar(destino, "volta");
  }, [destino, trocar]);

  if (destino) return <Abertura />;
  if (entrando) return <>{children}</>;

  const menu = MENU[perfil.papel];
  const foco = FOCO.some((f) => caminho.startsWith(f));

  return (
    <div
      style={
        { "--faixa": `${faixa.mostrar ? ALTURA_FAIXA : 0}px` } as CSSProperties
      }
    >
      <FaixaSinal {...faixa} />
      <div className="min-h-dvh pt-(--faixa) transition-[padding] duration-300 md:flex">
        <MenuLateral caminho={caminho} papel={perfil.papel} />
        <div className="min-w-0 flex-1">
          {!foco && <CabecalhoCelular />}
          <main
            className={cx(
              "mx-auto w-full max-w-[1280px]",
              !foco && "pb-32 md:pb-12",
            )}
          >
            {children}
          </main>
        </div>
      </div>
      {!foco && (
        <BarraInferior menu={menu} caminho={caminho} papel={perfil.papel} />
      )}
      <GradeVisivel />
    </div>
  );
}

function CabecalhoCelular() {
  const perfil = usePerfil();
  const [ajustes, setAjustes] = useState(false);
  return (
    <header className="grade items-center pt-4 md:hidden">
      <div className="col-span-2 flex items-center">
        <Logo altura={20} />
      </div>
      <button
        type="button"
        onClick={() => setAjustes(true)}
        className="pressiona col-span-2 flex h-12 items-center gap-2 justify-self-end rounded-full bg-white pr-4 pl-2 text-sm font-medium shadow-cartao"
      >
        <span className="grid size-8 place-items-center rounded-full bg-naval text-xs font-bold text-white">
          {perfil.nome.at(0)}
        </span>
        {NOME_PAPEL[perfil.papel]}
      </button>
      <Folha
        aberta={ajustes}
        aoFechar={() => setAjustes(false)}
        titulo="Protótipo"
      >
        <Ajustes aoEscolher={() => setAjustes(false)} />
      </Folha>
    </header>
  );
}

function ativo(caminho: string, href: string) {
  return caminho === href || caminho.startsWith(`${href}/`);
}

function BarraInferior({
  menu,
  caminho,
  papel,
}: {
  menu: Item[];
  caminho: string;
  papel: Papel;
}) {
  const meio = Math.ceil(menu.length / 2);
  const comVender = papel === "dono";
  const lados = comVender
    ? [menu.slice(0, meio), menu.slice(meio)]
    : [menu, []];
  const reduzir = useReducedMotion();
  const ref = useRef<HTMLElement>(null);
  useToqueDuranteTransicao(ref);
  return (
    <motion.nav
      ref={ref}
      aria-label="Menu principal"
      initial={reduzir ? false : { y: 96 }}
      animate={{ y: 0 }}
      transition={{ type: "spring", stiffness: 420, damping: 36 }}
      style={{ viewTransitionName: "barra-inferior", gridTemplateColumns: `repeat(${menu.length + (comVender ? 1 : 0)}, minmax(0, 1fr))` }}
      className="nao-imprime fixed inset-x-0 bottom-0 z-40 grid rounded-t-[32px] bg-white/95 px-2 pt-2 pb-[max(8px,env(safe-area-inset-bottom))] shadow-[0_-8px_32px_rgb(15_27_45/0.08)] ring-1 ring-linha backdrop-blur-xl md:hidden"
    >
      <LayoutGroup id="barra">
        {lados[0].map((i) => (
          <Aba key={i.href} item={i} ativa={ativo(caminho, i.href)} />
        ))}
        {comVender && <BotaoVender />}
        {lados[1].map((i) => (
          <Aba key={i.href} item={i} ativa={ativo(caminho, i.href)} />
        ))}
      </LayoutGroup>
    </motion.nav>
  );
}

function BotaoVender() {
  return (
    <Ir
      href="/venda"
      sentido="avanca"
      aria-label="Vender"
      className="group pressiona -mt-8 grid size-16 place-items-center justify-self-center rounded-full bg-naval text-white shadow-flutua ring-4 ring-white"
    >
      <span className="flex flex-col items-center">
        <Plus
          size={24}
          strokeWidth={2.5}
          className="transition-transform duration-300 group-hover:rotate-90"
        />
        <span className="text-xs leading-4 font-semibold">Vender</span>
      </span>
    </Ir>
  );
}

function Aba({ item, ativa }: { item: Item; ativa: boolean }) {
  const Icone = item.icone;
  return (
    <Ir
      href={item.href}
      sentido="aba"
      aria-current={ativa ? "page" : undefined}
      className={cx(
        "pressiona flex h-16 min-w-0 flex-col items-center justify-center text-xs font-medium transition-colors",
        ativa ? "text-naval" : "text-suave",
      )}
    >
      <span className="relative grid h-8 w-12 place-items-center">
        {ativa && (
          <motion.span
            layoutId="aba-ativa"
            className="absolute inset-0 rounded-full bg-turquesa-50"
            transition={{ type: "spring", stiffness: 500, damping: 38 }}
          />
        )}
        <motion.span
          className={cx("relative", ativa && "text-turquesa-700")}
          animate={ativa ? { scale: [1, 1.2, 1] } : { scale: 1 }}
          transition={{ duration: 0.32 }}
        >
          <Icone size={24} strokeWidth={ativa ? 2.4 : 2} />
        </motion.span>
      </span>
      <span className="max-w-full truncate leading-4">{item.rotulo}</span>
    </Ir>
  );
}

/** C4: fica no menu lateral; no celular entra pela tela de Clientes (a barra não tem lugar). */
const RADAR: Item = { href: "/radar", rotulo: "Radar de ideias", icone: Radar };

/** Grupos do menu lateral (desktop), como na referência: rótulo + itens. */
const GRUPOS: Record<Papel, { titulo: string; itens: Item[] }[]> = {
  dono: [
    {
      titulo: "Dia",
      itens: [MENU.dono[0], { href: "/venda", rotulo: "Vender", icone: Plus }],
    },
    { titulo: "Cadastros", itens: [...MENU.dono.slice(1), RADAR] },
  ],
  admin: [
    { titulo: "Mês", itens: [MENU.admin[0], MENU.admin[3]] },
    { titulo: "Cadastros", itens: [MENU.admin[1], MENU.admin[2], RADAR] },
  ],
  contadora: [{ titulo: "Conferência", itens: MENU.contadora }],
};

/** Pendências que aparecem como contador no menu. */
function usePendencias(): Record<
  string,
  { n: number; tom: "neutro" | "alerta" }
> {
  const { estado, hoje } = useLoja();
  const faltam = estado.dia.visitas.filter(
    (v) => v.resultado === "a_visitar",
  ).length;
  const atrasados = resumoFiado(estado, hoje).linhas.filter(
    (l) => l.fiado.status === "atrasado",
  ).length;
  const repor = estado.produtos.filter(
    (p) => statusEstoque(p.estoque, p.minimo) === "repor",
  ).length;
  return {
    "/rota": { n: estado.dia.fechado ? 0 : faltam, tom: "neutro" },
    "/fiado": { n: atrasados, tom: "alerta" },
    "/estoque": { n: repor, tom: "alerta" },
  };
}

function MenuLateral({ caminho, papel }: { caminho: string; papel: Papel }) {
  const ref = useRef<HTMLElement>(null);
  useToqueDuranteTransicao(ref);
  const perfil = usePerfil();
  const pendencias = usePendencias();
  const [ajustes, setAjustes] = useState(false);
  return (
    <>
      <aside
        ref={ref}
        style={{ viewTransitionName: "menu-lateral" }}
        className="nao-imprime sticky top-(--faixa) hidden h-[calc(100dvh-var(--faixa))] w-64 shrink-0 flex-col gap-8 overflow-y-auto bg-white p-6 shadow-[inset_-1px_0_0_#E5E8EC] transition-[top,height] duration-300 md:flex"
      >
        <div className="flex flex-col gap-2 px-4 pt-2">
          <Logo altura={24} />
          <p className="text-xs text-suave">App de rota</p>
        </div>
        <nav aria-label="Menu principal" className="flex flex-col gap-6">
          <LayoutGroup id="lateral">
            {GRUPOS[papel].map((g) => (
              <div key={g.titulo} className="flex flex-col gap-2">
                <p className="px-4 text-xs leading-4 font-semibold text-suave">
                  {g.titulo}
                </p>
                {g.itens.map((i) => {
                  const Icone = i.icone;
                  const a = ativo(caminho, i.href);
                  const p = pendencias[i.href];
                  return (
                    <Ir
                      key={i.href}
                      href={i.href}
                      sentido={i.href === "/venda" ? "avanca" : "aba"}
                      aria-current={a ? "page" : undefined}
                      className={cx(
                        "group relative flex h-12 items-center gap-4 rounded-full px-4 text-base font-medium transition-colors",
                        a ? "text-white" : "text-tinta hover:bg-fundo",
                      )}
                    >
                      {a && (
                        <motion.span
                          layoutId="menu-ativo"
                          className="absolute inset-0 rounded-full bg-naval"
                          transition={{
                            type: "spring",
                            stiffness: 500,
                            damping: 40,
                          }}
                        />
                      )}
                      <Icone
                        size={24}
                        className={cx(
                          "relative shrink-0",
                          a ? "text-turquesa" : "text-suave",
                        )}
                      />
                      <span className="relative min-w-0 flex-1 truncate">
                        {i.rotulo}
                      </span>
                      {p && !a && (
                        <span className="relative">
                          <Contador n={p.n} tom={p.tom} />
                        </span>
                      )}
                    </Ir>
                  );
                })}
              </div>
            ))}
          </LayoutGroup>
        </nav>
        <button
          type="button"
          onClick={() => setAjustes(true)}
          className="pressiona mt-auto flex h-16 shrink-0 items-center gap-4 rounded-2xl bg-white ring-1 ring-linha ring-inset px-4 text-left hover:bg-linha/60"
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-naval text-sm font-bold text-white">
            {perfil.nome.at(0)}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold text-tinta">
              {perfil.nome}
            </span>
            <span className="block truncate text-xs text-suave">
              {FUNCAO[perfil.papel]}
            </span>
          </span>
          <ChevronsUpDown size={16} className="shrink-0 text-suave" />
        </button>
      </aside>
      {/* Fora do aside: ele é grudado e tem nome de transição, o que prenderia a folha embaixo do conteúdo */}
      <Folha
        aberta={ajustes}
        aoFechar={() => setAjustes(false)}
        titulo="Protótipo"
      >
        <Ajustes aoEscolher={() => setAjustes(false)} />
      </Folha>
    </>
  );
}

/** Perfil, sinal, dados de exemplo e sair (só no protótipo). */
function Ajustes({ aoEscolher }: { aoEscolher?: () => void }) {
  const { estado, agir } = useLoja();
  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="mb-2 text-xs font-semibold text-suave">Ver como</p>
        <div className="flex flex-col gap-2">
          {perfis.map((p) => (
            <Ir
              key={p.id}
              href={MENU[p.papel][0].href}
              sentido="aba"
              onClick={() => {
                agir({ tipo: "perfil", perfilId: p.id });
                aoEscolher?.();
              }}
              className={cx(
                "pressiona flex h-10 items-center gap-2 rounded-full px-2 text-sm font-medium",
                estado.perfilId === p.id
                  ? "bg-white ring-1 ring-linha ring-inset text-naval"
                  : "text-suave hover:bg-fundo/60",
              )}
            >
              <span
                className={cx(
                  "grid size-8 place-items-center rounded-full text-xs font-bold transition-colors",
                  estado.perfilId === p.id
                    ? "bg-naval text-white"
                    : "bg-linha text-suave",
                )}
              >
                {p.nome.at(0)}
              </span>
              {NOME_PAPEL[p.papel]}
            </Ir>
          ))}
        </div>
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => agir({ tipo: "sinal", online: !estado.online })}
          className={cx(
            "pressiona flex h-10 min-w-0 flex-1 items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold whitespace-nowrap",
            estado.online ? "bg-white ring-1 ring-linha ring-inset text-naval" : "bg-naval text-white",
          )}
          title="Simular o celular sem sinal"
        >
          {estado.online ? <Wifi size={16} /> : <WifiOff size={16} />}
          {estado.online ? "Com sinal" : "Sem sinal"}
        </button>
        <button
          type="button"
          onClick={() => agir({ tipo: "restaurar" })}
          className="pressiona grid size-10 place-items-center rounded-full bg-white ring-1 ring-linha ring-inset text-suave hover:-rotate-90"
          title="Voltar aos dados de exemplo"
          aria-label="Voltar aos dados de exemplo"
        >
          <RotateCcw size={16} />
        </button>
        <button
          type="button"
          onClick={() => {
            aoEscolher?.();
            agir({ tipo: "sair" });
          }}
          className="pressiona grid size-10 place-items-center rounded-full bg-white ring-1 ring-linha ring-inset text-suave hover:text-atrasado"
          title="Sair"
          aria-label="Sair"
        >
          <LogOut size={16} />
        </button>
      </div>
    </div>
  );
}

/**
 * Durante a transição de tela, a barra e o menu ficam parados por cima de
 * tudo e o navegador não entrega o toque a eles: o toque cairia no que está
 * por trás. Aqui ele é recuperado pela posição e vai para o link certo.
 */
function useToqueDuranteTransicao(ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    function aoTocar(e: MouseEvent) {
      const area = ref.current;
      if (!e.isTrusted || !area || area.contains(e.target as Node)) return;
      // Folha aberta por cima da barra: o toque é dela, não da barra
      if ((e.target as Element | null)?.closest?.('[role="dialog"]')) return;
      const alvo = [...area.querySelectorAll<HTMLElement>("a, button")].find(
        (el) => {
          const r = el.getBoundingClientRect();
          return (
            r.width > 0 &&
            e.clientX >= r.left &&
            e.clientX <= r.right &&
            e.clientY >= r.top &&
            e.clientY <= r.bottom
          );
        },
      );
      if (!alvo) return;
      e.preventDefault();
      e.stopPropagation();
      alvo.click();
    }
    document.addEventListener("click", aoTocar, true);
    return () => document.removeEventListener("click", aoTocar, true);
  }, [ref]);
}

type Faixa = {
  mostrar: boolean;
  online: boolean;
  sincronizou: number | null;
  pendentes: number;
};

/** R08: estado da faixa de sinal (sem sinal / sincronizado). */
function useFaixaSinal(): Faixa {
  const { estado } = useLoja();
  const [sincronizou, setSincronizou] = useState<number | null>(null);
  const anterior = useRef(estado);

  useEffect(() => {
    const era = anterior.current;
    anterior.current = estado;
    if (!era.online && estado.online && era.pendentes > 0) {
      setSincronizou(era.pendentes);
      const t = setTimeout(() => setSincronizou(null), 2800);
      return () => clearTimeout(t);
    }
  }, [estado]);

  return {
    mostrar: !estado.online || sincronizou !== null,
    online: estado.online,
    sincronizou,
    pendentes: estado.pendentes,
  };
}

/** Faixa no topo de tudo, por cima do menu lateral e das folhas. */
function FaixaSinal({ mostrar, online, sincronizou, pendentes }: Faixa) {
  return (
    <AnimatePresence initial={false}>
      {mostrar && (
        <motion.div
          key="faixa"
          role="status"
          initial={{ y: -ALTURA_FAIXA }}
          animate={{ y: 0 }}
          exit={{ y: -ALTURA_FAIXA }}
          transition={{ duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }}
          style={{ viewTransitionName: "faixa-sinal" }}
          className={cx(
            "nao-imprime fixed inset-x-0 top-0 z-[60] flex h-10 items-center justify-center overflow-hidden px-4 text-sm font-medium text-white transition-colors duration-300",
            online ? "bg-turquesa" : "bg-naval",
          )}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={online ? "on" : `off-${pendentes}`}
              initial={{ y: 16, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -16, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="flex items-center gap-2"
            >
              {online ? (
                <>
                  <Wifi size={16} /> Sincronizado · {sincronizou}{" "}
                  {sincronizou === 1
                    ? "registro enviado"
                    : "registros enviados"}
                </>
              ) : (
                <>
                  <WifiOff size={16} /> Sem sinal ·{" "}
                  {pendentes === 0
                    ? "nada pendente"
                    : `${pendentes} ${pendentes === 1 ? "registro guardado" : "registros guardados"} no aparelho`}
                </>
              )}
            </motion.span>
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Sobreposição da grade (?grade=1 ou Shift+G) para conferir o alinhamento. */
function GradeVisivel() {
  const [ver, setVer] = useState(() =>
    new URLSearchParams(window.location.search).has("grade"),
  );
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (
        e.shiftKey &&
        e.key.toLowerCase() === "g" &&
        !(e.target instanceof HTMLInputElement)
      )
        setVer((v) => !v);
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, []);
  if (!ver) return null;
  return (
    <div
      data-sem-grade
      className="pointer-events-none fixed inset-0 z-[70] md:pl-64"
      aria-hidden
    >
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            "linear-gradient(to bottom, rgb(214 69 69 / 0.12) 1px, transparent 1px)",
          backgroundSize: "100% 8px",
        }}
      />
      <div className="grade mx-auto h-full max-w-[1280px]">
        {Array.from({ length: 12 }, (_, i) => (
          <div
            key={i}
            className={cx("h-full bg-turquesa/10", i >= 4 && "hidden lg:block")}
          />
        ))}
      </div>
    </div>
  );
}
