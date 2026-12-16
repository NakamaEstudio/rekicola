import { describe, expect, it } from "vitest";
import { fiadoDo } from "./consultas";
import { estadoInicial, redutor } from "./estado";
import { HOJE } from "./seed";
import type { Venda } from "./tipos";

const venda: Venda = {
  id: "v-teste",
  clienteId: "c-zimmer",
  data: HOJE,
  forma: "fiado",
  documento: "sem_nota",
  itens: [{ produtoId: "pr-57", sku: "57", nome: "Cola", qtd: 4, preco: 94.12, custo: 62 }],
  impostoOn: true,
  taxaOn: true,
  total: 376.48,
  custo: 248,
  lucro: 94,
  vencimento: "2027-01-05",
  status: "ativa",
};

describe("loja do protótipo", () => {
  it("R27: venda baixa o estoque, soma o fiado e marca a visita", () => {
    const e0 = estadoInicial();
    const e1 = redutor(e0, { tipo: "salvar_venda", venda, faltou: ["2x Cola"] });
    expect(e1.produtos.find((p) => p.id === "pr-57")?.estoque).toBe(14 - 4);
    expect(fiadoDo(e1, "c-zimmer", HOJE).saldo).toBe(376.48);
    expect(e1.dia.visitas.find((v) => v.clienteId === "c-zimmer")?.resultado).toBe("comprou");
    // R16: o que faltou vira observação
    expect(e1.observacoes.at(-1)).toMatchObject({ etiqueta: "faltou", texto: "2x Cola" });
  });

  it("R29: cancelar devolve o estoque e tira do fiado", () => {
    const e1 = redutor(estadoInicial(), { tipo: "salvar_venda", venda, faltou: [] });
    const e2 = redutor(e1, { tipo: "cancelar_venda", vendaId: "v-teste", motivo: "Lancei errado" });
    expect(e2.produtos.find((p) => p.id === "pr-57")?.estoque).toBe(14);
    expect(fiadoDo(e2, "c-zimmer", HOJE).saldo).toBe(0);
    expect(e2.vendas.find((v) => v.id === "v-teste")?.status).toBe("cancelada");
  });

  it("R08: sem sinal, os registros vão para a fila e somem ao sincronizar", () => {
    let e = redutor(estadoInicial(), { tipo: "sinal", online: false });
    e = redutor(e, { tipo: "visitado", visitaId: "vi-5" });
    e = redutor(e, { tipo: "visitado", visitaId: "vi-6" });
    expect(e.pendentes).toBe(2);
    e = redutor(e, { tipo: "sinal", online: true });
    expect(e.pendentes).toBe(0);
  });

  it("R05: cliente entra só hoje e sai sem mexer na rota", () => {
    const e1 = redutor(estadoInicial(), { tipo: "incluir_hoje", clienteId: "c-rio" });
    const nova = e1.dia.visitas.find((v) => v.clienteId === "c-rio");
    expect(nova?.foraDaRota).toBe(true);
    const e2 = redutor(e1, { tipo: "tirar_hoje", visitaId: nova!.id });
    expect(e2.dia.visitas).toHaveLength(10);
  });

  it("seed: Bom Pinho zerou em setembro e está atrasado", () => {
    const f = fiadoDo(estadoInicial(), "c-pinho", HOJE);
    expect(f.ultimoZerado).toBe("2026-09-04");
    expect(f.status).toBe("atrasado");
    expect(f.diasSemZerar).toBe(104);
  });
});
