"use client";
// Entrar: e-mail e senha. No protótipo qualquer senha com 4 ou mais
// caracteres entra (e-mails dos perfis em lib/dados/seed.ts).
// Visual: foto da oficina com tratamento nas cores da marca, logo branca com
// a tagline e o grafismo de chevrons; o formulário fica limpo ao lado.
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowRight, Eye, EyeOff, Lock, Mail } from "lucide-react";
import Image from "next/image";
import { useEffect, useState, type FormEvent } from "react";
import { useLoja } from "@/lib/dados/loja";
import { diaDeHoje, perfis, rotas } from "@/lib/dados/seed";
import type { Perfil } from "@/lib/dados/tipos";
import { Logo, Simbolo } from "../marca";
import { MENU } from "../moldura";
import { useIr } from "../nav";
import { ProgressoChevrons } from "../rota/mapa-rota";
import { cx } from "../ui";
import oficina from "@/public/login/oficina.jpg";

type Etapa = "credenciais" | "pronto";
const SUAVE = [0.2, 0.8, 0.2, 1] as const;

function saudacao() {
  const h = new Date().getHours();
  return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}

function acharPerfil(email: string) {
  const e = email.trim().toLowerCase();
  return perfis.find((p) => p.email === e);
}

export function TelaEntrar() {
  const { agir } = useLoja();
  const { trocar } = useIr();
  const reduzir = useReducedMotion();
  const [etapa, setEtapa] = useState<Etapa>("credenciais");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [verSenha, setVerSenha] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [dica, setDica] = useState(false);
  const perfil: Perfil = acharPerfil(email) ?? perfis[0];

  useEffect(() => {
    if (etapa !== "pronto") return;
    const t = setTimeout(
      () => {
        agir({ tipo: "entrar", perfilId: perfil.id });
        trocar(MENU[perfil.papel][0].href, "avanca");
      },
      reduzir ? 400 : 1800,
    );
    return () => clearTimeout(t);
  }, [etapa, agir, trocar, perfil, reduzir]);

  function entrar(e?: FormEvent) {
    e?.preventDefault();
    if (!acharPerfil(email)) return setErro("Não achamos esse e-mail. Confira e tente de novo.");
    if (senha.length < 4) return setErro("A senha precisa ter pelo menos 4 caracteres.");
    setErro(null);
    setEtapa("pronto");
  }

  const pronto = email.includes("@") && senha.length > 0;

  return (
    <div className="min-h-dvh bg-white lg:grade lg:py-8">
      <Vitrine />

      <main className="relative z-10 -mt-8 rounded-t-[32px] bg-white lg:col-span-5 lg:col-start-8 lg:mt-0 lg:flex lg:flex-col lg:rounded-none xl:col-span-4 xl:col-start-9">
        {/* No computador o formulário fica perto do meio da altura, sempre num múltiplo de 8 */}
        <div className="py-8 max-lg:grade lg:flex-1 lg:pt-[max(64px,round(down,calc(50dvh-200px),8px))] lg:pb-8">
          <motion.section
            aria-live="polite"
            initial={reduzir ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: reduzir ? 0 : 0.2, ease: SUAVE }}
            className="tudo mx-auto w-full max-w-[400px] lg:mx-0"
          >
            <AnimatePresence mode="wait" initial={false}>
              {etapa === "credenciais" && (
                <Passo key="credenciais">
                  <Titulo titulo="Entrar" sub="Use o e-mail e a senha da sua conta Rekicola." />
                  <form onSubmit={entrar} noValidate className="flex w-full flex-col gap-4">
                    <Campo icone={<Mail size={24} />} invalido={!!erro && !acharPerfil(email)}>
                      <input
                        type="email"
                        inputMode="email"
                        autoComplete="username"
                        aria-label="E-mail"
                        placeholder="seu@email.com.br"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          setErro(null);
                        }}
                        className="w-full bg-transparent text-base text-tinta outline-none placeholder:text-suave/60"
                      />
                    </Campo>
                    <Campo icone={<Lock size={24} />} invalido={!!erro && !!acharPerfil(email)}>
                      <input
                        type={verSenha ? "text" : "password"}
                        autoComplete="current-password"
                        aria-label="Senha"
                        placeholder="Senha"
                        value={senha}
                        onChange={(e) => {
                          setSenha(e.target.value);
                          setErro(null);
                        }}
                        className="w-full bg-transparent text-base text-tinta outline-none placeholder:text-suave/60"
                      />
                      <button
                        type="button"
                        onClick={() => setVerSenha((v) => !v)}
                        aria-label={verSenha ? "Esconder senha" : "Mostrar senha"}
                        className="-mr-2 grid size-10 shrink-0 place-items-center rounded-full text-suave transition-colors hover:bg-white hover:text-naval"
                      >
                        {verSenha ? <EyeOff size={24} /> : <Eye size={24} />}
                      </button>
                    </Campo>
                    <AnimatePresence initial={false}>
                      {erro && (
                        <motion.p
                          role="alert"
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 24 }}
                          exit={{ opacity: 0, height: 0 }}
                          className="overflow-hidden text-sm leading-6 text-atrasado"
                        >
                          {erro}
                        </motion.p>
                      )}
                    </AnimatePresence>
                    <div className="flex h-6 items-center justify-end">
                      <button
                        type="button"
                        onClick={() => setDica(true)}
                        className="text-sm font-medium text-naval underline-offset-4 hover:underline"
                      >
                        Esqueci a senha
                      </button>
                    </div>
                    <BotaoEscuro disabled={!pronto}>Entrar</BotaoEscuro>
                    {dica && (
                      <p className="rounded-2xl bg-white ring-1 ring-linha ring-inset px-4 py-2 text-sm text-suave">
                        No protótipo qualquer senha com 4 ou mais caracteres entra.
                      </p>
                    )}
                  </form>
                </Passo>
              )}

              {etapa === "pronto" && (
                <Passo key="pronto">
                  <Titulo
                    titulo={perfil.papel === "dono" ? `${saudacao()}, ${perfil.nome}` : `${saudacao()}!`}
                    sub={
                      perfil.papel === "dono"
                        ? `Hoje é ${rotas.find((r) => r.id === diaDeHoje.rotaId)?.nome ?? "dia de rota"} · ${diaDeHoje.visitas.length} paradas`
                        : perfil.papel === "admin"
                          ? "Abrindo o painel do mês"
                          : "Abrindo as notas para conferir"
                    }
                  />
                  <CarregandoRota total={diaDeHoje.visitas.length} />
                </Passo>
              )}
            </AnimatePresence>
          </motion.section>
        </div>

      </main>
    </div>
  );
}

