"use client";
// D3 Novo produto (R44, R45), também usado para editar: código automático
// e editável, categoria com gerenciamento, fornecedor com "+ Novo" e o
// preço nos dois sentidos (margem ↔ preço de venda).
import { Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import { novoId } from "@/lib/dados/estado";
import { useLoja } from "@/lib/dados/loja";
import { SEM_CATEGORIA, type Produto } from "@/lib/dados/tipos";
import { diaMes } from "@/lib/domain/datas";
import { MARGEM_PADRAO, margemDoPreco, precoSugerido } from "@/lib/domain/preco";
import { lerValor, moeda, pct } from "@/lib/formato";
import { CampoFoto, FotoProduto } from "../imagens";
import { useSairSemSalvar } from "../sair";
import { Botao, Chip, ComDica, cx, Rotulo, Selo } from "../ui";
import { CAMPO, Campo, Passo, textoValor } from "./comum";

/** 0.581 → "58,1" para o campo de margem. */
const textoMargem = (m: number) => String(Math.round(m * 1000) / 10).replace(".", ",");

/** R44: próximo código livre (maior código numérico + 1). */
export function proximoSku(produtos: Produto[]) {
  const numeros = produtos.map((p) => Number(p.sku)).filter((n) => Number.isInteger(n));
  return String(Math.max(0, ...numeros) + 1);
}

export function FormProduto({
  produtoId,
  nomeInicial,
  aoSalvar,
}: {
  /** Com id, edita; sem id, cadastra. */
  produtoId?: string;
  nomeInicial?: string;
  aoSalvar: (id: string) => void;
}) {
  const { estado, agir, hoje } = useLoja();
  const atual = produtoId ? estado.produtos.find((p) => p.id === produtoId) : undefined;
  const editando = Boolean(atual);

  const [nome, setNome] = useState(atual?.nome ?? nomeInicial ?? "");
  const [descricao, setDescricao] = useState(atual?.descricao ?? "");
  const [foto, setFoto] = useState<string | undefined>(atual?.foto);
  const [sku, setSku] = useState(atual?.sku ?? proximoSku(estado.produtos));
  const [categoria, setCategoria] = useState(atual?.categoria ?? SEM_CATEGORIA);
  const [fornecedorId, setFornecedorId] = useState<string | undefined>(atual?.fornecedorId);
  const [minimo, setMinimo] = useState(atual?.minimo ?? 5);
  const [estoqueInicial, setEstoqueInicial] = useState(0);

  const margemInicial = atual?.margem ?? MARGEM_PADRAO;
  const [custoTxt, setCustoTxt] = useState(atual ? textoValor(atual.custo) : "");
  const [margemTxt, setMargemTxt] = useState(textoMargem(margemInicial));
  const [precoTxt, setPrecoTxt] = useState(atual ? textoValor(precoSugerido(atual.custo, atual.margem)) : "");

  // Preço digitado manda na margem. A tela avisa e deixa voltar: na reunião
  // de 18/12 a margem virou 100% sem ninguém notar.
  const [precoDigitado, setPrecoDigitado] = useState(false);

  const [gerenciar, setGerenciar] = useState(false);
  const [novaCategoria, setNovaCategoria] = useState("");
  const [novoForn, setNovoForn] = useState<{ nome: string; cnpj: string } | null>(null);
  const [tentou, setTentou] = useState(false);
  const [confirmarInativo, setConfirmarInativo] = useState(false);
  const { vigia } = useSairSemSalvar();

  const custo = lerValor(custoTxt);
  const margem = lerValor(margemTxt) / 100;
  const preco = lerValor(precoTxt);

  function mudarCusto(t: string) {
    setCustoTxt(t);
    const c = lerValor(t);
    if (precoDigitado && preco > 0) {
      if (c > 0) setMargemTxt(textoMargem(margemDoPreco(preco, c)));
      return;
    }
    setPrecoTxt(c > 0 ? textoValor(precoSugerido(c, margem)) : "");
  }
  function mudarMargem(t: string) {
    setPrecoDigitado(false);
    setMargemTxt(t.replace(/[^\d,.-]/g, ""));
    if (custo > 0) setPrecoTxt(textoValor(precoSugerido(custo, lerValor(t) / 100)));
  }
  function mudarPreco(t: string) {
    setPrecoTxt(t);
    const p = lerValor(t);
    setPrecoDigitado(p > 0);
    if (custo > 0 && p > 0) setMargemTxt(textoMargem(margemDoPreco(p, custo)));
  }

  const skuLimpo = sku.trim().toUpperCase();
  const skuRepetido = estado.produtos.some((p) => p.id !== produtoId && p.sku.toUpperCase() === skuLimpo);
  const erros = {
    nome: nome.trim().length < 2 ? "Escreva o nome do produto" : undefined,
    sku: !skuLimpo ? "Escolha um código" : skuRepetido ? `O código ${skuLimpo} já é de outro produto` : undefined,
    custo: custo <= 0 ? "Falta o custo" : undefined,
  };
  const valido = !erros.nome && !erros.sku && !erros.custo;
  const lucro = custo > 0 && preco > 0 ? preco - custo : 0;
  const categorias = [...estado.categorias, SEM_CATEGORIA];

  function salvar() {
    setTentou(true);
    if (!valido) return;
    // Preço que saiu da margem digitada guarda a margem redonda (20%, não 19,99%)
    const margemFinal =
      preco > 0 && Math.abs(preco - precoSugerido(custo, margem)) > 0.005 ? margemDoPreco(preco, custo) : margem;
    const produto: Produto = {
      id: atual?.id ?? novoId("pr"),
      sku: skuLimpo,
      nome: nome.trim(),
      descricao: descricao.trim() || undefined,
      categoria,
      fornecedorId,
      custo,
      margem: Math.round(margemFinal * 10000) / 10000,
      minimo: Math.max(1, minimo),
      estoque: atual?.estoque ?? estoqueInicial,
      foto,
    };
    agir(editando ? { tipo: "editar_produto", produto } : { tipo: "novo_produto", produto, data: hoje });
    aoSalvar(produto.id);
  }

  function criarCategoria() {
    const n = novaCategoria.trim();
    if (!n) return;
    agir({ tipo: "nova_categoria", nome: n });
    setCategoria(estado.categorias.find((c) => c.toLowerCase() === n.toLowerCase()) ?? n);
    setNovaCategoria("");
  }

  function criarFornecedor() {
    if (!novoForn || novoForn.nome.trim().length < 2) return;
    const id = novoId("f");
    agir({ tipo: "novo_fornecedor", fornecedor: { id, nome: novoForn.nome.trim(), cnpj: novoForn.cnpj.trim() || undefined } });
    setFornecedorId(id);
    setNovoForn(null);
  }

  return (
    <div className="flex flex-col gap-6" {...vigia}>
      {atual && (
        <section className="flex flex-col gap-2 rounded-2xl bg-fundo p-4" aria-label="Situação do produto">
          <div className="flex items-center justify-between gap-4">
            <Rotulo>Situação do produto</Rotulo>
            <Selo tom={atual.inativoEm ? "neutro" : "ok"}>
              {atual.inativoEm ? `Inativo desde ${diaMes(atual.inativoEm)}` : "Ativo"}
            </Selo>
          </div>
          {atual.inativoEm ? (
            <>
              <p className="text-sm text-suave">
                Não aparece na venda, na lista do estoque nem nos avisos de repor. As vendas antigas continuam nos
                relatórios e nas notas.
              </p>
              <Botao variante="contorno" onClick={() => agir({ tipo: "reativar_produto", produtoId: atual.id })}>
                Reativar produto
              </Botao>
            </>
          ) : confirmarInativo ? (
            <>
              <p className="text-sm text-tinta">
                Inativar <b>{atual.sku} · {atual.nome}</b>? Ele some da venda, da lista do estoque e dos avisos de
                repor. As vendas antigas, os relatórios e as notas continuam, e o código {atual.sku} fica reservado.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <Botao variante="contorno" onClick={() => setConfirmarInativo(false)}>
                  Voltar
                </Botao>
                <Botao
                  variante="perigo"
                  onClick={() => {
                    agir({ tipo: "inativar_produto", produtoId: atual.id, data: hoje });
                    setConfirmarInativo(false);
                  }}
                >
                  Inativar
                </Botao>
              </div>
            </>
          ) : (
            <Botao variante="fantasma" className="text-suave hover:text-atrasado" onClick={() => setConfirmarInativo(true)}>
              Inativar produto
            </Botao>
          )}
        </section>
      )}
      <div className="flex flex-col gap-4">
        <Campo
          rotulo="Nome"
          value={nome}
          autoFocus={!editando && !nomeInicial}
          onChange={(e) => setNome(e.target.value)}
          placeholder="Cola de contato 2,8 kg"
          erro={tentou ? erros.nome : undefined}
        />
        <Campo
          rotulo="Descrição"
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
          placeholder="Lata, para fórmica e laminado"
        />
        <CampoFoto
          rotulo="Foto"
          valor={foto}
          aoMudar={setFoto}
          previa={<FotoProduto produto={{ sku: sku || "?", nome, foto, categoria }} tamanho={64} />}
        />
        <ComDica
          rotulo="Sobre o código"
          dica={<>É o número do caderno. Na venda, “6x{skuLimpo || "57"}” lança 6 unidades dele.</>}
        >
          {(botao) => (
            <Campo
              rotulo={
                <span className="flex items-center gap-1">
                  Código {botao}
                </span>
              }
              value={sku}
              inputMode="text"
              onChange={(e) => setSku(e.target.value.replace(/\s/g, ""))}
              erro={erros.sku && (tentou || skuRepetido) ? erros.sku : undefined}
              className="max-w-40"
            />
          )}
        </ComDica>
      </div>

      <section className="flex flex-col gap-2">
        <ComDica
          key={String(gerenciar)}
          rotulo="Sobre excluir categoria"
          dica={`Ao excluir uma categoria, os produtos dela vão para “${SEM_CATEGORIA}”.`}
        >
          {(botao) => (
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1">
                <Rotulo>Categoria</Rotulo>
                {gerenciar && botao}
              </div>
              <button
                type="button"
                onClick={() => setGerenciar((g) => !g)}
                className="h-10 text-sm font-semibold text-naval underline-offset-2 hover:underline"
              >
                {gerenciar ? "Pronto" : "Gerenciar"}
              </button>
            </div>
          )}
        </ComDica>
        {gerenciar ? (
          <div className="flex flex-col gap-2 rounded-2xl bg-fundo p-4">
            <ul className="flex flex-col gap-2">
              {estado.categorias.map((c) => {
                const n = estado.produtos.filter((p) => p.categoria === c).length;
                return (
                  <li key={c} className="flex h-12 items-center gap-2 rounded-2xl bg-white pr-1 pl-4 ring-1 ring-linha ring-inset">
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{c}</span>
                    <span className="shrink-0 text-xs text-suave">
                      {n} {n === 1 ? "produto" : "produtos"}
                    </span>
                    <button
                      type="button"
                      aria-label={`Excluir a categoria ${c}`}
                      title="Excluir categoria"
                      onClick={() => {
                        agir({ tipo: "excluir_categoria", nome: c });
                        if (categoria === c) setCategoria(SEM_CATEGORIA);
                      }}
                      className="pressiona grid size-10 shrink-0 place-items-center rounded-full text-suave hover:text-atrasado"
                    >
                      <Trash2 size={16} />
                    </button>
                  </li>
                );
              })}
            </ul>
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                criarCategoria();
              }}
            >
              <input
                value={novaCategoria}
                onChange={(e) => setNovaCategoria(e.target.value)}
                placeholder="Nova categoria"
                aria-label="Nova categoria"
                className={CAMPO}
              />
              <Botao type="submit" variante="contorno" disabled={!novaCategoria.trim()} className="shrink-0">
                Criar
              </Botao>
            </form>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {categorias.map((c) => (
              <Chip key={c} ativo={categoria === c} onClick={() => setCategoria(c)}>
                {c}
              </Chip>
            ))}
          </div>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <Rotulo>Fornecedor</Rotulo>
        <div className="flex flex-wrap gap-2">
          <Chip ativo={!fornecedorId} onClick={() => setFornecedorId(undefined)}>
            Nenhum
          </Chip>
          {estado.fornecedores.map((f) => (
            <Chip key={f.id} ativo={fornecedorId === f.id} onClick={() => setFornecedorId(f.id)}>
              <span className="max-w-48 truncate">{f.nome}</span>
            </Chip>
          ))}
          {!novoForn && (
            <Chip onClick={() => setNovoForn({ nome: "", cnpj: "" })}>
              <Plus size={16} /> Novo
            </Chip>
          )}
        </div>
        {novoForn && (
          <div className="mt-2 flex flex-col gap-2 rounded-2xl bg-fundo p-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-naval">Novo fornecedor</p>
              <button
                type="button"
                aria-label="Cancelar novo fornecedor"
                onClick={() => setNovoForn(null)}
                className="pressiona grid size-10 place-items-center rounded-full text-suave hover:bg-white"
              >
                <X size={16} />
              </button>
            </div>
            <input
              autoFocus
              value={novoForn.nome}
              onChange={(e) => setNovoForn({ ...novoForn, nome: e.target.value })}
              placeholder="Nome"
              aria-label="Nome do fornecedor"
              className={CAMPO}
            />
            <input
              value={novoForn.cnpj}
              onChange={(e) => setNovoForn({ ...novoForn, cnpj: e.target.value })}
              placeholder="CNPJ (opcional)"
              aria-label="CNPJ do fornecedor"
              inputMode="numeric"
              className={cx(CAMPO, "num")}
            />
            <Botao variante="contorno" disabled={novoForn.nome.trim().length < 2} onClick={criarFornecedor}>
              Salvar fornecedor
            </Botao>
          </div>
        )}
      </section>

      <section className="flex flex-col gap-4">
        <ComDica
          rotulo="Como o preço é calculado"
          dica="Venda = custo + margem. O imposto da nota e a taxa do cartão ou boleto são somados na hora de vender."
        >
          {(botao) => (
            <div className="flex items-center gap-1">
              <Rotulo>Preço</Rotulo>
              {botao}
            </div>
          )}
        </ComDica>
        <div className="grid grid-cols-3 gap-2">
          <Campo
            rotulo="Custo R$"
            value={custoTxt}
            inputMode="decimal"
            placeholder="0,00"
            onChange={(e) => mudarCusto(e.target.value)}
            erro={tentou ? erros.custo : undefined}
          />
          <Campo
            rotulo="Margem %"
            value={margemTxt}
            inputMode="decimal"
            onChange={(e) => mudarMargem(e.target.value)}
          />
          <Campo
            rotulo="Venda R$"
            value={precoTxt}
            inputMode="decimal"
            placeholder="0,00"
            disabled={custo <= 0}
            onChange={(e) => mudarPreco(e.target.value)}
          />
        </div>
        {precoDigitado && custo > 0 && Math.abs(margem - margemInicial) > 0.0005 && (
          <div className="flex items-center justify-between gap-4 rounded-2xl bg-naval-50 py-2 pr-2 pl-4 text-sm text-naval">
            <span>
              Com esse preço a margem vira <b className="num">{margemTxt}%</b>
            </span>
            <Botao variante="fantasma" tamanho="p" className="shrink-0" onClick={() => mudarMargem(textoMargem(margemInicial))}>
              Voltar a {pct(margemInicial)}
            </Botao>
          </div>
        )}
        <div className="flex items-center justify-between rounded-2xl bg-white px-4 py-4 ring-1 ring-linha ring-inset">
          <span className="text-sm text-suave">Lucro por unidade</span>
          <span className={cx("num text-xl", lucro < 0 ? "text-atrasado" : "text-turquesa-700")}>{moeda(lucro)}</span>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="min-w-0">
          <span className="mb-2 block text-sm text-suave">Estoque mínimo</span>
          <Passo valor={minimo} aoMudar={setMinimo} rotulo="mínimo" minimo={1} />
        </div>
        {!editando && (
          <div className="min-w-0">
            <span className="mb-2 block text-sm text-suave">Já tem no estoque</span>
            <Passo valor={estoqueInicial} aoMudar={setEstoqueInicial} rotulo="estoque inicial" />
          </div>
        )}
      </section>

      <div className="sticky -bottom-6 -mx-6 -mb-6 bg-white px-6 pt-4 pb-6 shadow-[inset_0_1px_0_#E5E8EC]">
        <Botao tamanho="g" className="w-full" onClick={salvar}>
          {editando ? "Salvar alterações" : "Cadastrar produto"}
        </Botao>
      </div>
    </div>
  );
}
