"use client";
// Loja do protótipo: o estado mora no aparelho (localStorage).
// Na fase do Supabase, só este arquivo troca de implementação.
import { createContext, use, useEffect, useReducer, type ReactNode } from "react";
import { HOJE } from "./seed";
import { estadoInicial, redutor, VERSAO, type Acao, type Estado } from "./estado";
import { fotoDeExemplo } from "./seed";

const CHAVE = "rekicola:prototipo";

/** Aparelho que já tinha dados de antes das fotos ganha as de exemplo uma vez. */
function comFotosDeExemplo(e: Estado): Estado {
  if (e.fotosDeExemplo) return e;
  return {
    ...e,
    fotosDeExemplo: true,
    produtos: e.produtos.map((p) => (p.foto ? p : { ...p, foto: fotoDeExemplo(p.id) })),
  };
}

function carregar(): Estado {
  try {
    const salvo = localStorage.getItem(CHAVE);
    if (salvo) {
      const e = JSON.parse(salvo) as Estado;
      if (e.versao === VERSAO) return comFotosDeExemplo(e);
    }
  } catch {
    // dado corrompido: volta ao exemplo
  }
  return estadoInicial();
}

type Loja = { estado: Estado; agir: (a: Acao) => void; hoje: string };

const Contexto = createContext<Loja | null>(null);

/** Só renderiza no navegador (ver AppNavegador). */
export function LojaProvider({ children }: { children: ReactNode }) {
  const [estado, agir] = useReducer(redutor, undefined, carregar);

  useEffect(() => {
    try {
      localStorage.setItem(CHAVE, JSON.stringify(estado));
    } catch {
      // Aparelho sem espaço (muitas fotos): segue na memória até liberar
      console.warn("Rekicola: não coube no armazenamento do aparelho");
    }
  }, [estado]);

  return <Contexto value={{ estado, agir, hoje: HOJE }}>{children}</Contexto>;
}

export function useLoja() {
  const loja = use(Contexto);
  if (!loja) throw new Error("useLoja fora do LojaProvider");
  return loja;
}