/** Campo com ícone à esquerda; acende em verde no foco e em vermelho no erro. */
function Campo({
  icone,
  invalido,
  children,
}: {
  icone: React.ReactNode;
  invalido?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label
      className={cx(
        "group flex h-14 items-center gap-2 rounded-2xl bg-fundo px-4 transition-shadow focus-within:bg-white focus-within:ring-2",
        invalido ? "ring-2 ring-atrasado" : "ring-turquesa",
      )}
    >
      <span className="shrink-0 text-suave transition-colors group-focus-within:text-turquesa">{icone}</span>
      {children}
    </label>
  );
}

/**
 * A vitrine da marca: foto da oficina tratada nas cores da Rekicola,
 * logo branca com a tagline, o símbolo grande vazado e o grafismo.
 * No celular fica em cima; no computador ocupa 7 das 12 colunas.
 */
function Vitrine() {
  const reduzir = useReducedMotion();
  return (
    <section className="relative isolate h-[360px] overflow-hidden bg-naval sm:h-[440px] lg:col-span-6 lg:h-auto xl:col-span-7 lg:min-h-[calc(100dvh-64px)] lg:rounded-[32px]">
      <motion.div
        className="absolute inset-0 -z-10"
        initial={reduzir ? false : { scale: 1.08 }}
        animate={{ scale: 1 }}
        transition={{ duration: 1.8, ease: SUAVE }}
      >
        <Image
          src={oficina}
          alt=""
          fill
          priority
          sizes="(min-width: 1024px) 58vw, 100vw"
          placeholder="blur"
          className="object-cover object-[60%_40%] saturate-[0.8]"
        />
      </motion.div>
      {/* Tratamento: azul da marca por cima, mais denso embaixo para o texto */}
      <div className="absolute inset-0 -z-10 bg-naval mix-blend-multiply opacity-40" aria-hidden />
      <div
        className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgb(27_54_93/0.55)_0%,rgb(27_54_93/0.05)_35%,rgb(20_41_71/0.55)_62%,rgb(20_41_71/0.96)_100%)]"
        aria-hidden
      />
      <div
        className="absolute inset-0 -z-10 bg-[radial-gradient(60%_50%_at_90%_10%,rgb(0_188_170/0.35),transparent_70%)] mix-blend-screen"
        aria-hidden
      />

      {/* Símbolo grande vazado, saindo pela borda */}
      <div className="absolute top-1/2 -right-24 -z-10 hidden -translate-y-1/2 opacity-30 lg:block" aria-hidden>
        <Simbolo altura={640} cor="#00BCAA" contorno />
      </div>

      {/* Grafismo de chevrons da marca, esmaecendo no canto */}
      <div
        className="absolute right-0 bottom-0 -z-10 size-[384px] bg-white opacity-[0.08] lg:size-[512px] lg:opacity-[0.14]"
        style={{
          maskImage: "url(/grafismo-chevrons.svg), radial-gradient(circle at 100% 100%, #000 0%, transparent 70%)",
          maskSize: "96px 96px, 100% 100%",
          maskRepeat: "repeat, no-repeat",
          maskComposite: "intersect",
          WebkitMaskComposite: "source-in",
        }}
        aria-hidden
      />

      <div className="h-full content-between py-8 max-lg:grade lg:flex lg:flex-col lg:justify-between lg:p-12">
        <motion.div
          className="tudo"
          initial={reduzir ? false : { opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: SUAVE }}
        >
          <Logo tom="branca" tag altura={24} animado className="lg:hidden" />
          <Logo tom="branca" tag altura={32} animado className="hidden lg:block" />
        </motion.div>

        <motion.div
          className="tudo flex flex-col gap-4 pb-8 lg:max-w-[520px] lg:pb-0"
          initial={reduzir ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: reduzir ? 0 : 0.3, ease: SUAVE }}
        >
          <p className="flex items-center gap-2 text-xs font-semibold tracking-[0.16em] text-turquesa uppercase">
            <Simbolo altura={16} direita /> App de rota
          </p>
          <h2 className="font-titulo text-3xl font-bold text-balance text-white lg:text-5xl">
            Cada marcenaria da rota, na palma da mão.
          </h2>
          <p className="hidden max-w-[400px] text-base text-white/72 lg:block">
            Vendas, entregas e fiado do dia num lugar só.
          </p>
        </motion.div>
      </div>
    </section>
  );
}

