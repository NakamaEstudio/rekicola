"use client";
// Loja: entrega { estado, agir, hoje } às telas. Hoje só existe a versão
// local (modo de demonstração, dados no aparelho); a do Supabase entra na
// fase 4 de docs/plano-supabase.md, com a mesma interface.
import { createContext, use, useCallback, useEffect, useReducer, type ReactNode } from "react";
import { novaOperacao, redutor, VERSAO, type Acao, type Estado, type Operacao } from "./estado";
import { completar, estadoInicial, HOJE } from "./exemplo";

const CHAVE = "rekicola:prototipo";

function carregar(): Estado {
  try {
    const salvo = localStorage.getItem(CHAVE);
    if (salvo) {
      const e = JSON.parse(salvo) as Estado;
      if (e.versao === VERSAO) return completar(e);
    }
  } catch {
    // dado corrompido: volta ao exemplo
  }
  return estadoInicial();
}

type Loja = {
  estado: Estado;
  agir: (a: Acao) => void;
  hoje: string;
  /** Só na demonstração: volta aos dados de exemplo. */
  restaurar: () => void;
};

const Contexto = createContext<Loja | null>(null);

const aplicarOperacao = (e: Estado, op: Operacao) => redutor(e, op.acao, op.idem);

/** Só renderiza no navegador (ver AppNavegador). */
export function LojaProvider({ children }: { children: ReactNode }) {
  const [estado, despachar] = useReducer(aplicarOperacao, undefined, carregar);
  // O idem nasce aqui, no toque, e não dentro do redutor (que pode rodar duas vezes)
  const agir = useCallback((a: Acao) => despachar(novaOperacao(a)), []);
  const restaurar = useCallback(() => agir({ tipo: "restaurar", estado: estadoInicial() }), [agir]);

  useEffect(() => {
    try {
      localStorage.setItem(CHAVE, JSON.stringify(estado));
    } catch {
      // Aparelho sem espaço (muitas fotos): segue na memória até liberar
      console.warn("Rekicola: não coube no armazenamento do aparelho");
    }
  }, [estado]);

  return <Contexto value={{ estado, agir, hoje: HOJE, restaurar }}>{children}</Contexto>;
}

export function useLoja() {
  const loja = use(Contexto);
  if (!loja) throw new Error("useLoja fora do LojaProvider");
  return loja;
}
