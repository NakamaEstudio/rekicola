"use client";
// A2 Nova venda → A3 Entrega → A4 Venda salva.
// Regras: R13–R25 na montagem, R26 na entrega, R27 ao salvar.
import { Ir, mudarEtapa, Tela, useIr } from "../nav";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  Minus,
  Plus,
  Search,
  StickyNote,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { useState, ViewTransition } from "react";
import { cliente, fiadoDo } from "@/lib/dados/consultas";
import { novoId } from "@/lib/dados/estado";
import { useLoja } from "@/lib/dados/loja";
import type {
  DocumentoFiscal,
  Entrega,
  ItemVenda,
  Produto,
  Venda,
} from "@/lib/dados/tipos";
import { diaMes, vencimentoPadrao } from "@/lib/domain/datas";
import {
  arredondar,
  calcularVenda,
  IMPOSTO_PADRAO,
  margemItem,
  precoSugerido,
  TAXA_CARTAO_PADRAO,
  type FormaPagamento,
} from "@/lib/domain/preco";
import { lerValor, moeda, NOME_FORMA, pct } from "@/lib/formato";
import { FolhaCliente } from "../clientes/form-cliente";
import { AvatarCliente, FotoProduto } from "../imagens";
import { documentoPadrao, SeletorDocumento } from "../fiado/receber";
import { PassoEntrega } from "../venda/entrega";
import { Busca, CabecalhoPagina } from "../ds";
import { LucroAoVivo } from "../venda/lucro-ao-vivo";
import { ResumoTotal } from "../venda/resumo-total";
import { PassoRecibo } from "../venda/recibo";
import { TecladoCaderno, type Pedido } from "../venda/teclado";
import {
  Botao,
  Chip,
  ComDica,
  cx,
  entrada,
  Folha,
  NumeroVivo,
  Rotulo,
  Selo,
  RodapeFolha,
} from "../ui";

type Linha = { chave: string; item: ItemVenda; precoTexto: string };

const FORMAS: FormaPagamento[] = [
  "fiado",
  "pix_pj",
  "pix_pf",
  "dinheiro",
  "cheque",
  "cartao",
];

const virgula = (v: number) => v.toFixed(2).replace(".", ",");

export function TelaVenda() {
  const params = useSearchParams();
  const clienteId = params.get("cliente");
  return (
    <Tela chave={clienteId ?? "escolher"}>
      {clienteId ? <NovaVenda clienteId={clienteId} /> : <EscolherCliente />}
    </Tela>
  );
}

