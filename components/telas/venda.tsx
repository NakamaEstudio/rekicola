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
import { useEffect, useState, ViewTransition } from "react";
import { contem } from "@/lib/busca";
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
  limiteDeDesconto,
  margemDoPreco,
  precoSugerido,
  type FormaPagamento,
} from "@/lib/domain/preco";
import { lerValor, moeda, NOME_FORMA, nomeComCodigo, pct, pctExato } from "@/lib/formato";
import { useNaoSalvo } from "../sair";
import { SeletorForma } from "../venda/formas";
import { FolhaCliente } from "../clientes/form-cliente";
import { AvatarCliente, FotoProduto } from "../imagens";
import { documentoPadrao, SeletorDocumento } from "../fiado/receber";
import { PassoEntrega } from "../venda/entrega";
import { Busca, CabecalhoPagina } from "../ds";
import { ResumoTotal } from "../venda/resumo-total";
import { PassoRecibo } from "../venda/recibo";
import { TecladoCaderno, type Pedido } from "../venda/teclado";
import {
  Botao,
  ComDica,
  cx,
  entrada,
  Folha,
  NumeroVivo,
  Rotulo,
  Selo,
  RodapeFolha,
} from "../ui";

/** Preço de tabela: custo + margem. */
const precoDe = (p: Produto) => precoSugerido(p.custo, p.margem);

type Linha = { chave: string; item: ItemVenda; precoTexto: string };

const FORMAS: FormaPagamento[] = [
  "fiado",
  "pix_pj",
  "pix_pf",
  "dinheiro",
  "cheque",
  "cartao",
  "boleto",
];

const virgula = (v: number) => v.toFixed(2).replace(".", ",");

/**
 * 1.6: como a caixa "Dar o desconto da nota" abre. Marcada = o cliente paga
 * sem o valor do imposto, como sempre foi. A confirmar com o estúdio.
 */
const DESCONTO_DA_NOTA_MARCADO = true;

/** 3.2: venda em andamento guardada no aparelho, uma por cliente. */
type Rascunho = {
  linhas: Linha[];
  faltou: string[];
  descTipo: "reais" | "pct";
  descTexto: string;
  forma: FormaPagamento;
  documento: DocumentoFiscal;
  vencimento: string;
  obsContadora: string;
  ocultar: boolean;
  descontoNota: boolean;
  usarCredito: boolean;
};
const chaveRascunho = (clienteId: string) => `rekicola:venda-em-andamento:${clienteId}`;

function lerRascunho(clienteId: string): Rascunho | null {
  try {
    const r = JSON.parse(localStorage.getItem(chaveRascunho(clienteId)) ?? "null") as Rascunho | null;
    return r && Array.isArray(r.linhas) && r.linhas.length > 0 ? r : null;
  } catch {
    return null;
  }
}

