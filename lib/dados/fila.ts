// R08: fila de operações ainda não gravadas no servidor.
//   o que a tela mostra = última cópia do servidor + operações da fila.
// Recusar uma operação é tirá-la da fila; buscar de novo é trocar a base.
import { redutor, type Estado, type Operacao } from "./estado";
import type { Base, Fonte } from "./fonte";

export type ItemFila = {
  op: Operacao;
  /** O servidor aceitou, mas a base local ainda é de antes dela. */
  confirmada: boolean;
};

export type Recusada = { op: Operacao; motivo: string };

export type Memoria = { base: Base; fila: ItemFila[]; recusadas: Recusada[] };

type DoAparelho = Omit<Estado, keyof Base>;

export function derivar(m: Memoria, aparelho: DoAparelho): Estado {
  const partida: Estado = { ...aparelho, ...m.base };
  const e = m.fila.reduce((s, i) => redutor(s, i.op.acao, i.op.idem), partida);
  return { ...e, ...aparelho, pendentes: contarPendentes(m) };
}

export const contarPendentes = (m: Memoria) => m.fila.filter((i) => !i.confirmada).length;

export type Sincronizador = {
  ler(): Memoria;
  enfileirar(op: Operacao): void;
  /** Envia o que falta, na ordem, e busca a base nova. Um ciclo por vez. */
  sincronizar(): Promise<"em_dia" | "sem_rede">;
};

export function criarSincronizador(
  fonte: Fonte,
  inicial: Memoria,
  aoMudar: (m: Memoria) => void = () => {},
): Sincronizador {
  let m = inicial;
  let emCurso: Promise<"em_dia" | "sem_rede"> | null = null;
  const mudar = (nova: Memoria) => {
    m = nova;
    aoMudar(m);
  };

  async function ciclo(): Promise<"em_dia" | "sem_rede"> {
    for (;;) {
      for (let item = proxima(); item; item = proxima()) {
        const { op } = item;
        const r = await fonte.enviar(op).catch(() => ({ tipo: "sem_rede" }) as const);
        if (r.tipo === "sem_rede") return "sem_rede";
        if (r.tipo === "ok") {
          mudar({ ...m, fila: m.fila.map((i) => (i.op.idem === op.idem ? { ...i, confirmada: true } : i)) });
        } else {
          mudar({
            ...m,
            fila: m.fila.filter((i) => i.op.idem !== op.idem),
            recusadas: [...m.recusadas, { op, motivo: r.motivo }],
          });
        }
      }
      // Nada é enviado durante a busca: a base que chega contém exatamente as
      // confirmadas. O que a pessoa fizer nesse meio-tempo segue na fila.
      let base: Base;
      try {
        base = await fonte.carregar();
      } catch {
        return "sem_rede";
      }
      mudar({ ...m, base, fila: m.fila.filter((i) => !i.confirmada) });
      if (!proxima()) return "em_dia";
    }
  }

  const proxima = () => m.fila.find((i) => !i.confirmada);

  return {
    ler: () => m,
    enfileirar: (op) => mudar({ ...m, fila: [...m.fila, { op, confirmada: false }] }),
    sincronizar: () => {
      emCurso ??= ciclo().finally(() => {
        emCurso = null;
      });
      return emCurso;
    },
  };
}