function EscolherCliente() {
  const { estado } = useLoja();
  const { ir } = useIr();
  const [busca, setBusca] = useState("");
  const [novo, setNovo] = useState(false);
  const reduzir = useReducedMotion();
  const naRota = [...estado.dia.visitas]
    .sort(
      (a, b) =>
        Number(a.resultado !== "a_visitar") -
          Number(b.resultado !== "a_visitar") || a.ordem - b.ordem,
    )
    .map((v) => v.clienteId);
  const ordem = [
    ...naRota,
    ...estado.clientes.map((c) => c.id).filter((id) => !naRota.includes(id)),
  ];
  const lista = ordem
    .map((id) => cliente(estado, id))
    .filter(
      (c) =>
        c.ativo &&
        `${c.nome} ${c.cidade}`.toLowerCase().includes(busca.toLowerCase()),
    );
  return (
    <div className="grade gap-y-6 pt-6 pb-12 md:pt-8">
      <CabecalhoPagina
        className="tudo"
        voltar={{ href: "/rota", rotulo: "Voltar" }}
        titulo="Quem está comprando?"
        linha="Nova venda"
        acoes={
          <>
            <Busca valor={busca} aoMudar={setBusca} rotulo="Buscar cliente" dica="Nome ou cidade" className="min-w-0 flex-1 xl:w-80 xl:flex-none" />
            {/* R38: cliente novo na visita, já saindo para a venda */}
            <Botao variante="contorno" className="shrink-0" onClick={() => setNovo(true)}>
              <UserPlus size={16} /> Cliente novo
            </Botao>
          </>
        }
      />
      <FolhaCliente
        aberta={novo}
        aoFechar={() => setNovo(false)}
        aoSalvar={(id, vender) => vender && ir(`/venda?cliente=${id}`)}
      />
      <ul className="tudo grid grid-cols-subgrid gap-y-2">
        {lista.map((c, i) => (
          <motion.li
            key={c.id}
            {...entrada(i, reduzir)}
            className="col-span-4 lg:col-span-6"
          >
            <button
              type="button"
              onClick={() => ir(`/venda?cliente=${c.id}`)}
              className="group pressiona cartao flex w-full items-center justify-between gap-4 p-4 lg:p-6 text-left hover:shadow-[0_16px_40px_-16px_rgb(15_27_45/0.24)]"
            >
              <AvatarCliente cliente={c} tamanho={40} />
              <span className="min-w-0 flex-1">
                <ViewTransition
                  name={`cliente-${c.id}`}
                  share="morph"
                  default="none"
                >
                  <span className="block truncate font-semibold text-naval">
                    {c.nome}
                  </span>
                </ViewTransition>
                <span className="text-sm text-suave">{c.cidade}</span>
              </span>
              {naRota.includes(c.id) ? (
                <Selo tom="ok">Na rota</Selo>
              ) : (
                <ArrowRight
                  size={24}
                  className="text-suave transition-transform group-hover:translate-x-0.5"
                />
              )}
            </button>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}

function NovaVenda({ clienteId }: { clienteId: string }) {
  const { estado, agir, hoje } = useLoja();
  const c = cliente(estado, clienteId);
  const fiado = fiadoDo(estado, clienteId, hoje);

  const [etapa, setEtapa] = useState<"itens" | "entrega" | "recibo">("itens");
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [faltou, setFaltou] = useState<string[]>([]);
  const [textoFaltou, setTextoFaltou] = useState("");
  const [impostoOn, setImpostoOn] = useState(true);
  const [taxaOn, setTaxaOn] = useState(true);
  const [descTipo, setDescTipo] = useState<"reais" | "pct">("reais");
  const [descTexto, setDescTexto] = useState("");
  const [forma, setForma] = useState<FormaPagamento>("fiado");
  const [documento, setDocumento] = useState<DocumentoFiscal>("sem_nota");
  const [vencimento, setVencimento] = useState(vencimentoPadrao(hoje));
  const [obsContadora, setObsContadora] = useState("");
  const [ocultar, setOcultar] = useState(false);
  const [busca, setBusca] = useState(false);
  const [foraLista, setForaLista] = useState(false);
  const [salva, setSalva] = useState<Venda | null>(null);

  const itens = linhas.map((l) => l.item);
  const desconto = { tipo: descTipo, valor: lerValor(descTexto) };
  const r = calcularVenda(itens, { impostoOn, taxaOn, forma, desconto });
  const noCarrinho = new Map<string, number>();
  for (const i of itens)
    if (i.produtoId)
      noCarrinho.set(i.produtoId, (noCarrinho.get(i.produtoId) ?? 0) + i.qtd);

  /** Quanto dá para levar desse item (fora da lista não tem limite). */
  function limite(i: ItemVenda) {
    const p = i.produtoId
      ? estado.produtos.find((x) => x.id === i.produtoId)
      : undefined;
    return p ? p.estoque : Infinity;
  }

  /** Preço de tabela já com os ajustes de imposto e taxa da negociação. */
  function precoAtual(p: Produto) {
    let v = precoSugerido(p.custo, p.margem);
    if (!taxaOn) v /= 1 + TAXA_CARTAO_PADRAO;
    if (!impostoOn) v /= 1 + IMPOSTO_PADRAO;
    return arredondar(v);
  }

  function adicionar({ produto, qtd, faltou: falta }: Pedido) {
    if (qtd > 0) {
      setLinhas((ls) => {
        const existe = ls.find((l) => l.item.produtoId === produto.id);
        if (existe) {
          return ls.map((l) =>
            l === existe
              ? { ...l, item: { ...l.item, qtd: l.item.qtd + qtd } }
              : l,
          );
        }
        const preco = precoAtual(produto);
        return [
          ...ls,
          {
            chave: novoId("l"),
            precoTexto: virgula(preco),
            item: {
              produtoId: produto.id,
              sku: produto.sku,
              nome: produto.nome,
              qtd,
              preco,
              custo: produto.custo,
            },
          },
        ];
      });
    }
    if (falta > 0) setFaltou((f) => [...f, `${falta}x ${produto.nome}`]);
  }

  function mudar(chave: string, fn: (l: Linha) => Linha) {
    setLinhas((ls) => ls.map((l) => (l.chave === chave ? fn(l) : l)));
  }

  /** R18: tirar imposto ou taxa tira a parte dele de todos os preços. */
  function alternar(qual: "imposto" | "taxa") {
    const pctTaxa = qual === "imposto" ? IMPOSTO_PADRAO : TAXA_CARTAO_PADRAO;
    const ligado = qual === "imposto" ? impostoOn : taxaOn;
    const fator = ligado ? 1 / (1 + pctTaxa) : 1 + pctTaxa;
    setLinhas((ls) =>
      ls.map((l) => {
        const preco = arredondar(l.item.preco * fator);
        return { ...l, precoTexto: virgula(preco), item: { ...l.item, preco } };
      }),
    );
    if (qual === "imposto") setImpostoOn(!ligado);
    else setTaxaOn(!ligado);
  }

  function escolherForma(f: FormaPagamento) {
    setForma(f);
    setDocumento(documentoPadrao(f));
  }

  function finalizar(entrega: Entrega) {
    const venda: Venda = {
      id: novoId("v"),
      clienteId,
      data: hoje,
      hora: new Date().toTimeString().slice(0, 5),
      forma,
      documento,
      itens,
      desconto: desconto.valor > 0 ? desconto : undefined,
      impostoOn,
      taxaOn,
      total: r.total,
      custo: r.custo,
      lucro: r.lucro,
      vencimento: forma === "fiado" ? vencimento : undefined,
      status: "ativa",
      obsContadora:
        documento !== "sem_nota" && obsContadora.trim()
          ? obsContadora.trim()
          : undefined,
      ocultarUnitarios: ocultar,
      entrega,
    };
    agir({ tipo: "salvar_venda", venda, faltou });
    mudarEtapa("avanca", () => {
      setSalva(venda);
      setEtapa("recibo");
    });
    window.scrollTo({ top: 0 });
  }

  if (etapa === "recibo" && salva)
    return (
      <Tela chave="recibo">
        <PassoRecibo venda={salva} faltou={faltou} />
      </Tela>
    );

  const cabecalho = (
    <div className="flex items-center gap-4">
      {etapa === "itens" ? (
        <Ir
          sentido="volta"
          href="/rota"
          aria-label="Voltar para a rota"
          className="group pressiona grid size-12 shrink-0 place-items-center rounded-full bg-white shadow-cartao"
        >
          <ArrowLeft
            size={24}
            className="transition-transform group-hover:-translate-x-0.5"
          />
        </Ir>
      ) : (
        <button
          type="button"
          onClick={() => mudarEtapa("volta", () => setEtapa("itens"))}
          aria-label="Voltar aos itens"
          className="group pressiona grid size-12 shrink-0 place-items-center rounded-full bg-white shadow-cartao"
        >
          <ArrowLeft
            size={24}
            className="transition-transform group-hover:-translate-x-0.5"
          />
        </button>
      )}
      <div className="min-w-0 flex-1">
        <ViewTransition name={`cliente-${c.id}`} share="morph" default="none">
          <h1 className="truncate font-titulo text-3xl font-bold text-naval">{c.nome}</h1>
        </ViewTransition>
        <p className="truncate text-sm text-suave">
          {etapa === "itens" ? "Nova venda" : "Entrega"}{c.cidade ? ` · ${c.cidade}` : ""}
        </p>
      </div>
      {fiado.saldo > 0 && (
        <Selo tom={fiado.status === "atrasado" ? "atrasado" : "aberto"} className="shrink-0">
          Deve {moeda(fiado.saldo)}
        </Selo>
      )}
    </div>
  );

  if (etapa === "entrega") {
    return (
      <Tela chave="entrega">
        <div className="grade pt-6 pb-12 md:pt-8">
          <div className="col-span-4 flex flex-col gap-6 lg:col-span-8 lg:col-start-3">
            {cabecalho}
            <div>
              <div className="cartao mb-6 flex items-center justify-between gap-4 p-4 lg:p-6">
                <span className="text-sm text-suave">
                  {itens.length} {itens.length === 1 ? "item" : "itens"} ·{" "}
                  {NOME_FORMA[forma]}
                </span>
                <span className="num text-2xl text-naval">
                  {moeda(r.total)}
                </span>
              </div>
              <PassoEntrega aoFinalizar={finalizar} />
            </div>
          </div>
        </div>
      </Tela>
    );
  }

  const exigeDoc = documento !== "sem_nota";

  const negociacao = (
    <div className="cartao flex flex-col gap-6 p-4 lg:p-6">
      <div>
        <Rotulo className="mb-2">Negociação</Rotulo>
        <div className="flex flex-wrap gap-2">
          <Chip ativo={!impostoOn} onClick={() => alternar("imposto")}>
            {impostoOn ? "Tirar imposto" : "Sem imposto"}
          </Chip>
          <Chip ativo={!taxaOn} onClick={() => alternar("taxa")}>
            {taxaOn ? "Tirar taxa" : "Sem taxa"}
          </Chip>
        </div>
        <div className="mt-4 flex items-center gap-2">
          <div className="flex h-12 items-center rounded-full bg-white ring-1 ring-linha ring-inset px-2">
            {(["reais", "pct"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setDescTipo(t)}
                className={cx(
                  "relative h-8 w-12 rounded-full text-sm font-semibold transition-colors",
                  descTipo === t ? "text-naval" : "text-suave",
                )}
              >
                {descTipo === t && (
                  <motion.span
                    layoutId="desconto-tipo"
                    className="absolute inset-0 rounded-full bg-white shadow-cartao"
                    transition={{ type: "spring", stiffness: 500, damping: 36 }}
                  />
                )}
                <span className="relative">{t === "reais" ? "R$" : "%"}</span>
              </button>
            ))}
          </div>
          <input
            value={descTexto}
            onChange={(e) => setDescTexto(e.target.value)}
            inputMode="decimal"
            placeholder="Desconto"
            aria-label="Desconto"
            className="num h-12 w-full rounded-full bg-white px-4 text-lg outline-none ring-1 ring-linha ring-inset focus:ring-2 focus:ring-turquesa"
          />
        </div>
      </div>

      <LucroAoVivo r={r} />

      <div>
        <Rotulo className="mb-2">Pagamento</Rotulo>
        <div className="flex flex-wrap gap-2">
          {FORMAS.map((f) => (
            <Chip key={f} ativo={forma === f} onClick={() => escolherForma(f)}>
              {NOME_FORMA[f]}
            </Chip>
          ))}
        </div>
        {forma === "fiado" && (
          <label className="mt-4 flex items-center justify-between rounded-2xl bg-white ring-1 ring-linha ring-inset px-4 py-2 text-sm">
            <span className="text-suave">Vence em</span>
            <input
              type="date"
              value={vencimento}
              min={hoje}
              onChange={(e) => e.target.value && setVencimento(e.target.value)}
              className="num bg-transparent text-right text-tinta outline-none"
              aria-label="Vencimento do fiado"
            />
          </label>
        )}
      </div>

      {itens.length > 0 && (
        <ResumoTotal
          r={r}
          forma={forma}
          taxaOn={taxaOn}
          impostoOn={impostoOn}
        />
      )}

      <div>
        <Rotulo className="mb-2">Documento</Rotulo>
        <SeletorDocumento
          forma={forma}
          valor={documento}
          aoMudar={setDocumento}
        />
        {exigeDoc && (
          <input
            value={obsContadora}
            onChange={(e) => setObsContadora(e.target.value)}
            placeholder="Obs. para a contadora"
            aria-label="Observação para a contadora (nota fiscal)"
            className="mt-4 h-12 w-full rounded-2xl bg-white px-4 text-base outline-none ring-1 ring-linha ring-inset focus:ring-2 focus:ring-turquesa"
          />
        )}
        <label className="mt-4 flex items-center gap-2 text-sm text-tinta">
          <input
            type="checkbox"
            checked={ocultar}
            onChange={(e) => setOcultar(e.target.checked)}
            className="size-6 accent-turquesa"
          />
          Pedido só com o total
        </label>
      </div>
    </div>
  );

  const total = (
    <div className="flex items-center gap-4">
      <div className="min-w-0 flex-1">
        <p className="text-xs text-suave">
          Total{r.desconto > 0 && ` · desconto ${moeda(r.desconto)}`}
          {forma === "fiado" && ` · vence ${diaMes(vencimento)}`}
        </p>
        <NumeroVivo
          valor={r.total}
          formatar={moeda}
          className="num block text-3xl text-naval"
        />
      </div>
      <Botao
        tamanho="g"
        disabled={itens.length === 0 || r.total <= 0}
        onClick={() => {
          mudarEtapa("avanca", () => setEtapa("entrega"));
          window.scrollTo({ top: 0 });
        }}
      >
        Continuar
      </Botao>
    </div>
  );

  return (
    <Tela chave="itens">
      <div className="grade gap-y-6 pt-6 md:pt-8">
        <div className="tudo">{cabecalho}</div>
        <div className="col-span-4 flex flex-col gap-4 pb-40 lg:col-span-7 lg:pb-12">
          <div>
            <TecladoCaderno
              produtos={estado.produtos}
              noCarrinho={noCarrinho}
              aoAdicionar={adicionar}
              aoBuscar={() => setBusca(true)}
            />
          </div>

          <section>
            <div className="mb-2 flex h-8 items-center justify-between">
              <Rotulo>
                {itens.length === 0
                  ? "Nenhum item"
                  : `${itens.length} ${itens.length === 1 ? "item" : "itens"}`}
              </Rotulo>
              <button
                type="button"
                onClick={() => setForaLista(true)}
                className="group inline-flex h-8 items-center gap-2 rounded-full px-2 text-sm font-semibold text-naval hover:bg-white"
              >
                <Plus
                  size={16}
                  className="transition-transform duration-300 group-hover:rotate-90"
                />{" "}
                Item fora da lista
              </button>
            </div>
            <ul className="flex flex-col gap-2">
              <AnimatePresence initial={false}>
                {linhas.map((l) => {
                  const m = margemItem(
                    l.item.preco,
                    l.item.custo,
                    impostoOn,
                    taxaOn,
                  );
                  return (
                    <motion.li
                      key={l.chave}
                      layout
                      initial={{ opacity: 0, y: -16, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, x: -32 }}
                      transition={{
                        type: "spring",
                        stiffness: 480,
                        damping: 36,
                      }}
                      className="cartao p-4 lg:p-6"
                    >
                      <div className="flex items-start gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium text-tinta">
                            {l.item.nome}
                          </p>
                          <p className="text-xs text-suave">
                            {l.item.sku
                              ? `Código ${l.item.sku}`
                              : "Fora da lista"}
                          </p>
                        </div>
                        <span className="num pt-0 text-base text-naval">
                          {moeda(l.item.qtd * l.item.preco)}
                        </span>
                        <button
                          type="button"
                          aria-label={`Tirar ${l.item.nome}`}
                          onClick={() =>
                            setLinhas((ls) =>
                              ls.filter((x) => x.chave !== l.chave),
                            )
                          }
                          className="-mt-2 -mr-2 grid size-8 place-items-center rounded-full text-suave hover:bg-fundo"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                      <div className="mt-2 flex items-center gap-2">
                        <div className="flex items-center rounded-full bg-white ring-1 ring-linha ring-inset">
                          <button
                            type="button"
                            aria-label="Menos um"
                            onClick={() =>
                              mudar(l.chave, (x) => ({
                                ...x,
                                item: {
                                  ...x.item,
                                  qtd: Math.max(1, x.item.qtd - 1),
                                },
                              }))
                            }
                            className="grid size-10 place-items-center text-naval"
                          >
                            <Minus size={16} />
                          </button>
                          <span className="num w-8 text-center text-lg">
                            {l.item.qtd}
                          </span>
                          <button
                            type="button"
                            aria-label="Mais um"
                            disabled={limite(l.item) <= l.item.qtd}
                            onClick={() =>
                              mudar(l.chave, (x) => ({
                                ...x,
                                item: { ...x.item, qtd: x.item.qtd + 1 },
                              }))
                            }
                            className="grid size-10 place-items-center text-naval disabled:text-linha"
                          >
                            <Plus size={16} />
                          </button>
                        </div>
                        <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-full bg-white ring-1 ring-linha ring-inset px-4">
                          <span className="text-xs text-suave">R$</span>
                          <input
                            value={l.precoTexto}
                            inputMode="decimal"
                            aria-label={`Preço de ${l.item.nome}`}
                            onChange={(e) => {
                              const t = e.target.value;
                              mudar(l.chave, (x) => ({
                                ...x,
                                precoTexto: t,
                                item: { ...x.item, preco: lerValor(t) },
                              }));
                            }}
                            onBlur={() =>
                              mudar(l.chave, (x) => ({
                                ...x,
                                precoTexto: virgula(x.item.preco),
                              }))
                            }
                            className="num w-full min-w-0 bg-transparent text-base outline-none"
                          />
                        </label>
                        <Selo
                          tom={m < 0 ? "atrasado" : "ok"}
                          className="h-10 px-4 text-sm"
                        >
                          {pct(m)}
                        </Selo>
                      </div>
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ul>
          </section>

          <section>
            <div className="rounded-3xl p-4 outline-2 -outline-offset-2 outline-linha outline-dashed">
              <ComDica
                rotulo="Para que serve"
                dica="Fica anotado para a próxima visita a este cliente."
                className="mb-2"
              >
                {(botao) => (
                  <p className="flex items-center gap-2 text-sm font-semibold text-tinta">
                    <StickyNote size={16} /> Faltou no carro {botao}
                  </p>
                )}
              </ComDica>
              {faltou.length > 0 && (
                <ul className="mb-2 flex flex-wrap gap-2">
                  {faltou.map((f, i) => (
                    <li
                      key={f + i}
                      className="flex h-8 items-center gap-2 rounded-full bg-white ring-1 ring-linha ring-inset pr-2 pl-4 text-sm text-tinta"
                    >
                      {f}
                      <button
                        type="button"
                        aria-label="Tirar anotação"
                        onClick={() =>
                          setFaltou((x) => x.filter((_, n) => n !== i))
                        }
                        className="grid size-6 place-items-center rounded-full"
                      >
                        <X size={16} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (textoFaltou.trim())
                    setFaltou((f) => [...f, textoFaltou.trim()]);
                  setTextoFaltou("");
                }}
              >
                <input
                  value={textoFaltou}
                  onChange={(e) => setTextoFaltou(e.target.value)}
                  placeholder="Anotar item"
                  aria-label="O que faltou no carro"
                  className="h-10 w-full rounded-full bg-white px-4 text-base outline-none ring-1 ring-linha ring-inset focus:ring-2 focus:ring-turquesa"
                />
              </form>
            </div>
          </section>

          <div className="lg:hidden">{negociacao}</div>
        </div>

        <aside className="hidden lg:col-span-5 lg:block">
          <div className="sticky top-[calc(var(--faixa,0px)+32px)] flex flex-col gap-4">
            {negociacao}
            <div className="cartao p-4 lg:p-6">{total}</div>
          </div>
        </aside>

        <motion.div
          initial={{ y: 96 }}
          animate={{ y: 0 }}
          transition={{
            type: "spring",
            stiffness: 420,
            damping: 36,
            delay: 0.2,
          }}
          className="nao-imprime fixed inset-x-0 bottom-0 z-30 bg-white/90 shadow-[inset_0_1px_0_#E5E8EC] px-4 pt-4 pb-[max(16px,env(safe-area-inset-bottom))] backdrop-blur-xl md:left-64 lg:hidden"
        >
          {total}
        </motion.div>

        <Folha
          aberta={busca}
          aoFechar={() => setBusca(false)}
          titulo="Buscar produto"
        >
          <BuscaProduto
            produtos={estado.produtos}
            preco={precoAtual}
            aoEscolher={(p) => {
              adicionar({
                produto: p,
                qtd: p.estoque - (noCarrinho.get(p.id) ?? 0) > 0 ? 1 : 0,
                faltou: p.estoque - (noCarrinho.get(p.id) ?? 0) > 0 ? 0 : 1,
              });
              setBusca(false);
            }}
          />
        </Folha>
        <Folha
          aberta={foraLista}
          aoFechar={() => setForaLista(false)}
          titulo="Item fora da lista"
        >
          <ItemForaDaLista
            aoAdicionar={(item) => {
              setLinhas((ls) => [
                ...ls,
                { chave: novoId("l"), precoTexto: virgula(item.preco), item },
              ]);
              setForaLista(false);
            }}
          />
        </Folha>
      </div>
    </Tela>
  );
}

/** R14: busca por nome ou descrição. */
function BuscaProduto({
  produtos,
  preco,
  aoEscolher,
}: {
  produtos: Produto[];
  preco: (p: Produto) => number;
  aoEscolher: (p: Produto) => void;
}) {
  const [q, setQ] = useState("");
  const lista = produtos.filter((p) =>
    `${p.sku} ${p.nome} ${p.categoria}`.toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <div className="flex flex-col gap-4">
      <label className="flex h-12 items-center gap-2 rounded-2xl bg-white ring-1 ring-linha ring-inset px-4">
        <Search size={16} className="text-suave" />
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Nome ou código"
          aria-label="Buscar produto"
          className="w-full bg-transparent outline-none"
        />
      </label>
      <ul className="flex flex-col gap-2">
        {lista.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              onClick={() => aoEscolher(p)}
              className="pressiona flex w-full items-center gap-4 rounded-2xl px-2 py-2 text-left hover:bg-fundo"
            >
              <FotoProduto produto={p} tamanho={40} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{p.nome}</span>
                <span className="text-sm text-suave">tem {p.estoque}</span>
              </span>
              <span className="num text-naval">{moeda(preco(p))}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** R14: item sem código, digitado na hora. */
function ItemForaDaLista({
  aoAdicionar,
}: {
  aoAdicionar: (i: ItemVenda) => void;
}) {
  const [nome, setNome] = useState("");
  const [qtd, setQtd] = useState("1");
  const [preco, setPreco] = useState("");
  const [custo, setCusto] = useState("");
  const ok = nome.trim().length > 1 && lerValor(preco) > 0 && Number(qtd) > 0;
  const campo =
    "h-12 w-full rounded-2xl bg-white px-4 text-base outline-none ring-1 ring-linha ring-inset focus:ring-2 focus:ring-turquesa";
  return (
    <div className="flex flex-col gap-4">
      <input
        autoFocus
        value={nome}
        onChange={(e) => setNome(e.target.value)}
        placeholder="O que é"
        aria-label="Nome do item"
        className={campo}
      />
      <div className="grid grid-cols-3 gap-2">
        <input
          value={qtd}
          onChange={(e) => setQtd(e.target.value.replace(/\D/g, ""))}
          inputMode="numeric"
          placeholder="Qtd"
          aria-label="Quantidade"
          className={`num ${campo}`}
        />
        <input
          value={preco}
          onChange={(e) => setPreco(e.target.value)}
          inputMode="decimal"
          placeholder="Preço"
          aria-label="Preço unitário"
          className={`num ${campo}`}
        />
        <input
          value={custo}
          onChange={(e) => setCusto(e.target.value)}
          inputMode="decimal"
          placeholder="Custo"
          aria-label="Custo unitário"
          className={`num ${campo}`}
        />
      </div>
      <RodapeFolha>
        <Botao
          tamanho="g"
          disabled={!ok}
          onClick={() =>
            aoAdicionar({
              nome: nome.trim(),
              qtd: Number(qtd),
              preco: lerValor(preco),
              custo: lerValor(custo),
            })
          }
        >
          Pôr na venda
        </Botao>
      </RodapeFolha>
    </div>
  );
}
