"use client";
// Navegação com sentido: cada link diz se troca de aba, avança ou volta,
// e a tela anima de acordo (ver ::view-transition no globals.css).
import Link from "next/link";
import { useRouter } from "next/navigation";
import { haMudancas, pedirSaida } from "./sair";
import {
  addTransitionType,
  startTransition,
  useMemo,
  ViewTransition,
  type ComponentProps,
  type ReactNode,
} from "react";

export type Sentido = "aba" | "avanca" | "volta";

const TIPO: Record<Sentido, string> = {
  aba: "nav-tab",
  avanca: "nav-forward",
  volta: "nav-back",
};

export function tiposDe(sentido: Sentido) {
  return [TIPO[sentido]];
}

/**
 * Link com transição de tela. Se há formulário preenchido e não salvo
 * (components/sair.tsx), pergunta antes de sair.
 */
export function Ir({
  sentido = "avanca",
  onNavigate,
  ...props
}: ComponentProps<typeof Link> & { sentido?: Sentido }) {
  const router = useRouter();
  return (
    <Link
      {...props}
      transitionTypes={tiposDe(sentido)}
      onNavigate={(e) => {
        onNavigate?.(e);
        if (!haMudancas() || typeof props.href !== "string") return;
        const href = props.href;
        e.preventDefault();
        pedirSaida(() =>
          props.replace
            ? router.replace(href, { transitionTypes: tiposDe(sentido) })
            : router.push(href, { transitionTypes: tiposDe(sentido) }),
        );
      }}
    />
  );
}

/** router.push / replace com transição de tela. */
export function useIr() {
  const router = useRouter();
  return useMemo(
    () => ({
      ir: (href: string, sentido: Sentido = "avanca") => router.push(href, { transitionTypes: tiposDe(sentido) }),
      trocar: (href: string, sentido: Sentido = "avanca") =>
        router.replace(href, { transitionTypes: tiposDe(sentido) }),
    }),
    [router],
  );
}

/** Troca de etapa dentro da mesma tela, com a mesma animação de navegação. */
export function mudarEtapa(sentido: Sentido, mudar: () => void) {
  startTransition(() => {
    addTransitionType(TIPO[sentido]);
    mudar();
  });
}

const ANIMA = {
  "nav-tab": "nav-tab",
  "nav-forward": "nav-forward",
  "nav-back": "nav-back",
  default: "none",
};

/**
 * Envolve cada tela (no page.tsx, nunca no layout). Com `chave`, a troca de
 * conteúdo dentro da mesma rota também anima (ex.: escolher o cliente).
 */
export function Tela({ children, chave }: { children: ReactNode; chave?: string }) {
  return (
    <ViewTransition key={chave} enter={ANIMA} exit={ANIMA} default="none">
      {children}
    </ViewTransition>
  );
}
