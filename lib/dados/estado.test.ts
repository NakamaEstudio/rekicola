import { describe, expect, it } from "vitest";
import { clienteInativo, efeitoDeCancelar, fichaDo, fiadoDo, rotasAtivas, rotasNaData, situacaoDo } from "./consultas";
import { redutor as redutorComIdem, type Acao, type Estado } from "./estado";
import { estadoInicial, HOJE } from "./exemplo";
import { SEM_CATEGORIA, type Cliente, type Produto, type Rota, type Venda } from "./tipos";
import { mudarData } from "../domain/rotas";

const redutor = (e: Estado, a: Acao) => redutorComIdem(e, a, "op-1");

const venda: Venda = {
  id: "v-teste",
  clienteId: "c-zimmer",
  data: HOJE,
  forma: "fiado",
  documento: "sem_nota",
  itens: [{ produtoId: "pr-57", sku: "57", nome: "Cola", qtd: 4, preco: 94.12, custo: 62 }],
  imposto: 0,
  taxa: 0,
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

  it("R29: a tela mostra antes o que o cancelamento muda", () => {
    const e = estadoInicial();
    const comVenda = redutor(e, { tipo: "salvar_venda", venda, faltou: [] });
    const antes = fiadoDo(e, "c-zimmer", HOJE).saldo;
    expect(efeitoDeCancelar(comVenda, venda, HOJE)).toMatchObject({
      unidades: 4, credito: 0, devolver: 0, emNotaDeRecebimento: false, notaEmitida: undefined,
      saldo: { depois: antes },
    });
    // Pagou tudo e cancelou: o valor da venda vira crédito
    const total = fiadoDo(comVenda, "c-zimmer", HOJE).saldo;
    const pago = redutor(comVenda, {
      tipo: "receber",
      pagamento: { id: "pg-t", clienteId: "c-zimmer", data: HOJE, valor: total, forma: "dinheiro", documento: "nf",
        itensNF: [{ vendaId: venda.id, indice: 0, nome: "Cola", qtd: 4, valor: 376.48 }] },
    });
    expect(efeitoDeCancelar(pago, venda, HOJE)).toMatchObject({ credito: 376.48, saldo: { antes: 0, depois: 0 }, emNotaDeRecebimento: true });
    // Paga na hora e com nota já emitida
    const pix: Venda = { ...venda, id: "v-pix", forma: "pix_pj", documento: "nf" };
    const comNota = redutor(redutor(e, { tipo: "salvar_venda", venda: pix, faltou: [] }), {
      tipo: "marcar_nf", origem: "venda", origemId: "v-pix", status: "emitida", numero: "77", data: HOJE,
    });
    expect(efeitoDeCancelar(comNota, pix, HOJE)).toMatchObject({ devolver: 376.48, saldo: undefined, notaEmitida: { numero: "77" } });
  });

  it("R01/R02: a rota leva os clientes marcados; excluir guarda o histórico", () => {
    const e = estadoInicial();
    const rota: Rota = { id: "r-x", nome: "Nova", cidades: ["Tijucas"], repeticao: { cada: "semana", intervalo: 1, dias: [5], inicio: "2026-12-18" }, cor: "#000" };
    const nova = redutor(e, { tipo: "salvar_rota", rota, clienteIds: ["c-costa", "c-silva"] });
    const naRota = (x: Estado) => x.clientes.filter((c) => c.rotaId === "r-x").map((c) => c.id);
    expect(naRota(nova).sort()).toEqual(["c-costa", "c-silva"]);
    expect(naRota(redutor(nova, { tipo: "salvar_rota", rota, clienteIds: ["c-silva"] }))).toEqual(["c-silva"]);
    const sem = redutor(nova, { tipo: "excluir_rota", rotaId: "r-litoral" });
    expect(rotasAtivas(sem).some((r) => r.id === "r-litoral")).toBe(false);
    expect(sem.clientes.some((c) => c.rotaId === "r-litoral")).toBe(false);
    expect(rotasNaData(sem, HOJE, HOJE).map((r) => r.id)).toEqual(["r-litoral"]);
    expect(rotasNaData(sem, "2026-12-24", HOJE)).toEqual([]);
    expect(rotasNaData(nova, "2026-12-25", HOJE).map((r) => r.id)).toEqual(["r-x"]);
    // R03: Natal na sexta, a rota passa só esta data para o sábado
    const mudada = redutor(nova, { tipo: "mudar_data_rota", rotaId: "r-x", repeticao: mudarData(rota.repeticao, "2026-12-25", "2026-12-26", "so") });
    expect(rotasNaData(mudada, "2026-12-25", HOJE)).toEqual([]);
    expect(rotasNaData(mudada, "2026-12-26", HOJE).map((r) => r.id)).toEqual(["r-x"]);
    expect(mudada.clientes.filter((c) => c.rotaId === "r-x")).toHaveLength(2);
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

  it("R37/R38: cliente novo só com o nome entra na lista", () => {
    const novo: Cliente = {
      id: "c-novo", nome: "Marcenaria Nova", contato: "", whatsapp: "", bairro: "", cidade: "Itapema",
      lat: -27.09, lng: -48.61, ativo: true, desde: HOJE,
    };
    const e = redutor(estadoInicial(), { tipo: "novo_cliente", cliente: novo });
    expect(e.clientes.at(-1)?.nome).toBe("Marcenaria Nova");
    // id repetido não duplica
    expect(redutor(e, { tipo: "novo_cliente", cliente: novo }).clientes).toHaveLength(e.clientes.length);
  });

  it("R40: inativar tira da rota de hoje; reativar recomeça a contagem", () => {
    let e = redutor(estadoInicial(), { tipo: "inativar_cliente", clienteId: "c-viva", data: HOJE });
    expect(e.dia.visitas.some((v) => v.clienteId === "c-viva")).toBe(false);
    expect(clienteInativo(e, "c-viva", HOJE)).toBe(true);
    e = redutor(e, { tipo: "reativar_cliente", clienteId: "c-viva", data: HOJE });
    expect(clienteInativo(e, "c-viva", HOJE)).toBe(false);
    // Rio Camboriú: 5 meses sem comprar e sem fiado → inativo sozinho
    expect(situacaoDo(e, "c-rio", HOJE).inativo).toBe(true);
  });

  it("R41: chamar de volta fica na ficha", () => {
    const e = redutor(estadoInicial(), { tipo: "chamar_de_volta", clienteId: "c-leal", data: HOJE });
    expect(fichaDo(e, "c-leal", HOJE).historico.some((h) => h.tipo === "chamada")).toBe(true);
  });

  it("R42: ficha com maior saldo e conta zerada", () => {
    const f = fichaDo(estadoInicial(), "c-pinho", HOJE);
    expect(f.historico.find((h) => h.tipo === "zerou")?.data).toBe("2026-09-04");
    expect(f.maiorSaldo).toBeGreaterThan(0);
    expect(f.pedidosNoAno).toBeGreaterThan(2);
  });

  it("R44: produto novo com código repetido não entra; estoque inicial vira entrada", () => {
    const p: Produto = { id: "pr-novo", sku: "99", nome: "Cola PU", categoria: "Colas", custo: 30, margem: 0.2, minimo: 4, estoque: 6 };
    const e = redutor(estadoInicial(), { tipo: "novo_produto", produto: p, data: HOJE });
    expect(e.produtos.at(-1)?.sku).toBe("99");
    expect(e.movimentos.at(-1)).toMatchObject({ produtoId: "pr-novo", tipo: "entrada", qtd: 6 });
    const repetido = redutor(e, { tipo: "novo_produto", produto: { ...p, id: "pr-outro" }, data: HOJE });
    expect(repetido.produtos).toHaveLength(e.produtos.length);
  });

  it("R45: excluir categoria deixa os produtos sem categoria", () => {
    const e = redutor(estadoInicial(), { tipo: "excluir_categoria", nome: "Abrasivos" });
    expect(e.categorias).not.toContain("Abrasivos");
    expect(e.produtos.find((p) => p.id === "pr-60")?.categoria).toBe(SEM_CATEGORIA);
  });

  it("R47: entrada soma o estoque e o custo novo vale para tudo", () => {
    const e = redutor(estadoInicial(), {
      tipo: "dar_entrada",
      data: HOJE,
      itens: [{ produtoId: "pr-57", qtd: 10, custo: 64 }],
    });
    const p = e.produtos.find((x) => x.id === "pr-57");
    expect(p?.estoque).toBe(24);
    expect(p?.custo).toBe(64);
    expect(e.movimentos.at(-1)).toMatchObject({ tipo: "entrada", custoAntes: 62, custo: 64 });
  });

  it("R48: ajuste acerta a contagem sem virar venda", () => {
    const e0 = estadoInicial();
    const e = redutor(e0, { tipo: "ajustar_estoque", produtoId: "pr-21", contado: 57, antes: e0.produtos.find((p) => p.id === "pr-21")!.estoque, motivo: "perda", data: HOJE });
    expect(e.produtos.find((x) => x.id === "pr-21")?.estoque).toBe(57);
    expect(e.movimentos.at(-1)).toMatchObject({ tipo: "ajuste", qtd: -3, antes: 60, motivo: "perda" });
    expect(e.vendas).toHaveLength(e0.vendas.length);
  });

  it("R08: cadastro sem sinal também vai para a fila", () => {
    let e = redutor(estadoInicial(), { tipo: "sinal", online: false });
    e = redutor(e, { tipo: "nova_categoria", nome: "Vernizes" });
    expect(e.pendentes).toBe(1);
  });

  it("ids: a mesma operação aplicada duas vezes dá o mesmo resultado", () => {
    const e0 = estadoInicial();
    const pr = e0.produtos[0];
    const acoes: Acao[] = [
      { tipo: "salvar_venda", venda, faltou: ["2x Cola"] },
      { tipo: "cancelar_venda", vendaId: venda.id, motivo: "Errei" },
      { tipo: "incluir_hoje", clienteId: "c-rio" },
      { tipo: "dar_entrada", data: HOJE, itens: [{ produtoId: pr.id, qtd: 3, custo: 9 }] },
      { tipo: "ajustar_estoque", produtoId: pr.id, contado: 1, antes: 4, motivo: "perda", data: HOJE },
      { tipo: "marcar_nf", origem: "venda", origemId: "v-201", status: "emitida", data: HOJE },
    ];
    const rodar = () => acoes.reduce((e, a, i) => redutorComIdem(e, a, `op-${i}`), estadoInicial());
    expect(rodar()).toEqual(rodar());
    const ids = rodar().movimentos.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("venda reenviada não duplica nem baixa o estoque de novo", () => {
    const e1 = redutor(estadoInicial(), { tipo: "salvar_venda", venda, faltou: [] });
    expect(redutor(e1, { tipo: "salvar_venda", venda, faltou: [] })).toBe(e1);
  });

  it("R48: o ajuste vale pela diferença e preserva a entrada feita no meio", () => {
    const e0 = estadoInicial();
    const p = e0.produtos[0];
    const e1 = redutor(e0, { tipo: "dar_entrada", data: HOJE, itens: [{ produtoId: p.id, qtd: 10, custo: p.custo }] });
    const e2 = redutor(e1, { tipo: "ajustar_estoque", produtoId: p.id, contado: p.estoque + 2, antes: p.estoque, motivo: "contagem", data: HOJE });
    expect(e2.produtos[0].estoque).toBe(p.estoque + 12);
  });
});

describe("crédito do cliente (rodada de 22/12, 2.5)", () => {
  const C = "c-zimmer";
  const pagar = (e: Estado, valor: number, id = "pg-x") => {
    const saldo = fiadoDo(e, C, HOJE).saldo;
    const credito = Math.max(0, Math.round((valor - saldo) * 100) / 100);
    return redutor(e, {
      tipo: "receber",
      pagamento: { id, clienteId: C, data: HOJE, valor, credito: credito || undefined, forma: "dinheiro", documento: "sem_nota" },
    });
  };
  const aVista = (creditoUsado: number): Venda => ({
    ...venda,
    id: "v-vista",
    forma: "pix_pf",
    vencimento: undefined,
    total: 100,
    creditoUsado,
  });

  it("pagar a mais zera a conta e o resto fica de crédito", () => {
    const e0 = estadoInicial();
    const deve = fiadoDo(e0, C, HOJE).saldo;
    const e1 = pagar(e0, deve + 50);
    const f = fiadoDo(e1, C, HOJE);
    expect(f.saldo).toBe(0);
    expect(f.credito).toBe(50);
  });

  it("venda paga na hora gasta só o crédito usado; cancelar devolve", () => {
    const e0 = estadoInicial();
    const e1 = pagar(e0, fiadoDo(e0, C, HOJE).saldo + 50);
    const e2 = redutor(e1, { tipo: "salvar_venda", venda: aVista(30), faltou: [] });
    expect(fiadoDo(e2, C, HOJE).credito).toBe(20);
    expect(fiadoDo(e2, C, HOJE).saldo).toBe(0);
    const e3 = redutor(e2, { tipo: "cancelar_venda", vendaId: "v-vista", motivo: "Errei" });
    expect(fiadoDo(e3, C, HOJE).credito).toBe(50);
  });

  it("no fiado o crédito abate primeiro e só o resto vira fiado", () => {
    const e0 = estadoInicial();
    const e1 = pagar(e0, fiadoDo(e0, C, HOJE).saldo + 50);
    const e2 = redutor(e1, { tipo: "salvar_venda", venda, faltou: [] });
    const f = fiadoDo(e2, C, HOJE);
    expect(f.credito).toBe(0);
    expect(f.saldo).toBe(326.48); // 376,48 − 50,00
  });

  it("quem tem crédito não vira inativo sozinho", () => {
    const e0 = estadoInicial();
    const e1 = pagar(e0, fiadoDo(e0, C, HOJE).saldo + 50);
    expect(situacaoDo(e1, C, "2028-01-01").inativo).toBe(false);
  });

  it("produto inativo guarda a data e a edição não o reativa", () => {
    const e1 = redutor(estadoInicial(), { tipo: "inativar_produto", produtoId: "pr-57", data: HOJE });
    const p = e1.produtos.find((x) => x.id === "pr-57")!;
    expect(p.inativoEm).toBe(HOJE);
    const e2 = redutor(e1, { tipo: "editar_produto", produto: { ...p, nome: "Outro nome", inativoEm: undefined } });
    expect(e2.produtos.find((x) => x.id === "pr-57")?.inativoEm).toBe(HOJE);
    const e3 = redutor(e2, { tipo: "reativar_produto", produtoId: "pr-57" });
    expect(e3.produtos.find((x) => x.id === "pr-57")?.inativoEm).toBeUndefined();
  });
});
