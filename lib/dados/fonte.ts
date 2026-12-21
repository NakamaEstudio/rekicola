// O que a loja precisa de um servidor. O Supabase implementa isto na fase 4;
// nos testes, uma fonte falsa.
import type { Estado, Operacao } from "./estado";

/** O que mora no servidor. O resto do Estado é do aparelho (sessão, sinal). */
export type Base = Omit<
  Estado,
  "versao" | "fotosDeExemplo" | "logado" | "perfilId" | "online" | "pendentes"
>;

export type Resposta =
  | { tipo: "ok" }
  /** O servidor recusou (permissão, código repetido): não adianta tentar de novo. */
  | { tipo: "rejeitada"; motivo: string }
  /** Não dá para saber se chegou: tentar de novo com o mesmo idem. */
  | { tipo: "sem_rede" };

export type Fonte = {
  carregar(): Promise<Base>;
  enviar(op: Operacao): Promise<Resposta>;
};
