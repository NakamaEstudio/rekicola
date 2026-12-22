// Roda as migrations num Postgres embutido (PGlite), com um "auth" de mentira
// igual ao do Supabase, e confere duas coisas:
//   1. cada ação dá no banco o mesmo resultado que dá no app (redutor);
//   2. quem não pode ler ou gravar, não lê nem grava.
import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { GRAVAM, redutor, type Acao, type Estado } from "../lib/dados/estado";
import { estadoInicial } from "../lib/dados/exemplo";
import type { Base } from "../lib/dados/fonte";
import { DESGASTE_CARRO } from "../lib/domain/rota";
import type { Venda } from "../lib/dados/tipos";

const HOJE = "2026-12-17";
const DIA = `dia-${HOJE}`;
const A = { dono: uid(1), admin: uid(2), contadora: uid(3) };
const B = { dono: uid(4) };
/** Empresa gêmea: os mesmos ids da Rekicola, em toda tabela. */
const G = { dono: uid(5) };
const SEM_PERFIL = uid(9);
const demo = estadoInicial();

function uid(n: number) {
  return `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

let db: PGlite;
let n = 100;

/** Executa como um usuário logado (ou anon), do jeito que a API do Supabase faz. */
async function como<T = Record<string, unknown>>(quem: string | null, sql: string, args: unknown[] = []) {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(quem ? { sub: quem } : {})]);
    await tx.exec(`set local role ${quem ? "authenticated" : "anon"}`);
    return (await tx.query<T>(sql, args)).rows;
  });
}
const aplicar = (quem: string | null, acao: unknown, idem = uid(n++), dia: string | null = DIA) =>
  como(quem, "select public.aplicar($1, $2, $3)", [idem, JSON.stringify(acao), dia]).then(() => idem);
const estado = async (quem: string) =>
  (await como<{ e: Base }>(quem, "select public.estado_inicial($1) e", [HOJE]))[0].e;

async function novoBanco() {
  db = new PGlite();
  await db.exec(`
    create role anon nologin; create role authenticated nologin;
    grant usage on schema public to anon, authenticated;
    -- padrão do Supabase: tudo o que nasce em public vem liberado
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant all on functions to anon, authenticated;
    alter default privileges in schema public grant all on sequences to anon, authenticated;
    create schema auth; grant usage on schema auth to anon, authenticated;
    create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);
    create function auth.uid() returns uuid language sql stable as
      $$ select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$;`);
  const pasta = new URL("./migrations/", import.meta.url);
  for (const f of readdirSync(pasta).sort()) await db.exec(readFileSync(new URL(f, pasta), "utf8"));
  await db.exec(readFileSync(new URL("./empresa-rekicola.sql", import.meta.url), "utf8"));
  await db.exec(`insert into public.empresas (id, nome) values ('${uid(50)}', 'Outra');
    insert into public.convites (empresa_id, id, nome, email, papel, data)
      values ('${uid(50)}', 'cv', 'Outro dono', 'outra@example.com', 'dono', current_date);
    insert into public.empresas (id, nome) values ('${uid(51)}', 'Gêmea');
    insert into public.convites (empresa_id, id, nome, email, papel, data)
      values ('${uid(51)}', 'cv', 'Dono gêmeo', 'gemea@example.com', 'dono', current_date);`);
  const contas: [string, string][] = [
    [A.dono, "troque-DONO@example.com"],
    [A.admin, "TROQUE-admin@example.com"],
    [A.contadora, "TROQUE-contadora@example.com"],
    [B.dono, "outra@example.com"],
    [G.dono, "gemea@example.com"],
    [SEM_PERFIL, "estranho@example.com"],
  ];
  for (const [id, email] of contas) await db.query("insert into auth.users values ($1, $2, now())", [id, email]);
  for (const dono of [A.dono, G.dono])
    for (const r of demo.rotas) await db.query(
      "insert into public.rotas (empresa_id, id, nome, cidades, repete, inicio, cor) select empresa_id, $2, $3, $4, $5, $6, $7 from public.perfis where id = $1",
      [dono, r.id, r.nome, r.cidades, r.repeticao.tipo, r.repeticao.inicio, r.cor],
    );
}

/** Ordem das listas e "false" x ausente não importam para o app. */
function normal(x: unknown): unknown {
  if (Array.isArray(x)) {
    const l = x.map(normal);
    return l.every((i) => i && typeof i === "object" && "id" in i)
      ? l.sort((a, b) => String((a as { id: string }).id).localeCompare(String((b as { id: string }).id)))
      : l;
  }
  if (x && typeof x === "object")
    return Object.fromEntries(
      Object.entries(x)
        .filter(([, v]) => v !== undefined && v !== false && !(Array.isArray(v) && v.length === 0))
        .map(([k, v]) => [k, normal(v)])
        .sort(([a], [b]) => String(a).localeCompare(String(b))),
    );
  return x;
}

const p1 = demo.produtos[0];
const p2 = demo.produtos[1];
const [c1, c2, c3, c4] = demo.clientes.filter((c) => c.ativo && c.rotaId === "r-litoral");
const fora = demo.clientes.find((c) => c.ativo && c.rotaId !== "r-litoral")!;
const venda = (id: string, clienteId: string, extra: Partial<Venda> = {}): Venda => ({
  id, clienteId, data: HOJE, hora: "10:20", forma: "fiado", documento: "nf",
  itens: [
    { produtoId: p1.id, sku: p1.sku, nome: p1.nome, qtd: 2, preco: 94.12, custo: 62 },
    { nome: "Item fora da lista", qtd: 1.5, preco: 10, custo: 0 },
    { produtoId: p1.id, sku: p1.sku, nome: p1.nome, qtd: 1, preco: 90, custo: 62 },
    { produtoId: p2.id, sku: p2.sku, nome: p2.nome, qtd: 4, preco: 5.5, custo: 3.1 },
  ],
  desconto: { tipo: "pct", valor: 5 }, imposto: 28.22, taxa: 0, total: 310.4, custo: 198.4, lucro: 70.12,
  vencimento: "2027-01-05", status: "ativa", obsContadora: "CNPJ da obra", ocultarUnitarios: true,
  entrega: { tipo: "ninguem", ondeDeixou: "Galpão" }, ...extra,
});

describe("banco do Supabase", () => {
  beforeAll(novoBanco, 60_000);

  it("convite vira perfil com o papel certo; sem convite não há perfil", async () => {
    const e = await estado(A.dono);
    expect(e.perfis.map((p) => [p.id, p.papel])).toEqual(
      expect.arrayContaining([[A.dono, "dono"], [A.admin, "admin"], [A.contadora, "contadora"]]),
    );
    expect(e.perfis).toHaveLength(3);
    await expect(aplicar(SEM_PERFIL, { tipo: "nova_categoria", nome: "X" })).rejects.toThrow("Sem acesso");
  });

  it("e-mail não confirmado não ganha perfil até confirmar", async () => {
    await db.exec(`insert into public.convites (empresa_id, id, nome, email, papel, data) values ('${uid(50)}', 'cv2', 'Novo', 'novo@example.com', 'admin', current_date)`);
    await db.query("insert into auth.users values ($1, 'novo@example.com', null)", [uid(8)]);
    const conta = async () => (await db.query("select 1 from public.perfis where id = $1", [uid(8)])).rows.length;
    expect(await conta()).toBe(0);
    await db.query("update auth.users set email_confirmed_at = now() where id = $1", [uid(8)]);
    expect(await conta()).toBe(1);
  });

  it("todas as ações: o banco chega ao mesmo estado que o app", async () => {
    const inicio = await estado(A.dono);
    // O dia nasce no banco; no app ele entra no redutor na fase 4
    for (const cliente of demo.clientes.filter((c) => c.ativo)) await aplicar(A.dono, { tipo: "novo_cliente", cliente });
    await aplicar(A.dono, { tipo: "abrir_dia", data: HOJE, rotaId: "r-litoral", clienteIds: [c1.id, c2.id, c3.id, c4.id] }, uid(n++), null);
    const aberto = await estado(A.dono);
    let e = {
      ...demo, ...inicio, clientes: demo.clientes.filter((c) => c.ativo), dia: aberto.dia,
    } as Estado;
    expect(e.dia.visitas.map((v) => v.clienteId)).toEqual([c1.id, c2.id, c3.id, c4.id]);

    const vis = (clienteId: string) => `vi-${DIA}-${clienteId}`;
    const nfItem = { vendaId: "v-1", indice: 0, sku: p1.sku, nome: p1.nome, qtd: 2, valor: 178.83 };
    const acoes: Acao[] = [
      ...demo.fornecedores.map((fornecedor) => ({ tipo: "novo_fornecedor", fornecedor }) as const),
      { tipo: "nova_categoria", nome: " Tintas " },
      { tipo: "nova_categoria", nome: "tintas" },
      ...demo.produtos.map((produto) => ({ tipo: "novo_produto", produto, data: HOJE }) as const),
      { tipo: "editar_produto", produto: { ...p2, nome: "Nome novo", estoque: 9999, categoria: "Outra coisa", custo: 7.77 } },
      { tipo: "visitado", visitaId: vis(c2.id) },
      { tipo: "desfazer_visita", visitaId: vis(c2.id) },
      { tipo: "visitado", visitaId: vis(c3.id) },
      { tipo: "incluir_hoje", clienteId: fora.id },
      { tipo: "incluir_hoje", clienteId: fora.id },
      { tipo: "reordenar", ids: [vis(fora.id), vis(c4.id), vis(c2.id)] },
      { tipo: "salvar_rota", rota: { id: "r-nova", nome: "Costa", cidades: ["Itapema", "Bombinhas"], repeticao: { tipo: "mensal", inicio: "2026-12-31" }, cor: "#123456" }, clienteIds: [c2.id, fora.id] },
      { tipo: "salvar_rota", rota: { ...demo.rotas[0], nome: "Litoral" }, clienteIds: [c1.id, c2.id] }, // tira c3 e c4, puxa c2 da nova
      { tipo: "excluir_rota", rotaId: "r-nova" },
      { tipo: "excluir_rota", rotaId: "r-litoral" }, // a do dia aberto
      { tipo: "salvar_rota", rota: demo.rotas[0], clienteIds: [c1.id, c2.id, c3.id, c4.id] },
      { tipo: "salvar_venda", venda: venda("v-1", c1.id), faltou: ["2x Cola", "1x Lixa"] },
      { tipo: "salvar_venda", venda: venda("v-1", c1.id), faltou: ["2x Cola"] },
      { tipo: "desfazer_visita", visitaId: vis(c1.id) }, // com venda, não desfaz
      { tipo: "salvar_venda", venda: venda("v-2", c1.id, { forma: "pix_pj", documento: "cupom", vencimento: undefined, desconto: undefined, entrega: undefined }), faltou: [] },
      { tipo: "cancelar_venda", vendaId: "v-2", motivo: "Errei" },
      { tipo: "salvar_venda", venda: venda("v-4", c1.id, { forma: "boleto", documento: "nf", vencimento: undefined, taxa: 46.56 }), faltou: [] },
      { tipo: "receber", pagamento: { id: "pg-0", clienteId: c1.id, data: HOJE, valor: 30, forma: "boleto", documento: "nf" } },
      { tipo: "salvar_venda", venda: venda("v-3", demo.clientes.filter((c) => c.ativo).at(-1)!.id), faltou: [] },
      { tipo: "cancelar_venda", vendaId: "v-3", motivo: "Desistiu" },
      { tipo: "cancelar_venda", vendaId: "v-3", motivo: "De novo" },
      { tipo: "receber", pagamento: { id: "pg-1", clienteId: c1.id, data: HOJE, valor: 200, forma: "pix_pj", documento: "nf", itensNF: [nfItem], obsContadora: "Obra" } },
      { tipo: "receber", pagamento: { id: "pg-2", clienteId: c1.id, data: HOJE, valor: 50.4, forma: "cartao", documento: "cupom", nfJaEmitida: true } },
      { tipo: "marcar_nf", origem: "venda", origemId: "v-1", status: "emitida", numero: " 0012 ", documento: "nf", data: HOJE },
      { tipo: "marcar_nf", origem: "venda", origemId: "v-1", status: "dispensada", numero: "9", documento: "nf", data: HOJE },
      { tipo: "marcar_nf", origem: "pagamento", origemId: "pg-1", status: "emitida", data: HOJE },
      { tipo: "marcar_nf", origem: "pagamento", origemId: "pg-2", status: "emitida", data: HOJE },
      { tipo: "desfazer_nf", origem: "pagamento", origemId: "pg-2" },
      { tipo: "observar", observacao: { id: "ob-1", clienteId: c2.id, etiqueta: "preco", texto: "Paga menos", data: HOJE, pagaHoje: 9.5 } },
      { tipo: "observar", observacao: { id: "ob-2", clienteId: c2.id, etiqueta: "geral", texto: "Ligar", data: HOJE } },
      { tipo: "resolver_obs", id: "ob-2" },
      { tipo: "dar_entrada", data: HOJE, fornecedorId: demo.fornecedores[0].id, itens: [{ produtoId: p1.id, qtd: 12, custo: 60.5 }, { produtoId: p2.id, qtd: 0, custo: 1 }, { produtoId: "nao-existe", qtd: 3, custo: 1 }] },
      { tipo: "ajustar_estoque", produtoId: p2.id, contado: 3, antes: 5, motivo: "perda", nota: "Molhou", data: HOJE },
      { tipo: "ajustar_estoque", produtoId: p2.id, contado: 3, antes: 3, motivo: "contagem", data: HOJE },
      { tipo: "excluir_categoria", nome: p1.categoria },
      { tipo: "editar_cliente", cliente: { ...c2, nome: "Nome novo", obs: "Paga com cheque", rotaId: undefined, endereco: { cep: "88220-000", uf: "SC" } } },
      { tipo: "chamar_de_volta", clienteId: c2.id, data: HOJE },
      { tipo: "chamar_de_volta", clienteId: c2.id, data: HOJE },
      { tipo: "inativar_cliente", clienteId: c4.id, data: HOJE },
      { tipo: "inativar_cliente", clienteId: c3.id, data: HOJE },
      { tipo: "reativar_cliente", clienteId: c3.id, data: HOJE },
      { tipo: "tirar_hoje", visitaId: vis(fora.id) },
      { tipo: "tirar_hoje", visitaId: vis(c2.id) },
      { tipo: "fechar_dia", custos: { gasolina: 80.5, almoco: 30, outros: 12, outrosDescricao: "Pedágio" } },
      { tipo: "reabrir_dia" },
      { tipo: "fechar_dia", custos: { gasolina: 90, almoco: 30, outros: 0 } },
      { tipo: "salvar_config", config: { empresa: { nome: "Rekicola", cnpj: "1", whatsapp: "2" }, contador: { nome: "Ana", whatsapp: "3" } } },
      { tipo: "salvar_config", config: { taxa: 0.1275 } },
      { tipo: "convidar", convite: { id: "cv-x", nome: "Ana", email: "ana@example.com", whatsapp: "4", papel: "contadora", data: HOJE } },
      { tipo: "convidar", convite: { id: "cv-y", nome: "Bia", email: "bia@example.com", whatsapp: "", papel: "admin", data: HOJE } },
      { tipo: "tirar_convite", id: "cv-y" },
      { tipo: "passo_inicio", passo: "clientes", pronto: true },
      { tipo: "importar_arquivo", arquivo: "caderno.xlsx", data: HOJE },
    ];
    // Ação nova no app sem caso aqui: o teste quebra
    // A gêmea tem um dia com mais visitas e uma venda a mais para o último cliente
    const ativos = demo.clientes.filter((c) => c.ativo);
    const ultimo = ativos.at(-1)!;
    for (const cliente of ativos) await aplicar(G.dono, { tipo: "novo_cliente", cliente });
    const noDia = ativos.filter((c) => c !== fora && c !== ultimo).map((c) => c.id);
    await aplicar(G.dono, { tipo: "abrir_dia", data: HOJE, rotaId: "r-litoral", clienteIds: noDia }, uid(n++), null);
    const avulsa = venda("v-g", ultimo.id, { itens: [{ nome: "Avulso", qtd: 1, preco: 1, custo: 1 }] });
    await aplicar(G.dono, { tipo: "salvar_venda", venda: avulsa, faltou: [] });

    const testadas = new Set<string>([...acoes.map((a) => a.tipo), "novo_cliente"]);
    expect([...GRAVAM].filter((t) => !testadas.has(t))).toEqual([]);

    for (const [i, a] of acoes.entries()) {
      const idem = uid(1000 + i);
      const antesA = await estado(A.dono);
      await aplicar(G.dono, a, idem);
      expect(await estado(A.dono), `${i} ${a.tipo} da gêmea mexeu aqui`).toEqual(antesA);
      const antesG = await estado(G.dono);
      e = redutor(e, a, idem);
      await aplicar(A.dono, a, idem);
      // reenvio da mesma operação não muda nada
      await aplicar(A.dono, a, idem);
      expect(await estado(G.dono), `${i} ${a.tipo} mexeu na gêmea`).toEqual(antesG);
      const doBanco = await estado(A.dono);
      for (const k of Object.keys(doBanco) as (keyof Base)[]) {
        expect(normal(doBanco[k]), `${i} ${a.tipo} → ${k}`).toEqual(normal(e[k]));
      }
    }
    expect(e.diasFechados[0].desgaste).toBe(DESGASTE_CARRO);

    // Dia fechado aqui e aberto na gêmea: inativar não mexe no dia fechado
    await aplicar(G.dono, { tipo: "reabrir_dia" });
    const visitas = (await estado(A.dono)).dia?.visitas;
    expect(visitas?.find((v) => v.clienteId === c2.id)?.resultado).toBe("a_visitar");
    await aplicar(A.dono, { tipo: "inativar_cliente", clienteId: c2.id, data: HOJE });
    expect((await estado(A.dono)).dia?.visitas).toEqual(visitas);
    await aplicar(A.dono, { tipo: "reativar_cliente", clienteId: c2.id, data: HOJE });
  }, 60_000);

  it("item que já está em outra nota não derruba o recebimento", async () => {
    const item = { vendaId: "v-1", indice: 0, nome: "x", qtd: 2, valor: 1 };
    await aplicar(A.admin, { tipo: "receber", pagamento: { id: "pg-3", clienteId: c1.id, data: HOJE, valor: 10, forma: "pix_pj", documento: "nf", itensNF: [item] } });
    const pg = (await estado(A.admin)).pagamentos.find((p) => p.id === "pg-3");
    expect(pg).toMatchObject({ valor: 10 });
    expect(pg?.itensNF).toBeUndefined();
  });

  it("erro no meio desfaz tudo, inclusive o registro do idem", async () => {
    const antes = await estado(A.dono);
    const ruim = venda("v-ruim", c1.id);
    ruim.itens.push({ produtoId: "nao-existe", nome: "x", qtd: 1, preco: 1, custo: 1 });
    const idem = uid(n++);
    await expect(aplicar(A.dono, { tipo: "salvar_venda", venda: ruim, faltou: [] }, idem)).rejects.toThrow();
    expect(await estado(A.dono)).toEqual(antes);
    expect((await db.query("select 1 from public.operacoes where idem = $1", [idem])).rows).toHaveLength(0);
  });

  it("código de produto repetido é recusado com motivo legível", async () => {
    await expect(aplicar(A.dono, { tipo: "novo_produto", data: HOJE, produto: { ...p1, id: "pr-novo" } })).rejects.toThrow("Já existe produto com o código");
    // Código usado só em outra empresa não atrapalha
    const novo = (id: string) => ({ tipo: "novo_produto", data: HOJE, produto: { ...p1, fornecedorId: undefined, id, sku: "SO-LA" } });
    await aplicar(G.dono, novo("pr-g"));
    await aplicar(A.dono, novo("pr-a"));
    expect((await estado(A.dono)).produtos.some((p) => p.id === "pr-a")).toBe(true);
  });

  it("ação do dia sem dia aberto é recusada, não engolida", async () => {
    const acoes = [{ tipo: "fechar_dia", custos: { gasolina: 1, almoco: 1, outros: 1 } }, { tipo: "reabrir_dia" }, { tipo: "reordenar", ids: [] }];
    for (const a of acoes)
      for (const dia of [null, "dia-que-nao-existe"]) await expect(aplicar(A.dono, a, uid(n++), dia), a.tipo).rejects.toThrow("Dia não encontrado");
  });

  it("dia que já começou não troca de rota; dia parado troca", async () => {
    const abrir = (rotaId: string, data: string) => aplicar(A.dono, { tipo: "abrir_dia", data, rotaId, clienteIds: [c1.id] }, uid(n++), null);
    await expect(abrir("r-tijucas", HOJE)).rejects.toThrow("já começou");
    // A gêmea já começou o mesmo dia; isso não trava o daqui
    await aplicar(G.dono, { tipo: "abrir_dia", data: "2026-12-18", rotaId: "r-litoral", clienteIds: [c1.id] }, uid(n++), null);
    await aplicar(G.dono, { tipo: "visitado", visitaId: `vi-dia-2026-12-18-${c1.id}` });
    await abrir("r-tijucas", "2026-12-18");
    await abrir("r-palhoca", "2026-12-18");
    const r = await db.query("select d.rota_id from public.dias_rota d join public.perfis f using (empresa_id) where f.id = $1 and d.data = '2026-12-18'", [A.dono]);
    expect(r.rows).toEqual([{ rota_id: "r-palhoca" }]);
  });

  describe("permissões", () => {
    it("contadora só marca e desmarca NF", async () => {
      await aplicar(A.contadora, { tipo: "marcar_nf", origem: "venda", origemId: "v-1", status: "emitida", documento: "nf", data: HOJE });
      await aplicar(A.contadora, { tipo: "desfazer_nf", origem: "venda", origemId: "v-1" });
      for (const tipo of [...GRAVAM, "abrir_dia"]) {
        if (tipo === "marcar_nf" || tipo === "desfazer_nf") continue;
        await expect(aplicar(A.contadora, { tipo }), tipo).rejects.toThrow("Sem permissão");
      }
      expect((await estado(A.contadora)).config.convites).toEqual([]);
    });

    it("sem login não chama nada nem lê nada", async () => {
      await expect(aplicar(null, { tipo: "reabrir_dia" })).rejects.toThrow("permission denied");
      await expect(como(null, "select public.estado_inicial('2026-12-17')")).rejects.toThrow("permission denied");
      await expect(como(null, "select * from public.clientes")).rejects.toThrow("permission denied");
    });

    it("nenhuma tabela aceita escrita direta, e todas têm RLS", async () => {
      const { rows } = await db.query<{ t: string; rls: boolean }>(
        "select relname t, relrowsecurity rls from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'");
      expect(rows.length).toBeGreaterThanOrEqual(18);
      expect(rows.filter((r) => !r.rls)).toEqual([]);
      for (const { t } of rows) {
        await expect(como(A.dono, `delete from public.${t}`), t).rejects.toThrow("permission denied");
        await expect(como(A.dono, `insert into public.${t} default values`), t).rejects.toThrow("permission denied");
        await expect(como(A.dono, `truncate public.${t} cascade`), t).rejects.toThrow("permission denied");
        const upd = t === "perfis" ? "papel = 'dono'" : null;
        if (upd) await expect(como(A.contadora, `update public.${t} set ${upd}`)).rejects.toThrow("permission denied");
      }
      await expect(como(A.dono, "select * from public.operacoes")).rejects.toThrow("permission denied");
    });

    it("outra empresa não vê nem altera nada daqui, nem com os mesmos ids", async () => {
      const antes = await estado(A.dono);
      const deB = await estado(B.dono);
      expect([deB.clientes, deB.vendas, deB.produtos, deB.movimentos, deB.rotas]).toEqual([[], [], [], [], []]);
      expect(deB.config.empresa.nome).toBe("Outra");
      const alvos: unknown[] = [
        { tipo: "cancelar_venda", vendaId: "v-1", motivo: "x" },
        { tipo: "ajustar_estoque", produtoId: p1.id, contado: 1, antes: 9, motivo: "perda", data: HOJE },
        { tipo: "dar_entrada", data: HOJE, itens: [{ produtoId: p1.id, qtd: 5, custo: 1 }] },
        { tipo: "editar_cliente", cliente: { ...c1, nome: "Invadido" } },
        { tipo: "editar_produto", produto: { ...p1, fornecedorId: undefined, nome: "Invadido" } },
        { tipo: "inativar_cliente", clienteId: c1.id, data: HOJE },
        { tipo: "reativar_cliente", clienteId: c4.id, data: HOJE },
        { tipo: "chamar_de_volta", clienteId: c1.id, data: "2026-12-01" },
        { tipo: "resolver_obs", id: "ob-1" },
        { tipo: "excluir_rota", rotaId: "r-litoral" },
        { tipo: "salvar_rota", rota: { ...demo.rotas[2], nome: "Invadida" }, clienteIds: [c1.id] },
        { tipo: "excluir_categoria", nome: "Outra coisa" },
        { tipo: "desfazer_nf", origem: "pagamento", origemId: "pg-1" },
        { tipo: "reabrir_dia" },
        { tipo: "fechar_dia", custos: { gasolina: 1, almoco: 1, outros: 1 } },
        { tipo: "visitado", visitaId: `vi-${DIA}-${c2.id}` },
        { tipo: "desfazer_visita", visitaId: `vi-${DIA}-${c3.id}` },
        { tipo: "tirar_hoje", visitaId: `vi-${DIA}-${c2.id}` },
        { tipo: "reordenar", ids: [`vi-${DIA}-${c3.id}`] },
        { tipo: "tirar_convite", id: "cv-x" },
        { tipo: "salvar_config", config: { empresa: { nome: "Outra 2" }, contador: {} } },
        { tipo: "passo_inicio", passo: "estoque", pronto: true },
        { tipo: "importar_arquivo", arquivo: "b.xlsx", data: HOJE },
        { tipo: "novo_cliente", cliente: { ...c1, rotaId: undefined, nome: "Mesmo id" } },
      ];
      // B ainda não tem dia aberto: as ações do dia são recusadas
      const recusadas: string[] = [];
      for (const a of alvos)
        await aplicar(B.dono, a).catch((e: Error) => {
          if (e.message !== "Dia não encontrado") throw e;
          recusadas.push((a as Acao).tipo);
        });
      expect(recusadas).toEqual(["reabrir_dia", "fechar_dia", "reordenar"]);
      // Apontar para dado da outra empresa é recusado pela chave
      await expect(aplicar(B.dono, { tipo: "marcar_nf", origem: "venda", origemId: "v-1", status: "emitida", data: HOJE })).rejects.toThrow("não encontrado");
      await expect(aplicar(B.dono, { tipo: "marcar_nf", origem: "pagamento", origemId: "pg-1", status: "emitida", data: HOJE })).rejects.toThrow("não encontrado");
      await expect(aplicar(B.dono, { tipo: "salvar_venda", venda: venda("v-b", c2.id), faltou: [] }, uid(n++), null)).rejects.toThrow("foreign key");
      await expect(aplicar(B.dono, { tipo: "incluir_hoje", clienteId: c1.id })).rejects.toThrow("foreign key");
      expect(await estado(A.dono)).toEqual(antes);

      // Pior caso: a outra empresa tem registros com exatamente os mesmos ids
      await db.exec(`insert into public.rotas (empresa_id, id, nome, repete, inicio) values ('${uid(50)}', 'r-litoral', 'Gêmea', 'semanal', '2026-02-05')`);
      const semRota = { ...c2, rotaId: undefined };
      const gemeas: unknown[] = [
        { tipo: "novo_cliente", cliente: semRota },
        { tipo: "novo_cliente", cliente: { ...c3, rotaId: undefined } },
        { tipo: "novo_cliente", cliente: { ...c4, rotaId: undefined } },
        ...[p1, p2].map((p) => ({ tipo: "novo_produto", produto: { ...p, fornecedorId: undefined }, data: HOJE })),
        { tipo: "abrir_dia", data: HOJE, rotaId: "r-litoral", clienteIds: [c1.id, c2.id, c3.id] },
        { tipo: "salvar_venda", venda: venda("v-1", c1.id), faltou: ["x"] },
        { tipo: "receber", pagamento: { id: "pg-1", clienteId: c1.id, data: HOJE, valor: 1, forma: "pix_pj", documento: "nf", itensNF: [{ vendaId: "v-1", indice: 0, nome: "x", qtd: 1, valor: 1 }] } },
        { tipo: "marcar_nf", origem: "pagamento", origemId: "pg-1", status: "dispensada", data: HOJE },
        { tipo: "observar", observacao: { id: "ob-1", clienteId: c1.id, etiqueta: "geral", texto: "x", data: HOJE } },
        { tipo: "nova_categoria", nome: "Outra coisa" },
        { tipo: "convidar", convite: { id: "cv-x", nome: "x", email: "x@example.com", papel: "admin", data: HOJE } },
      ];
      for (const a of [...gemeas, ...alvos]) await aplicar(B.dono, a);
      expect((await estado(B.dono)).vendas).toMatchObject([{ id: "v-1", status: "cancelada" }]);
      expect(await estado(A.dono)).toEqual(antes);

      // O mesmo idem usado por outra empresa não bloqueia a operação daqui
      const idem = uid(n++);
      await aplicar(B.dono, { tipo: "nova_categoria", nome: "B" }, idem);
      await aplicar(A.dono, { tipo: "nova_categoria", nome: "Só A" }, idem);
      expect((await estado(A.dono)).categorias).toContain("Só A");
      expect((await estado(B.dono)).categorias).not.toContain("Só A");
    });
  });
});