function guardarRascunho(clienteId: string, r: Rascunho | null) {
  try {
    if (r) localStorage.setItem(chaveRascunho(clienteId), JSON.stringify(r));
    else localStorage.removeItem(chaveRascunho(clienteId));
  } catch {
    // sem espaço no aparelho: a venda segue só na tela
  }
}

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
        contem(`${c.nome} ${c.cidade}`, busca),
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
  const { taxa, imposto } = estado.config;
  // Inativo não aparece no teclado nem na busca; o código continua reservado
  const produtosAtivos = estado.produtos.filter((p) => !p.inativoEm);

  const [etapa, setEtapa] = useState<"itens" | "entrega" | "recibo">("itens");
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [faltou, setFaltou] = useState<string[]>([]);
  const [textoFaltou, setTextoFaltou] = useState("");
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
  const [descontoNota, setDescontoNota] = useState(DESCONTO_DA_NOTA_MARCADO);
  const [usarCredito, setUsarCredito] = useState(true);
  const [bateuNoLimite, setBateuNoLimite] = useState(false);
  // Venda deste cliente que ficou pela metade: oferece continuar
  const [anterior, setAnterior] = useState(() => lerRascunho(clienteId));

  const itens = linhas.map((l) => l.item);
  const noFiado = forma === "fiado";
  // 1.6: só na venda sem nota e paga na hora. No fiado a nota sai no recebimento.
  const opcaoDaNota = documento === "sem_nota" && !noFiado;
  // 2.1: no fiado não tem desconto; o preço se negocia no item
  const desconto = noFiado ? undefined : { tipo: descTipo, valor: lerValor(descTexto) };
  // 1.5: teto do desconto (só no dinheiro). O desconto da nota conta dentro dele.
  const tetoDesconto = limiteDeDesconto(forma, { imposto, taxa, deuDescontoDaNota: opcaoDaNota && descontoNota });
  // 2.5: no fiado o crédito abate sempre primeiro; paga na hora, o Renato escolhe
  const credito = noFiado || usarCredito ? fiado.credito : 0;
  const r = calcularVenda(itens, {
    forma,
    documento,
    desconto,
    taxa,
    imposto,
    cobrarValorDaNota: opcaoDaNota && !descontoNota,
    limiteDesconto: tetoDesconto,
    credito,
  });

  // 3.2: com item na venda, sair pede confirmação e o rascunho fica no aparelho
  const emAndamento = linhas.length > 0 && etapa !== "recibo";
  useNaoSalvo(emAndamento);
  useEffect(() => {
    if (etapa === "recibo") return;
    if (linhas.length === 0) return;
    guardarRascunho(clienteId, {
      linhas, faltou, descTipo, descTexto, forma, documento, vencimento, obsContadora, ocultar, descontoNota, usarCredito,
    });
  }, [clienteId, etapa, linhas, faltou, descTipo, descTexto, forma, documento, vencimento, obsContadora, ocultar, descontoNota, usarCredito]);

  function continuarAnterior(a: Rascunho) {
    // Produto que saiu de linha ou mudou de custo: vale o cadastro de agora
    setLinhas(
      a.linhas.filter((l) => !l.item.produtoId || produtosAtivos.some((p) => p.id === l.item.produtoId)),
    );
    setFaltou(a.faltou ?? []);
    setDescTipo(a.descTipo);
    setDescTexto(a.descTexto ?? "");
    setForma(a.forma);
    setDocumento(a.documento);
    if (a.vencimento >= hoje) setVencimento(a.vencimento);
    setObsContadora(a.obsContadora ?? "");
    setOcultar(Boolean(a.ocultar));
    setDescontoNota(a.descontoNota ?? DESCONTO_DA_NOTA_MARCADO);
    setUsarCredito(a.usarCredito ?? true);
    setAnterior(null);
  }

  function mudarDesconto(texto: string) {
    if (tetoDesconto !== undefined && r.produtos > 0) {
      const teto = descTipo === "pct" ? Math.round(tetoDesconto * 10000) / 100 : arredondar(r.produtos * tetoDesconto);
      if (lerValor(texto) > teto) {
        // O campo não aceita acima do teto: fica no teto e mostra o limite
        setDescTexto(descTipo === "pct" ? String(teto).replace(".", ",") : virgula(teto));
        setBateuNoLimite(true);
        return;
      }
    }
    setBateuNoLimite(false);
    setDescTexto(texto);
  }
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

  function adicionar({ produto, qtd, faltou: falta }: Pedido) {
    // Começou outra venda: a de antes deixa de ser oferecida
    if (anterior) {
      guardarRascunho(clienteId, null);
      setAnterior(null);
    }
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
        const preco = precoDe(produto);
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

  function escolherForma(f: FormaPagamento) {
    setForma(f);
    setDocumento(documentoPadrao(f));
    setBateuNoLimite(false);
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
      // Guarda o desconto que valeu (já com o teto do dinheiro)
      desconto: r.desconto > 0 && desconto ? (r.descontoCortado ? { tipo: "reais", valor: r.desconto } : desconto) : undefined,
      imposto: r.imposto,
      taxa: r.taxa,
      total: r.total,
      custo: r.custo,
      lucro: r.lucro,
      valorNota: r.valorNota > 0 ? r.valorNota : undefined,
      // No fiado o crédito abate a compra pelo FIFO: não é gasto duas vezes
      creditoUsado: !noFiado && r.creditoUsado > 0 ? r.creditoUsado : undefined,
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
    guardarRascunho(clienteId, null);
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
      {fiado.credito > 0 && (
        <Selo tom="ok" className="shrink-0">
          Tem {moeda(fiado.credito)} de crédito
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
                  {moeda(r.aPagar)}
                </span>
              </div>
              <PassoEntrega aoFinalizar={finalizar} />
            </div>
          </div>
        </div>
      </Tela>
    );
  }

  const comNota = documento !== "sem_nota";

  const negociacao = (
    <div className="cartao flex flex-col gap-6 p-4 lg:p-6">
      <div>
        <Rotulo className="mb-2">Pagamento</Rotulo>
        <SeletorForma formas={FORMAS} valor={forma} aoMudar={escolherForma} taxa={taxa} imposto={imposto} />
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

      <div>
        <Rotulo className="mb-2">Documento</Rotulo>
        <SeletorDocumento forma={forma} valor={documento} aoMudar={setDocumento} />
        {opcaoDaNota && (
          <label className="mt-4 flex items-center gap-2 text-sm text-tinta">
            <input
              type="checkbox"
              checked={descontoNota}
              onChange={(e) => {
                setDescontoNota(e.target.checked);
                setBateuNoLimite(false);
              }}
              className="size-6 accent-turquesa"
            />
            Dar o desconto da nota ({pctExato(imposto)})
          </label>
        )}
        {comNota && (
          <input
            value={obsContadora}
            onChange={(e) => setObsContadora(e.target.value)}
            placeholder="Observação para a contadora"
            aria-label="Observação para a contadora"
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

      <CampoDesconto
        tipo={descTipo}
        texto={noFiado ? "" : descTexto}
        aoMudarTipo={(t) => {
          setDescTipo(t);
          setDescTexto("");
          setBateuNoLimite(false);
        }}
        aoMudarTexto={mudarDesconto}
        produtos={r.produtos}
        desconto={r.desconto}
        desativado={noFiado}
        limite={tetoDesconto}
        noLimite={bateuNoLimite || r.descontoCortado}
      />

      {fiado.credito > 0 && !noFiado && (
        <label className="flex items-center gap-2 text-sm text-tinta">
          <input
            type="checkbox"
            checked={usarCredito}
            onChange={(e) => setUsarCredito(e.target.checked)}
            className="size-6 accent-turquesa"
          />
          Usar o crédito ({moeda(fiado.credito)})
        </label>
      )}

      {itens.length > 0 && <ResumoTotal r={r} forma={forma} taxa={taxa} imposto={imposto} />}
    </div>
  );

  const total = (
    <div className="flex items-center gap-4">
      <div className="min-w-0 flex-1">
        <p className="text-xs text-suave">
          {noFiado && r.creditoUsado > 0 ? "Vira fiado" : "Cliente paga"}
          {forma === "fiado" && ` · vence ${diaMes(vencimento)}`}
        </p>
        <NumeroVivo
          valor={r.aPagar}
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
          {anterior && linhas.length === 0 && (
            <div role="status" className="flex flex-col gap-4 rounded-3xl bg-naval-50 p-4 lg:p-6">
              <div>
                <p className="font-semibold text-naval">Continuar a venda de antes?</p>
                <p className="text-sm text-tinta">
                  <span className="num">{anterior.linhas.length}</span>{" "}
                  {anterior.linhas.length === 1 ? "item ficou" : "itens ficaram"} guardados neste aparelho.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Botao
                  variante="contorno"
                  onClick={() => {
                    guardarRascunho(clienteId, null);
                    setAnterior(null);
                  }}
                >
                  Começar do zero
                </Botao>
                <Botao variante="turquesa" onClick={() => continuarAnterior(anterior)}>
                  Continuar
                </Botao>
              </div>
            </div>
          )}
          <div>
            <TecladoCaderno
              produtos={produtosAtivos}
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
                  const m = margemDoPreco(l.item.preco, l.item.custo);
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
                            {nomeComCodigo(l.item)}
                          </p>
                          {!l.item.sku && <p className="text-xs text-suave">Fora da lista</p>}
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
                    <StickyNote size={16} /> Faltou no estoque {botao}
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
                  aria-label="O que faltou no estoque"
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
            produtos={produtosAtivos}
            preco={precoDe}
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

/**
 * R19: desconto em R$ ou em %. A unidade aparece no botão e dentro do campo, e
 * a linha de baixo diz quanto dá nas duas: na reunião de 18/12 deram R$ 10
 * achando que eram 10%. No fiado fica desativado (2.1); no dinheiro tem teto
 * (1.5), e o campo não aceita acima dele.
 */
function CampoDesconto({
  tipo,
  texto,
  aoMudarTipo,
  aoMudarTexto,
  produtos,
  desconto,
  desativado,
  limite,
  noLimite,
}: {
  tipo: "reais" | "pct";
  texto: string;
  aoMudarTipo: (t: "reais" | "pct") => void;
  aoMudarTexto: (t: string) => void;
  produtos: number;
  desconto: number;
  desativado: boolean;
  /** Teto em fração dos produtos (0.2 = 20%); sem teto, undefined. */
  limite?: number;
  /** O valor digitado passou do teto e ficou nele. */
  noLimite: boolean;
}) {
  return (
    <div>
      <Rotulo className="mb-2">Desconto</Rotulo>
      <div className={cx("grid grid-cols-2 gap-2", desativado && "opacity-40")} role="radiogroup" aria-label="Tipo de desconto">
        {(["reais", "pct"] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="radio"
            aria-checked={tipo === t}
            disabled={desativado}
            onClick={() => aoMudarTipo(t)}
            className={cx(
              "pressiona flex h-12 items-center justify-center gap-2 rounded-2xl text-sm font-semibold ring-inset",
              tipo === t ? "bg-naval-100 text-naval ring-2 ring-naval" : "bg-white text-suave ring-1 ring-linha hover:bg-fundo",
            )}
          >
            <span className="num text-lg">{t === "reais" ? "R$" : "%"}</span>
            {t === "reais" ? "Em reais" : "Por cento"}
          </button>
        ))}
      </div>
      <label
        className={cx(
          "mt-2 flex h-12 items-center gap-2 rounded-2xl bg-white px-4 ring-1 ring-linha ring-inset focus-within:ring-2 focus-within:ring-turquesa",
          desativado && "opacity-40",
        )}
      >
        {tipo === "reais" && <span className="num text-lg text-naval">R$</span>}
        <input
          value={texto}
          disabled={desativado}
          onChange={(e) => aoMudarTexto(e.target.value)}
          inputMode="decimal"
          placeholder={tipo === "reais" ? "0,00" : "0"}
          aria-label={tipo === "reais" ? "Desconto em reais" : "Desconto em por cento"}
          className="num w-full min-w-0 bg-transparent text-lg outline-none"
        />
        {tipo === "pct" && <span className="num text-lg text-naval">%</span>}
      </label>
      {desativado ? (
        <p className="mt-2 text-sm text-suave">No fiado o preço se negocia no item.</p>
      ) : (
        <>
          {desconto > 0 && produtos > 0 && (
            <p className="mt-2 text-sm text-tinta" aria-live="polite">
              Tira <b className="num">{moeda(desconto)}</b>, que são{" "}
              <b className="num">{pctExato(arredondar((desconto / produtos) * 100) / 100)}</b> dos produtos
            </p>
          )}
          {limite !== undefined && (
            <p className={cx("mt-2 text-sm", noLimite ? "font-semibold text-atrasado" : "text-suave")} role={noLimite ? "alert" : undefined}>
              {noLimite ? "Passou do limite. " : ""}No dinheiro o desconto vai até <span className="num">{pctExato(limite)}</span>
              {produtos > 0 && (
                <>
                  {" "}(<span className="num">{moeda(arredondar(produtos * limite))}</span>)
                </>
              )}
              .
            </p>
          )}
        </>
      )}
    </div>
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
    contem(`${p.sku} ${p.nome} ${p.descricao ?? ""} ${p.categoria}`, q),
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
                <span className="block truncate font-medium">{nomeComCodigo(p)}</span>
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
