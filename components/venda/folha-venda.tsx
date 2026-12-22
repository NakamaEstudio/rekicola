"use client";
// A6 Pedido salvo (R29): ver, imprimir e cancelar. Cancelar pede o motivo e
// mostra antes o que muda; a venda fica no histórico como cancelada.
import { motion, useReducedMotion } from "motion/react";
import { Ban, FileWarning, HandCoins, Package, Wallet } from "lucide-react";
import { useState, type ReactNode } from "react";
import { cliente, efeitoDeCancelar } from "@/lib/dados/consultas";
import { useLoja } from "@/lib/dados/loja";
import type { Venda } from "@/lib/dados/tipos";
import { mesAno } from "@/lib/domain/datas";
import { moeda, NOME_DOCUMENTO, NOME_FORMA } from "@/lib/formato";
import { usePerfil } from "../moldura";
import { Botao, Chip, Folha, RodapeFolha, Rotulo } from "../ui";
import { DocumentoPedido } from "./recibo";

export function FolhaVenda({ vendaId, aoFechar }: { vendaId: string | null; aoFechar: () => void }) {
  const { estado } = useLoja();
  const venda = estado.vendas.find((v) => v.id === vendaId);
  return (
    <Folha aberta={venda !== undefined} aoFechar={aoFechar} titulo="Pedido">
      {venda && <Pedido key={venda.id} venda={venda} />}
    </Folha>
  );
}

function Pedido({ venda }: { venda: Venda }) {
  const { estado } = useLoja();
  const perfil = usePerfil();
  const [cancelando, setCancelando] = useState(false);
  const cancelada = venda.status === "cancelada";

  if (cancelando && !cancelada) return <Cancelar venda={venda} aoVoltar={() => setCancelando(false)} />;
  return (
    <div className="flex flex-col gap-4">
      {cancelada && (
        <p role="status" className="rounded-2xl bg-atrasado-50 p-4 text-sm text-atrasado">
          <b className="font-semibold">Venda cancelada</b>
          {venda.motivoCancelamento ? ` · ${venda.motivoCancelamento}` : ""}
        </p>
      )}
      <DocumentoPedido venda={venda} nomeCliente={cliente(estado, venda.clienteId).nome} />
      {/* A contadora só mexe em nota (a mesma regra do banco) */}
      {!cancelada && perfil.papel !== "contadora" && (
        <Botao variante="fantasma" className="text-suave hover:text-atrasado" onClick={() => setCancelando(true)}>
          <Ban size={16} /> Cancelar venda
        </Botao>
      )}
    </div>
  );
}

const MOTIVOS = ["Lancei errado", "Cliente desistiu", "Não entreguei"];
const OUTRO = "Outro";

function Cancelar({ venda, aoVoltar }: { venda: Venda; aoVoltar: () => void }) {
  const { estado, agir, hoje } = useLoja();
  const reduzir = useReducedMotion();
  const [escolha, setEscolha] = useState<string | null>(null);
  const [texto, setTexto] = useState("");
  const motivo = escolha === OUTRO ? texto.trim() : escolha;
  const ef = efeitoDeCancelar(estado, venda, hoje);

  const efeitos: { icone: ReactNode; texto: ReactNode; alerta?: boolean }[] = [];
  if (ef.unidades > 0)
    efeitos.push({
      icone: <Package size={16} />,
      texto: `${ef.unidades.toLocaleString("pt-BR")} ${ef.unidades === 1 ? "item volta" : "itens voltam"} ao estoque`,
    });
  if (ef.saldo && ef.saldo.antes !== ef.saldo.depois)
    efeitos.push({
      icone: <Wallet size={16} />,
      texto: `Fiado passa de ${moeda(ef.saldo.antes)} para ${moeda(ef.saldo.depois)}`,
    });
  if (ef.credito > 0)
    efeitos.push({
      icone: <HandCoins size={16} />,
      alerta: true,
      texto: `${moeda(ef.credito)} já pagos viram crédito e abatem o próximo fiado`,
    });
  if (ef.devolver > 0)
    efeitos.push({
      icone: <HandCoins size={16} />,
      alerta: true,
      texto: `Devolver ${moeda(ef.devolver)} ao cliente (pagou no ${NOME_FORMA[venda.forma]})`,
    });
  if (ef.notaEmitida)
    efeitos.push({
      icone: <FileWarning size={16} />,
      alerta: true,
      texto: `${NOME_DOCUMENTO[ef.notaEmitida.documento ?? venda.documento]}${ef.notaEmitida.numero ? ` nº ${ef.notaEmitida.numero}` : ""} já emitida: peça para a contadora cancelar`,
    });
  else if (venda.documento !== "sem_nota")
    efeitos.push({ icone: <FileWarning size={16} />, texto: `${NOME_DOCUMENTO[venda.documento]} sai da lista da contadora` });
  if (ef.emNotaDeRecebimento)
    efeitos.push({
      icone: <FileWarning size={16} />,
      alerta: true,
      texto: "Produtos deste pedido estão na nota de um recebimento: avise a contadora",
    });
  if (venda.data.slice(0, 7) !== hoje.slice(0, 7))
    efeitos.push({ icone: <FileWarning size={16} />, texto: `O fechamento de ${mesAno(venda.data)} muda` });

  return (
    <motion.div
      initial={reduzir ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24 }}
      className="flex flex-col gap-6"
    >
      <div>
        <p className="num text-4xl text-naval">{moeda(venda.total)}</p>
        <p className="text-sm text-suave">{cliente(estado, venda.clienteId).nome}</p>
      </div>
      <section className="flex flex-col gap-2">
        <Rotulo>O que muda</Rotulo>
        <ul className="flex flex-col gap-2">
          {efeitos.map((e, i) => (
            <li key={i} className={`flex items-start gap-2 text-sm ${e.alerta ? "font-semibold text-atrasado" : "text-tinta"}`}>
              <span className="grid h-5 shrink-0 place-items-center">{e.icone}</span>
              <span className="min-w-0">{e.texto}</span>
            </li>
          ))}
        </ul>
      </section>
      <section className="flex flex-col gap-2">
        <Rotulo>Motivo</Rotulo>
        <div className="flex flex-wrap gap-2">
          {[...MOTIVOS, OUTRO].map((m) => (
            <Chip key={m} ativo={escolha === m} onClick={() => setEscolha(m)}>
              {m}
            </Chip>
          ))}
        </div>
        {escolha === OUTRO && (
          <input
            autoFocus
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            maxLength={80}
            placeholder="O que aconteceu"
            aria-label="Motivo do cancelamento"
            className="h-12 rounded-2xl bg-white px-4 outline-none ring-1 ring-linha ring-inset focus:ring-2 focus:ring-turquesa"
          />
        )}
      </section>
      <RodapeFolha>
        <div className="flex gap-2">
          <Botao variante="contorno" className="flex-1" onClick={aoVoltar}>
            Voltar
          </Botao>
          <Botao
            variante="perigo"
            className="flex-1"
            disabled={!motivo}
            onClick={() => motivo && agir({ tipo: "cancelar_venda", vendaId: venda.id, motivo })}
          >
            Cancelar venda
          </Botao>
        </div>
      </RodapeFolha>
    </motion.div>
  );
}