function Passo({ children }: { children: React.ReactNode }) {
  const reduzir = useReducedMotion();
  return (
    <motion.div
      initial={
        reduzir ? { opacity: 0 } : { opacity: 0, x: 32, filter: "blur(4px)" }
      }
      animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
      exit={
        reduzir ? { opacity: 0 } : { opacity: 0, x: -32, filter: "blur(4px)" }
      }
      transition={{ duration: 0.32, ease: SUAVE }}
      className="flex w-full flex-col items-start gap-6"
    >
      {children}
    </motion.div>
  );
}

function Titulo({ titulo, sub }: { titulo: string; sub: string }) {
  return (
    <div className="flex w-full flex-col gap-2">
      <h1 className="font-titulo text-4xl font-bold text-naval">{titulo}</h1>
      <p className="text-base text-suave">{sub}</p>
    </div>
  );
}

function BotaoEscuro({
  children,
  disabled,
}: {
  children: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <motion.button
      type="submit"
      disabled={disabled}
      whileTap={disabled ? undefined : { scale: 0.98 }}
      className={cx(
        "group relative flex h-14 w-full items-center justify-center gap-2 overflow-hidden rounded-2xl text-base font-semibold text-white transition-[background,box-shadow,opacity] duration-300",
        "bg-[linear-gradient(180deg,#2a4a78_0%,#1b365d_48%,#142a49_100%)] shadow-[0_1px_0_rgb(255_255_255/0.24)_inset,0_8px_24px_-8px_rgb(27_54_93/0.6)]",
        "disabled:opacity-40 disabled:shadow-none",
      )}
    >
      <span className="absolute inset-y-0 -left-1/2 w-1/2 -skew-x-12 bg-white/20 opacity-0 transition-all duration-700 group-enabled:group-hover:left-full group-enabled:group-hover:opacity-100" />
      {children}
      <ArrowRight
        size={24}
        className="transition-transform duration-300 group-enabled:group-hover:translate-x-1"
      />
    </motion.button>
  );
}

/** Sucesso: as setas da rota acendem uma a uma enquanto o app abre. */
function CarregandoRota({ total }: { total: number }) {
  return (
    <div className="flex h-12 items-center justify-center rounded-full bg-white ring-1 ring-linha ring-inset px-6">
      <ProgressoChevrons feitos={total} total={total} />
    </div>
  );
}

