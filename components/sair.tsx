"use client";
// Aviso ao sair sem salvar (item 3.2 da rodada de 22/12). Quem tem formulário
// preenchido se registra com useNaoSalvo; link, voltar do aparelho, fechar a
// folha e recarregar passam por aqui antes de sair.
//   - Link (Ir), X da folha, toque fora, Esc e arrastar: pedirSaida.
//   - Voltar do aparelho: uma entrada a mais no histórico segura o primeiro
//     "voltar" enquanto houver algo preenchido.
//   - Recarregar e fechar a aba: aviso padrão do navegador (beforeunload).
// Salvar e Cancelar não passam por aqui: chamam o fechar direto.
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { createContext, use, useEffect, useId, useState, useSyncExternalStore, type MouseEvent, type ReactNode } from "react";

/** Folha em que o formulário está; undefined = a tela. */
type Escopo = string | undefined;

const registro = new Map<string, Escopo>();
const ouvintes = new Set<() => void>();
let pergunta: { continuar: () => void; escopo?: Escopo; todos: boolean } | null = null;

function avisar() {
  for (const o of ouvintes) o();
}

function assinar(o: () => void) {
  ouvintes.add(o);
  return () => {
    ouvintes.delete(o);
  };
}

function temMudanca(escopo?: Escopo, todos = true) {
  return [...registro.values()].some((e) => todos || e === escopo);
}

/** Tem algo preenchido e não salvo em qualquer lugar da tela. */
export function haMudancas() {
  return registro.size > 0;
}

/**
 * Sai (roda `continuar`) na hora se não há nada preenchido; senão pergunta
 * antes. Com `escopo`, só olha os formulários daquela folha.
 */
export function pedirSaida(continuar: () => void, escopo?: { folha: string }) {
  const todos = escopo === undefined;
  if (!temMudanca(escopo?.folha, todos)) {
    continuar();
    return;
  }
  pergunta = { continuar, escopo: escopo?.folha, todos };
  avisar();
}

const ContextoFolha = createContext<string | undefined>(undefined);

/** A Folha envolve o conteúdo com isto, para o formulário saber onde está. */
export function EscopoFolha({ id, children }: { id: string; children: ReactNode }) {
  return <ContextoFolha value={id}>{children}</ContextoFolha>;
}

/** Registra este formulário como "preenchido e não salvo" enquanto `sujo`. */
export function useNaoSalvo(sujo: boolean) {
  const id = useId();
  const escopo = use(ContextoFolha);
  useEffect(() => {
    if (!sujo) return;
    registro.set(id, escopo);
    avisar();
    return () => {
      registro.delete(id);
      avisar();
    };
  }, [sujo, id, escopo]);
}

/**
 * Para formulário com muitos campos: `mexeu` vai no onChange do <form> (todo
 * campo digitado sobe até ele) e em botões que mudam valor.
 */
export function useSairSemSalvar() {
  const [sujo, setSujo] = useState(false);
  useNaoSalvo(sujo);
  const mexeu = () => setSujo(true);
  /**
   * `vigia` vai espalhado no elemento que envolve os campos: pega o que foi
   * digitado e o toque em chip, opção, passo (+ e −) e no que tiver data-mexe.
   */
  const vigia = {
    onInput: mexeu,
    onClick: (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest("[aria-pressed],[role=radio],[role=checkbox],[role=switch],[data-mexe],button[aria-label^='Menos '],button[aria-label^='Mais ']")) mexeu();
    },
  };
  return { sujo, mexeu, limpar: () => setSujo(false), vigia };
}

const MARCA = "__rekicolaSair";

/** Uma vez só, na moldura: a pergunta e as travas do navegador. */
export function AvisoSair() {
  const reduzir = useReducedMotion();
  const aberta = useSyncExternalStore(
    assinar,
    () => pergunta,
    () => null,
  );
  const sujo = useSyncExternalStore(assinar, haMudancas, () => false);

  // Recarregar e fechar a aba
  useEffect(() => {
    if (!sujo) return;
    const antes = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", antes);
    return () => window.removeEventListener("beforeunload", antes);
  }, [sujo]);

  // Voltar do aparelho: a entrada a mais (mesmo endereço, mesmo estado do
  // Next) absorve o primeiro "voltar". Se ainda há algo preenchido, a entrada
  // volta e a pergunta abre; "Sair sem salvar" refaz o voltar de verdade.
  useEffect(() => {
    if (!sujo) return;
    const marcada = () => (history.state as Record<string, unknown> | null)?.[MARCA] === true;
    const marcar = () => history.pushState({ ...(history.state as object | null), [MARCA]: true }, "", location.href);
    if (!marcada()) marcar();
    const aoVoltar = () => {
      if (!haMudancas() || marcada()) return;
      marcar();
      pergunta = { continuar: () => history.go(-2), todos: true };
      avisar();
    };
    window.addEventListener("popstate", aoVoltar);
    // A entrada a mais fica no histórico depois de salvar: tirá-la com
    // history.back() poderia correr junto com a navegação do próprio salvar.
    // Custa um "voltar" que não muda nada.
    return () => window.removeEventListener("popstate", aoVoltar);
  }, [sujo]);

  useEffect(() => {
    if (!aberta) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      ficar();
    };
    window.addEventListener("keydown", tecla, true);
    return () => window.removeEventListener("keydown", tecla, true);
  }, [aberta]);

  function ficar() {
    pergunta = null;
    avisar();
  }

  function sair() {
    const p = pergunta;
    if (!p) return;
    pergunta = null;
    // O que foi preenchido está perdido: nada mais segura a saída
    for (const [id, escopo] of registro) if (p.todos || escopo === p.escopo) registro.delete(id);
    avisar();
    p.continuar();
  }

  return (
    <AnimatePresence>
      {aberta && (
        <div className="fixed inset-0 z-[80] grid place-items-end p-4 sm:place-items-center" role="alertdialog" aria-modal="true" aria-labelledby="sair-titulo" aria-describedby="sair-texto">
          <motion.div
            className="absolute inset-0 bg-tinta/40 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={ficar}
          />
          <motion.div
            initial={reduzir ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduzir ? { opacity: 0 } : { opacity: 0, y: 24 }}
            transition={{ type: "spring", stiffness: 420, damping: 36 }}
            className="relative flex w-full max-w-[416px] flex-col gap-6 rounded-[32px] bg-white p-6 shadow-flutua"
          >
            <div>
              <h2 id="sair-titulo" className="font-titulo text-2xl font-bold text-naval">
                Sair sem salvar?
              </h2>
              <p id="sair-texto" className="mt-2 text-base text-tinta">
                O que você preencheu vai ser perdido.
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                autoFocus
                onClick={ficar}
                className="pressiona inline-flex h-14 items-center justify-center rounded-full bg-naval px-6 text-base font-semibold text-white hover:bg-naval-700"
              >
                Continuar preenchendo
              </button>
              <button
                type="button"
                onClick={sair}
                className="pressiona inline-flex h-12 items-center justify-center rounded-full px-4 text-base font-semibold text-naval hover:bg-naval/5"
              >
                Sair sem salvar
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
