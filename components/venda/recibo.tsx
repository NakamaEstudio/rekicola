"use client";
// A4 Venda salva: "recibo que conta" (R27) e A4.1 Pedido (R25, R28).
import { Logo } from "../marca";
import { Ir, useIr } from "../nav";
import { motion, useReducedMotion } from "motion/react";
import {
  FileText,
  Package,
  Printer,
  Receipt,
  StickyNote,
  Truck,
  Wallet,
} from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { cliente, fiadoDo } from "@/lib/dados/consultas";
import { numeroPedido } from "@/lib/dados/fiscal";
import { useLoja } from "@/lib/dados/loja";
import type { Venda } from "@/lib/dados/tipos";
import { diaMes } from "@/lib/domain/datas";
import { arredondar } from "@/lib/domain/preco";
import { linkWhatsApp, moeda, NOME_DOCUMENTO, NOME_FORMA, nomeComCodigo } from "@/lib/formato";
import { imprimir } from "@/lib/imprimir";
import { Botao, CheckDesenhado, Selo, NumeroVivo } from "../ui";
import { FolhaVenda } from "./folha-venda";

function Conquista({
  i,
  icone,
  children,
}: {
  i: number;
  icone: ReactNode;
  children: ReactNode;
}) {
  const reduzir = useReducedMotion();
  return (
    <motion.li
      initial={reduzir ? false : { opacity: 0, y: 16, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{
        delay: 0.5 + i * 0.2,
        type: "spring",
        stiffness: 420,
        damping: 28,
      }}
      className="flex items-center gap-4 rounded-full bg-white py-2 pr-4 pl-2 shadow-cartao"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-turquesa-50 text-turquesa-700">
        {icone}
      </span>
      <span className="text-base text-tinta">{children}</span>
    </motion.li>
  );
}

/**
 * O caminho da soma dos itens até o total. Sem desconto, imposto ou taxa não há
 * o que mostrar; no "pedido só com o total" também não.
 */
function contaDoPedido(v: Venda): { rotulo: string; valor: number }[] {
  const produtos = arredondar(v.itens.reduce((s, i) => s + i.qtd * i.preco, 0));
  const valorNota = v.valorNota ?? 0;
  const desconto = arredondar(produtos + v.imposto + valorNota + v.taxa - v.total);
  // O crédito usado aparece sempre: sem ele o total não bate com o que foi pago
  const credito = { rotulo: "Crédito usado", valor: -(v.creditoUsado ?? 0) };
  if (v.ocultarUnitarios) return credito.valor ? [{ rotulo: "Pedido", valor: v.total }, credito] : [];
  const partes = [
    { rotulo: "Desconto", valor: -desconto },
    { rotulo: "Imposto da nota", valor: v.imposto },
    // Sem nota e sem o desconto da nota: nunca aparece como imposto
    { rotulo: "Valor da nota (sem emissão)", valor: valorNota },
    { rotulo: `Taxa do ${NOME_FORMA[v.forma].toLowerCase()}`, valor: v.taxa },
    credito,
  ].filter((p) => p.valor !== 0);
  return partes.length ? [{ rotulo: "Produtos", valor: produtos }, ...partes] : [];
}

/** O que o cliente pagou (ou vai pagar, no fiado): o total menos o crédito usado. */
export const aPagar = (v: Venda) => arredondar(v.total - (v.creditoUsado ?? 0));

const comSinal = (v: number) => (v < 0 ? `− ${moeda(-v)}` : moeda(v));

export function textoPedido(v: Venda, nomeCliente: string) {
  const linhas = [
    `*Pedido Rekicola* · ${diaMes(v.data)}`,
    nomeCliente,
    "",
    ...v.itens.map((i) =>
      v.ocultarUnitarios
        ? `${i.qtd}x ${nomeComCodigo(i)}`
        : `${i.qtd}x ${nomeComCodigo(i)} · ${moeda(i.preco)} = ${moeda(i.qtd * i.preco)}`,
    ),
    "",
    ...contaDoPedido(v).map((p) => `${p.rotulo}: ${comSinal(p.valor)}`),
    `*Total: ${moeda(aPagar(v))}*`,
    `Pagamento: ${NOME_FORMA[v.forma]}${v.vencimento ? `, vence ${diaMes(v.vencimento)}` : ""}`,
    "",
    "_Documento sem valor fiscal_",
  ];
  return linhas.join("\n");
}

export function PassoRecibo({
  venda,
  faltou,
}: {
  venda: Venda;
  faltou: string[];
}) {
  const { estado, hoje } = useLoja();
  const c = cliente(estado, venda.clienteId);
  const fiado = fiadoDo(estado, c.id, hoje);
  const { ir } = useIr();
  const [pedido, setPedido] = useState(false);
  const unidades = venda.itens
    .filter((i) => i.produtoId)
    .reduce((s, i) => s + i.qtd, 0);

  const chips: { icone: ReactNode; texto: ReactNode }[] = [];
  if (unidades > 0)
    chips.push({
      icone: <Package size={16} />,
      texto: (
        <>
          Estoque baixou <b className="num">{unidades}</b>{" "}
          {unidades === 1 ? "item" : "itens"}
        </>
      ),
    });
  chips.push(
    venda.forma === "fiado"
      ? {
          icone: <Wallet size={16} />,
          texto: (
            <>
              Fiado foi para <b className="num">{moeda(fiado.saldo)}</b>
            </>
          ),
        }
      : {
          icone: <Wallet size={16} />,
          texto: <>Pagamento recebido</>,
        },
  );
  if (venda.documento !== "sem_nota")
    chips.push({
      icone: <Receipt size={16} />,
      texto: <>{NOME_DOCUMENTO[venda.documento]} na lista da contadora</>,
    });
  if (venda.entrega)
    chips.push({
      icone: <Truck size={16} />,
      texto:
        venda.entrega.tipo === "recebeu" ? (
          <>Entrega assinada por {venda.entrega.nome}</>
        ) : (
          <>Deixado: {venda.entrega.ondeDeixou}</>
        ),
    });
  if (faltou.length > 0)
    chips.push({
      icone: <StickyNote size={16} />,
      texto: (
        <>
          <b className="num">{faltou.length}</b>{" "}
          {faltou.length === 1 ? "falta anotada" : "faltas anotadas"}
        </>
      ),
    });

  return (
    <div className="grade pt-12 pb-12">
      <div className="col-span-4 flex flex-col items-center gap-6 text-center lg:col-span-6 lg:col-start-4">
        <CheckDesenhado tamanho={80} />
        <div className="flex flex-col items-center">
          <p className="text-suave">{c.nome}</p>
          <NumeroVivo
            valor={venda.forma === "fiado" ? venda.total : aPagar(venda)}
            formatar={moeda}
            duracao={0.9}
            className="num block text-5xl text-naval"
          />
          <Selo
            tom={venda.forma === "fiado" ? "aberto" : "ok"}
            className="mt-2"
          >
            {NOME_FORMA[venda.forma]}
            {venda.vencimento && ` · vence ${diaMes(venda.vencimento)}`}
          </Selo>
        </div>
        <ul className="flex w-full flex-col items-start gap-2 text-left">
          {chips.map((ch, i) => (
            <Conquista key={i} i={i} icone={ch.icone}>
              {ch.texto}
            </Conquista>
          ))}
        </ul>
        <motion.div
          className="flex w-full flex-col gap-2"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.45 + chips.length * 0.22 }}
        >
          <a
            href={linkWhatsApp(c.whatsapp, textoPedido(venda, c.nome))}
            target="_blank"
            rel="noreferrer"
            className="group pressiona flex h-14 items-center justify-center gap-2 rounded-full bg-naval font-semibold text-white hover:bg-naval-700"
          >
            Enviar no WhatsApp
          </a>
          <div className="grid grid-cols-2 gap-2">
            <Botao variante="contorno" onClick={() => setPedido(true)}>
              <FileText size={16} /> Ver pedido
            </Botao>
            <Ir
              sentido="volta"
              href="/rota"
              className="pressiona flex h-12 items-center justify-center rounded-full bg-white text-base font-semibold text-naval ring-1 ring-linha ring-inset hover:bg-fundo"
            >
              Voltar à rota
            </Ir>
          </div>
        </motion.div>
        {/* Cancelou aqui mesmo: o recibo já não vale, volta para a rota */}
        <FolhaVenda
          vendaId={pedido ? venda.id : null}
          aoFechar={() => {
            setPedido(false);
            if (estado.vendas.find((v) => v.id === venda.id)?.status === "cancelada") ir("/rota", "volta");
          }}
        />
      </div>
    </div>
  );
}

