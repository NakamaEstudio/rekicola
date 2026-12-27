"use client";
// B2 Receber pagamento e B3 Pagamento registrado (R30, R31, R23, R36),
// mais a mensagem pronta de cobrança (R33).
import { MessageCircle } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useMemo, useState } from "react";
import { cliente, fiadoDo, type FiadoCliente } from "@/lib/dados/consultas";
import { novoId } from "@/lib/dados/estado";
import { pedidosParaNF, sugerirItensNF } from "@/lib/dados/fiscal";
import { useLoja } from "@/lib/dados/loja";
import type { DocumentoFiscal, PagamentoFiado } from "@/lib/dados/tipos";
import { diaMes } from "@/lib/domain/datas";
import { alocarFIFO } from "@/lib/domain/fiado";
import { arredondar, type FormaPagamento } from "@/lib/domain/preco";
import {
  lerValor,
  linkWhatsApp,
  moeda,
  NOME_DOCUMENTO,
  NOME_FORMA,
} from "@/lib/formato";
import { useNaoSalvo } from "../sair";
import { AnelFiado, partesFiado } from "./anel";
import { Comprovante } from "./comprovante";
import { HistoricoCompras } from "./historico-compras";
import { CaixaItensNF, chaveItem } from "./itens-nf";
import { Botao, CampoValor, CheckDesenhado, Chip, ComDica, cx, Folha, RodapeFolha, Rotulo, Selo } from "../ui";

const FORMAS_RECEBER: FormaPagamento[] = ["dinheiro", "pix_pj", "pix_pf", "cheque", "cartao", "boleto"];

/**
 * R23: PIX PJ, cartão e boleto pedem NF ou cupom. Cheque deixa escolher "Sem
 * nota": sem pedido de nota ele entra como dinheiro (reunião de 17/12).
 */
export const EXIGE_DOCUMENTO: FormaPagamento[] = ["pix_pj", "cartao", "boleto"];

export function documentoPadrao(forma: FormaPagamento): DocumentoFiscal {
  // Cheque continua abrindo em nota, como antes; só passou a aceitar "Sem nota"
  return EXIGE_DOCUMENTO.includes(forma) || forma === "cheque" ? "nf" : "sem_nota";
}

export function SeletorDocumento({
  forma,
  valor,
  aoMudar,
}: {
  forma: FormaPagamento;
  valor: DocumentoFiscal;
  aoMudar: (d: DocumentoFiscal) => void;
}) {
  const exige = EXIGE_DOCUMENTO.includes(forma);
  // No fiado a nota só sai depois de receber: é escolhida no recebimento
  const fiado = forma === "fiado";
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {(["sem_nota", "nf", "cupom"] as DocumentoFiscal[]).map((d) => (
          <Chip
            key={d}
            ativo={valor === d}
            disabled={d === "sem_nota" ? exige : fiado}
            onClick={() => aoMudar(d)}
          >
            {NOME_DOCUMENTO[d]}
          </Chip>
        ))}
      </div>
      {fiado && <p className="mt-2 text-sm text-suave">No fiado, a nota sai quando o cliente pagar.</p>}
    </div>
  );
}

export function TextoDiasSemZerar({ fiado }: { fiado: FiadoCliente }) {
  if (fiado.saldo <= 0 || !fiado.diasSemZerar) return null;
  return (
    <span className={fiado.status === "atrasado" ? "text-atrasado" : "text-suave"}>
      <span className="num">{fiado.diasSemZerar}</span> dias sem zerar
    </span>
  );
}

/**
 * R33: o texto combinado com o Renato em 18/12, palavra por palavra. Cobra só
 * o que já venceu; para quem está no prazo, "vence" no lugar de "venceu".
 */
