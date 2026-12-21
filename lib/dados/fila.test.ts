import { describe, expect, it } from "vitest";
import { redutor, type Acao, type Estado, type Operacao } from "./estado";
import { estadoInicial, HOJE } from "./exemplo";
import { criarSincronizador, derivar, type Memoria } from "./fila";
import type { Base, Fonte, Resposta } from "./fonte";

function separar(e: Estado) {
  const { versao, fotosDeExemplo, logado, perfilId, online, pendentes, ...base } = e;
  return { base: base as Base, aparelho: { versao, fotosDeExemplo, logado, perfilId, online, pendentes } };
}

/** Servidor de mentira: aplica com o mesmo redutor e lembra os idem já vistos. */
function servidor() {
  let e = estadoInicial();
  const vistos = new Set<string>();
  const enviados: string[] = [];
  const s = {
    enviados,
    rede: true,
    /** Aplica, mas a resposta se perde no caminho. */
    perderResposta: false,
    recusar: null as Acao["tipo"] | null,
    aoCarregar: () => {},
    get estado() {
      return e;
    },
  };
  const fonte: Fonte = {
    async carregar() {
      if (!s.rede) throw new Error("sem rede");
      const copia = structuredClone(separar(e).base);
      s.aoCarregar();
      return copia;
    },
    async enviar(op: Operacao): Promise<Resposta> {
      if (!s.rede) return { tipo: "sem_rede" };
      enviados.push(op.idem);
      if (s.recusar === op.acao.tipo) return { tipo: "rejeitada", motivo: "sem permissão" };
      if (!vistos.has(op.idem)) {
        vistos.add(op.idem);
        e = redutor(e, op.acao, op.idem);
      }
      if (s.perderResposta) {
        s.perderResposta = false;
        return { tipo: "sem_rede" };
      }
      return { tipo: "ok" };
    },
  };
  return Object.assign(s, { fonte });
}

const { base, aparelho } = separar(estadoInicial());
const memoria = (): Memoria => ({ base: structuredClone(base), fila: [], recusadas: [] });
const produto = base.produtos[0];
const entrada = (idem: string, qtd: number): Operacao => ({
  idem,
  acao: { tipo: "dar_entrada", data: HOJE, itens: [{ produtoId: produto.id, qtd, custo: produto.custo }] },
});
const categoria = (idem: string, nome: string): Operacao => ({ idem, acao: { tipo: "nova_categoria", nome } });
const estoque = (e: Pick<Estado, "produtos">) => e.produtos.find((p) => p.id === produto.id)!.estoque;

describe("fila de operações (R08)", () => {
  it("a tela vê a operação na hora, antes de qualquer envio", () => {
    const s = criarSincronizador(servidor().fonte, memoria());
    s.enfileirar(entrada("a", 5));
    const e = derivar(s.ler(), aparelho);
    expect(estoque(e)).toBe(produto.estoque + 5);
    expect(e.pendentes).toBe(1);
  });

  it("sem rede: para na primeira, guarda tudo e depois envia na ordem", async () => {
    const srv = servidor();
    srv.rede = false;
    const s = criarSincronizador(srv.fonte, memoria());
    s.enfileirar(entrada("a", 5));
    s.enfileirar(categoria("b", "Tintas"));
    s.enfileirar(entrada("c", 2));
    expect(await s.sincronizar()).toBe("sem_rede");
    expect(s.ler().fila).toHaveLength(3);
    srv.rede = true;
    expect(await s.sincronizar()).toBe("em_dia");
    expect(srv.enviados).toEqual(["a", "b", "c"]);
    expect(s.ler().fila).toHaveLength(0);
    expect(estoque(derivar(s.ler(), aparelho))).toBe(produto.estoque + 7);
  });

  it("resposta perdida: reenvia com o mesmo idem e não soma duas vezes", async () => {
    const srv = servidor();
    srv.perderResposta = true;
    const s = criarSincronizador(srv.fonte, memoria());
    s.enfileirar(entrada("a", 5));
    expect(await s.sincronizar()).toBe("sem_rede");
    expect(await s.sincronizar()).toBe("em_dia");
    expect(srv.enviados).toEqual(["a", "a"]);
    expect(estoque(srv.estado)).toBe(produto.estoque + 5);
    expect(estoque(derivar(s.ler(), aparelho))).toBe(produto.estoque + 5);
  });

  it("recusada: sai da fila, a tela volta e o motivo fica guardado", async () => {
    const srv = servidor();
    srv.recusar = "dar_entrada";
    const s = criarSincronizador(srv.fonte, memoria());
    s.enfileirar(entrada("a", 5));
    s.enfileirar(categoria("b", "Tintas"));
    expect(await s.sincronizar()).toBe("em_dia");
    const e = derivar(s.ler(), aparelho);
    expect(estoque(e)).toBe(produto.estoque);
    expect(e.categorias).toContain("Tintas");
    expect(s.ler().recusadas).toMatchObject([{ op: { idem: "a" }, motivo: "sem permissão" }]);
  });

  it("operação feita durante a busca não se perde nem conta em dobro", async () => {
    const srv = servidor();
    const vistas: number[] = [];
    const s = criarSincronizador(srv.fonte, memoria(), (m) => vistas.push(estoque(derivar(m, aparelho))));
    s.enfileirar(entrada("a", 5));
    let uma = true;
    srv.aoCarregar = () => {
      if (uma) s.enfileirar(entrada("b", 2));
      uma = false;
    };
    expect(await s.sincronizar()).toBe("em_dia");
    expect(srv.enviados).toEqual(["a", "b"]);
    // a tela nunca pisca para um valor errado
    expect([...new Set(vistas)]).toEqual([produto.estoque + 5, produto.estoque + 7]);
  });

  it("confirmada mas sem base nova: continua aparecendo e não é reenviada", async () => {
    const srv = servidor();
    const carregar = srv.fonte.carregar;
    srv.fonte.carregar = async () => {
      throw new Error("caiu");
    };
    const s = criarSincronizador(srv.fonte, memoria());
    s.enfileirar(entrada("a", 5));
    expect(await s.sincronizar()).toBe("sem_rede");
    expect(derivar(s.ler(), aparelho)).toMatchObject({ pendentes: 0 });
    expect(estoque(derivar(s.ler(), aparelho))).toBe(produto.estoque + 5);
    srv.fonte.carregar = carregar;
    await s.sincronizar();
    expect(srv.enviados).toEqual(["a"]);
    expect(estoque(derivar(s.ler(), aparelho))).toBe(produto.estoque + 5);
  });

  it("dois pedidos de sincronizar ao mesmo tempo viram um ciclo só", async () => {
    const srv = servidor();
    const s = criarSincronizador(srv.fonte, memoria());
    s.enfileirar(entrada("a", 5));
    await Promise.all([s.sincronizar(), s.sincronizar()]);
    expect(srv.enviados).toEqual(["a"]);
  });
});
