"use client";
// B2 Receber pagamento e B3 Pagamento registrado (R30, R31, R23, R36),
// mais a mensagem pronta de cobrança (R33).
import { MessageCircle } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { cliente, fiadoDo, type FiadoCliente } from "@/lib/dados/consultas";
import { novoId } from "@/lib/dados/estado";
import { useLoja } from "@/lib/dados/loja";
import type { DocumentoFiscal } from "@/lib/dados/tipos";
import { diaMes, dataCurta, somarDias } from "@/lib/domain/datas";
import { alocarFIFO } from "@/lib/domain/fiado";
import type { FormaPagamento } from "@/lib/domain/preco";
import {
  lerValor,
  linkWhatsApp,
  moeda,
  NOME_DOCUMENTO,
  NOME_FORMA,
  oi,
} from "@/lib/formato";
import { AnelFiado, partesFiado } from "./anel";
import { Botao, CampoValor, CheckDesenhado, Chip, cx, Folha, RodapeFolha, Rotulo, Selo } from "../ui";

const FORMAS_RECEBER: FormaPagamento[] = ["dinheiro", "pix_pj", "pix_pf", "cheque", "cartao"];

/** R23: PIX PJ, cheque e cartão pedem NF ou cupom. */
export const EXIGE_DOCUMENTO: FormaPagamento[] = ["pix_pj", "cheque", "cartao"];

export function documentoPadrao(forma: FormaPagamento): DocumentoFiscal {
  return EXIGE_DOCUMENTO.includes(forma) ? "nf" : "sem_nota";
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
  return (
    <div className="flex flex-wrap gap-2">
      {(["sem_nota", "nf", "cupom"] as DocumentoFiscal[]).map((d) => (
        <Chip
          key={d}
          ativo={valor === d}
          disabled={exige && d === "sem_nota"}
          onClick={() => aoMudar(d)}
        >
          {NOME_DOCUMENTO[d]}
        </Chip>
      ))}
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

export function linkCobrar(
  contato: string,
  whatsapp: string,
  fiado: FiadoCliente,
  hoje: string,
) {
  const partes = [
    `${oi(contato)} Aqui é o Renato, da Rekicola.`,
    `O fiado está em ${moeda(fiado.saldo)}${fiado.status === "atrasado" && fiado.vence ? `, venceu dia ${diaMes(fiado.vence)}` : fiado.vence ? `, vence dia ${diaMes(fiado.vence)}` : ""}.`,
    fiado.ultimoZerado ? `A última vez que zerou foi em ${diaMes(fiado.ultimoZerado)}.` : "",
    `Passo aí ${dataCurta(somarDias(hoje, 7))}. Pode ser?`,
  ];
  return linkWhatsApp(whatsapp, partes.filter(Boolean).join(" "));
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
  const [nfEmitida, setNfEmitida] = useState(false);
  const [feito, setFeito] = useState<{ valor: number; antes: FiadoCliente } | null>(null);

  if (feito) return <Recibo clienteId={clienteId} {...feito} aoFechar={aoFechar} />;

  const valor = Math.min(lerValor(texto), fiado.saldo);
  const fica = Math.max(0, fiado.saldo - valor);
  const { atrasado } = partesFiado(fiado, hoje);

  function confirmar() {
    agir({
      tipo: "receber",
      pagamento: {
        id: novoId("pg"),
        clienteId,
        data: hoje,
        valor,
        forma,
        documento,
        nfJaEmitida: nfEmitida,
      },
    });
    setFeito({ valor, antes: fiado });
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

      <div>
        <CampoValor rotulo="Quanto pagou" valor={texto} aoMudar={setTexto} autoFocus />
        <div className="mt-2 flex flex-wrap gap-2">
          {[500, 1000].filter((v) => v < fiado.saldo).map((v) => (
            <Chip key={v} onClick={() => setTexto(String(v))}>{moeda(v).replace(",00", "")}</Chip>
          ))}
          <Chip onClick={() => setTexto(fiado.saldo.toFixed(2).replace(".", ","))}>Quitar tudo</Chip>
        </div>
      </div>

      <div className="flex items-center justify-between rounded-2xl bg-white ring-1 ring-linha ring-inset px-4 py-4">
        <span className="text-sm text-suave">Fica devendo</span>
        {valor > 0 && fica === 0 ? (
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
        <Rotulo className="mb-2">Documento</Rotulo>
        <SeletorDocumento forma={forma} valor={documento} aoMudar={setDocumento} />
        {documento !== "sem_nota" && (
          <label className="mt-4 flex items-center gap-2 text-sm text-tinta">
            <input
              type="checkbox"
              checked={nfEmitida}
              onChange={(e) => setNfEmitida(e.target.checked)}
              className="size-6 accent-turquesa"
            />
            A nota deste valor já foi emitida
          </label>
        )}
      </div>

      <RodapeFolha>
        <Botao tamanho="g" disabled={valor <= 0} onClick={confirmar} className="w-full">
          Confirmar {valor > 0 ? moeda(valor) : ""}
        </Botao>
      </RodapeFolha>
    </div>
  );
}

function Recibo({
  clienteId,
  valor,
  antes,
  aoFechar,
}: {
  clienteId: string;
  valor: number;
  antes: FiadoCliente;
  aoFechar: () => void;
}) {
  const { estado, hoje } = useLoja();
  const c = cliente(estado, clienteId);
  const agora = fiadoDo(estado, clienteId, hoje);
  // R31: mostra como o valor abateu as compras, da mais antiga para a mais nova
  const depois = alocarFIFO(antes.compras.map((x) => ({ ...x, total: x.aberto })), [
    { id: "novo", data: hoje, valor },
  ]);
  return (
    <div className="flex flex-col items-center gap-4 pt-2 text-center">
      <CheckDesenhado />
      <p className="num text-4xl text-naval">{moeda(valor)}</p>
      {agora.saldo === 0 ? (
        <Selo tom="ok">Conta zerada hoje</Selo>
      ) : (
        <p className="text-suave">
          {c.nome} ainda deve <span className="num text-tinta">{moeda(agora.saldo)}</span>
        </p>
      )}
      <ul className="w-full divide-y divide-linha rounded-2xl bg-white ring-1 ring-linha ring-inset px-4 text-left">
        {depois.map((d, i) => (
          <motion.li
            key={d.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 + i * 0.12, duration: 0.2 }}
            className="flex items-center justify-between py-4 text-sm"
          >
            <span>Compra de {diaMes(d.data)}</span>
            {d.aberto === 0 ? (
              <Selo tom="ok">Paga</Selo>
            ) : d.aberto < d.total ? (
              <Selo tom="aberto">Falta {moeda(d.aberto)}</Selo>
            ) : (
              <Selo tom="neutro">{moeda(d.aberto)}</Selo>
            )}
          </motion.li>
        ))}
      </ul>
      <RodapeFolha>
        <Botao tamanho="g" className="w-full" onClick={aoFechar}>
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
      href={linkCobrar(c.contato, c.whatsapp, fiado, hoje)}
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