/** A4.1: o pedido em formato de documento (R25 respeita ocultar unitários). */
export function DocumentoPedido({
  venda,
  nomeCliente,
}: {
  venda: Venda;
  nomeCliente: string;
}) {
  const papel = useRef<HTMLElement>(null);
  const conta = contaDoPedido(venda);
  return (
    <div className="flex flex-col gap-4">
      <article ref={papel} className="rounded-2xl p-6 text-left text-sm ring-1 ring-linha ring-inset">
        <header className="mb-4 flex items-start justify-between">
          <div>
            <Logo tag altura={24} className="mb-2" />
            <p className="text-xs text-suave">
              Pedido nº {numeroPedido(venda.id)} ·{" "}
              {diaMes(venda.data)}
            </p>
          </div>
          {venda.status === "cancelada" ? (
            <Selo tom="atrasado">Cancelado</Selo>
          ) : (
            <Selo tom="neutro">Sem valor fiscal</Selo>
          )}
        </header>
        <p className="mb-4 font-semibold">{nomeCliente}</p>
        <table className="w-full">
          <tbody>
            {venda.itens.map((i, n) => (
              <tr key={n} className="border-t border-linha">
                <td className="num py-2 pr-2 align-top">{i.qtd}×</td>
                <td className="py-2">{nomeComCodigo(i)}</td>
                {!venda.ocultarUnitarios && (
                  <td className="num py-2 pl-2 text-right whitespace-nowrap">
                    {moeda(i.qtd * i.preco)}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        {conta.length > 0 && (
          <dl className="flex flex-col gap-1 border-t border-linha pt-2 text-suave">
            {conta.map((p) => (
              <div key={p.rotulo} className="flex justify-between">
                <dt>{p.rotulo}</dt>
                <dd className="num">{comSinal(p.valor)}</dd>
              </div>
            ))}
          </dl>
        )}
        <div className="mt-4 flex justify-between pt-4 border-t-2 border-naval">
          <span className="font-semibold">Total</span>
          <span className="num text-lg">{moeda(aPagar(venda))}</span>
        </div>
        <p className="mt-2 text-xs text-suave">
          {NOME_FORMA[venda.forma]}
          {venda.vencimento && ` · vence ${diaMes(venda.vencimento)}`}
        </p>
      </article>
      <Botao
        variante="contorno"
        onClick={() => imprimir(papel.current)}
      >
        <Printer size={16} /> Imprimir
      </Botao>
    </div>
  );
}