export function linkCobrar(nome: string, whatsapp: string, fiado: FiadoCliente, hoje: string, quemCobra = "Marester") {
  const atrasado = fiado.status === "atrasado";
  const valor = atrasado ? partesFiado(fiado, hoje).atrasado : fiado.saldo;
  return linkWhatsApp(
    whatsapp,
    `Oi, ${nome} aqui é a ${quemCobra} do financeiro da Rekicola, estou passando para lembrar do seu débito no valor de ${moeda(valor)}, que ${atrasado ? "venceu" : "vence"} dia ${diaMes(fiado.vence ?? hoje)}, podemos acertar este valor ? Obrigada, fico no aguardo da sua resposta`,
  );
}

export function FolhaReceber({
  clienteId,
  aoFechar,
}: {
  clienteId: string | null;
  aoFechar: () => void;
}) {
  return (
    <Folha aberta={clienteId !== null} aoFechar={aoFechar} titulo="Receber">
      {clienteId && <Receber key={clienteId} clienteId={clienteId} aoFechar={aoFechar} />}
    </Folha>
  );
}

function Receber({ clienteId, aoFechar }: { clienteId: string; aoFechar: () => void }) {
  const { estado, agir, hoje } = useLoja();
  const c = cliente(estado, clienteId);
  const fiado = fiadoDo(estado, clienteId, hoje);
  const [texto, setTexto] = useState("");
  const [forma, setForma] = useState<FormaPagamento>("dinheiro");
  const [documento, setDocumento] = useState<DocumentoFiscal>("sem_nota");
  const [obsContadora, setObsContadora] = useState("");
  // null = segue a sugestão (o que cabe no valor pago) até o Renato mexer.
  const [escolha, setEscolha] = useState<Set<string> | null>(null);
  const [feito, setFeito] = useState<{ pagamento: PagamentoFiado; antes: FiadoCliente } | null>(null);
  const reduzir = useReducedMotion();
  // Lido uma vez ao abrir: depois de confirmar, os itens saem da lista.
  const pedidos = useMemo(() => pedidosParaNF(estado, clienteId), []); // eslint-disable-line react-hooks/exhaustive-deps

  // 2.5: aceita mais do que o débito; o que passa fica de crédito do cliente
  const valor = arredondar(lerValor(texto));
  const sobra = arredondar(Math.max(0, valor - fiado.saldo));
  // O valor a mais não entra na NF: a nota cobre só o que abateu compra
  const paraNF = arredondar(valor - sobra);
  const marcados = escolha ?? sugerirItensNF(pedidos, paraNF);
  const [confirmando, setConfirmando] = useState(false);
  useNaoSalvo(!feito && (texto.trim() !== "" || obsContadora.trim() !== "" || escolha !== null));

  if (feito) return <Recibo clienteId={clienteId} {...feito} aoFechar={aoFechar} />;

  const fica = Math.max(0, fiado.saldo - valor);
  const { atrasado } = partesFiado(fiado, hoje);

  function confirmar() {
    if (sobra > 0 && !confirmando) {
      setConfirmando(true);
      return;
    }
    const comNota = documento !== "sem_nota";
    const itensNF = comNota
      ? pedidos.flatMap((p) => p.itens).filter((i) => marcados.has(chaveItem(i)))
      : undefined;
    const pagamento: PagamentoFiado = {
      id: novoId("pg"),
      clienteId,
      data: hoje,
      valor,
      credito: sobra > 0 ? sobra : undefined,
      forma,
      documento,
      itensNF: itensNF?.length ? itensNF : undefined,
      obsContadora: comNota && obsContadora.trim() ? obsContadora.trim() : undefined,
    };
    agir({ tipo: "receber", pagamento });
    setFeito({ pagamento, antes: fiado });
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-4">
        <AnelFiado fiado={fiado} hoje={hoje} tamanho={88} espessura={9}>
          <span className="flex flex-col items-center leading-none">
            <span className="text-xs text-suave">R$</span>
            <span className="num text-xs text-tinta">{moeda(fiado.saldo).replace("R$", "").trim()}</span>
          </span>
        </AnelFiado>
        <div className="min-w-0">
          <p className="font-titulo text-lg font-bold text-naval">{c.nome}</p>
          <p className="text-sm"><TextoDiasSemZerar fiado={fiado} /></p>
          <p className="text-xs text-suave">
            {atrasado > 0 && <>Atrasado {moeda(atrasado)} · </>}
            {fiado.ultimoZerado ? `Zerou em ${diaMes(fiado.ultimoZerado)}` : "Nunca zerou"}
          </p>
        </div>
      </div>

      <HistoricoCompras clienteId={clienteId} />

      <div>
        <CampoValor
          rotulo="Quanto pagou"
          valor={texto}
          aoMudar={(t) => {
            setTexto(t);
            setConfirmando(false);
          }}
        />
        <div className="mt-2 flex flex-wrap gap-2">
          {[500, 1000].filter((v) => v < fiado.saldo).map((v) => (
            <Chip key={v} onClick={() => setTexto(String(v))}>{moeda(v).replace(",00", "")}</Chip>
          ))}
          {fiado.saldo > 0 && (
            <Chip onClick={() => setTexto(fiado.saldo.toFixed(2).replace(".", ","))}>Quitar tudo</Chip>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between rounded-2xl bg-white ring-1 ring-linha ring-inset px-4 py-4">
        <span className="text-sm text-suave">{sobra > 0 ? "Fica de crédito" : "Fica devendo"}</span>
        {sobra > 0 ? (
          <span className="num text-xl text-turquesa-700">{moeda(sobra)}</span>
        ) : valor > 0 && fica === 0 ? (
          <Selo tom="ok">Conta zerada</Selo>
        ) : (
          <span className="num text-xl text-tinta">{moeda(fica)}</span>
        )}
      </div>

      <div>
        <Rotulo className="mb-2">Como pagou</Rotulo>
        <div className="flex flex-wrap gap-2">
          {FORMAS_RECEBER.map((f) => (
            <Chip
              key={f}
              ativo={forma === f}
              onClick={() => {
                setForma(f);
                setDocumento(documentoPadrao(f));
              }}
            >
              {NOME_FORMA[f]}
            </Chip>
          ))}
        </div>
      </div>

      <div>
        {EXIGE_DOCUMENTO.includes(forma) ? (
          <ComDica rotulo="Por que precisa de nota" dica="PIX PJ, cartão e boleto pedem nota ou cupom." className="mb-2">
            {(botao) => (
              <Rotulo className="flex items-center gap-1">
                Documento {botao}
              </Rotulo>
            )}
          </ComDica>
        ) : (
          <Rotulo className="mb-2">Documento</Rotulo>
        )}
        <SeletorDocumento forma={forma} valor={documento} aoMudar={setDocumento} />
        {documento === "sem_nota" && (
          <p className="mt-2 text-sm text-suave">
            Com nota ou cupom, você escolhe os produtos e deixa uma observação para a contadora.
          </p>
        )}
        <AnimatePresence initial={false}>
          {documento !== "sem_nota" && (
            <motion.div
              key="nf"
              initial={reduzir ? false : { height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={reduzir ? undefined : { height: 0, opacity: 0 }}
              transition={{ duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }}
              className="overflow-hidden"
            >
              <div className="flex flex-col gap-4 pt-4">
                <CaixaItensNF
                  pedidos={pedidos}
                  marcados={marcados}
                  aoMudar={setEscolha}
                  valorPago={paraNF}
                />
                {sobra > 0 && (
                  <p className="text-sm text-suave">
                    Os <span className="num">{moeda(sobra)}</span> que ficam de crédito não entram nesta nota.
                  </p>
                )}
                <label className="block">
                  <span className="mb-2 block text-sm text-suave">Observação para a contadora</span>
                  <textarea
                    value={obsContadora}
                    onChange={(e) => setObsContadora(e.target.value)}
                    rows={2}
                    placeholder="Ex.: CNPJ da obra"
                    className="w-full resize-none rounded-2xl bg-white px-4 py-2 text-base outline-none ring-1 ring-linha ring-inset focus:ring-2 focus:ring-turquesa"
                  />
                </label>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <RodapeFolha>
        {confirmando ? (
          <div className="flex flex-col gap-2" role="alertdialog" aria-label="Guardar crédito">
            <p className="text-center font-semibold text-tinta">
              Guardar <span className="num">{moeda(sobra)}</span> de crédito para {c.nome}?
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Botao variante="contorno" onClick={() => setConfirmando(false)}>
                Voltar
              </Botao>
              <Botao variante="turquesa" onClick={confirmar}>
                Guardar crédito
              </Botao>
            </div>
          </div>
        ) : (
          <Botao tamanho="g" disabled={valor <= 0} onClick={confirmar} className="w-full">
            Confirmar {valor > 0 ? moeda(valor) : ""}
          </Botao>
        )}
      </RodapeFolha>
    </div>
  );
}

function Recibo({
  clienteId,
  pagamento,
  antes,
  aoFechar,
}: {
  clienteId: string;
  pagamento: PagamentoFiado;
  antes: FiadoCliente;
  aoFechar: () => void;
}) {
  const { estado, hoje } = useLoja();
  const c = cliente(estado, clienteId);
  const agora = fiadoDo(estado, clienteId, hoje);
  const { valor, itensNF } = pagamento;
  const credito = pagamento.credito ?? 0;
  // R31: mostra como o valor abateu as compras, da mais antiga para a mais nova
  const depois = alocarFIFO(antes.compras.map((x) => ({ ...x, total: x.aberto })), [
    { id: "novo", data: hoje, valor: arredondar(valor - credito) },
  ]);
  return (
    <div className="flex flex-col items-center gap-4 pt-2 text-center">
      <CheckDesenhado />
      <p className="num text-4xl text-naval">{moeda(valor)}</p>
      {credito > 0 ? (
        <Selo tom="ok">Ficou {moeda(credito)} de crédito</Selo>
      ) : agora.saldo === 0 ? (
        <Selo tom="ok">Conta zerada</Selo>
      ) : (
        <p className="text-suave">
          {c.nome} ainda deve <span className="num text-tinta">{moeda(agora.saldo)}</span>
        </p>
      )}
      {itensNF && itensNF.length > 0 && (
        <motion.p
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="w-full rounded-2xl bg-naval-50 px-4 py-2 text-left text-sm text-naval"
        >
          <span className="num">{itensNF.length}</span>{" "}
          {itensNF.length === 1 ? "produto" : "produtos"} para a contadora ·{" "}
          <span className="num">{moeda(itensNF.reduce((s, i) => s + i.valor, 0))}</span>
        </motion.p>
      )}
      <Comprovante pagamento={pagamento} nomeCliente={c.nome} whatsapp={c.whatsapp} compras={depois} resta={agora.saldo} creditoTotal={agora.credito} />
      <RodapeFolha className="self-stretch">
        <Botao tamanho="g" variante="contorno" className="w-full" onClick={aoFechar}>
          Pronto
        </Botao>
      </RodapeFolha>
    </div>
  );
}

export function BotaoCobrar({
  clienteId,
  pequeno = false,
  className,
}: {
  clienteId: string;
  className?: string;
  /** Versão de 40 px para linhas de lista. */
  pequeno?: boolean;
}) {
  const { estado, hoje } = useLoja();
  const c = cliente(estado, clienteId);
  const fiado = fiadoDo(estado, clienteId, hoje);
  return (
    <a
      href={linkCobrar(c.nome, c.whatsapp, fiado, hoje, estado.perfis.find((p) => p.papel === "admin")?.nome)}
      target="_blank"
      rel="noreferrer"
      className={cx(
        "pressiona inline-flex items-center justify-center gap-2 rounded-full px-4 font-semibold text-naval",
        pequeno ? "h-10 text-sm hover:bg-fundo" : "h-12 bg-white text-base ring-1 ring-linha ring-inset",
        className,
      )}
    >
      <MessageCircle size={16} /> Cobrar
    </a>
  );
}
