"use client";
// A4 Venda salva: "recibo que conta" (R27) e A4.1 Pedido (R25, R28).
import { Logo } from "../marca";
import { Ir } from "../nav";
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
import { useState, type ReactNode } from "react";
import { cliente, fiadoDo } from "@/lib/dados/consultas";
import { numeroPedido } from "@/lib/dados/fiscal";
import { useLoja } from "@/lib/dados/loja";
import type { Venda } from "@/lib/dados/tipos";
import { diaMes } from "@/lib/domain/datas";
import { linkWhatsApp, moeda, NOME_DOCUMENTO, NOME_FORMA } from "@/lib/formato";
import { Botao, CheckDesenhado, Folha, Selo, NumeroVivo } from "../ui";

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

export function textoPedido(v: Venda, nomeCliente: string) {
  const linhas = [
    `*Pedido Rekicola* · ${diaMes(v.data)}`,
    nomeCliente,
    "",
    ...v.itens.map((i) =>
      v.ocultarUnitarios
        ? `${i.qtd}x ${i.nome}`
        : `${i.qtd}x ${i.nome} · ${moeda(i.preco)} = ${moeda(i.qtd * i.preco)}`,
    ),
    "",
    `*Total: ${moeda(v.total)}*`,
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
            valor={venda.total}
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
        <Folha
          aberta={pedido}
          aoFechar={() => setPedido(false)}
          titulo="Pedido"
        >
          <DocumentoPedido venda={venda} nomeCliente={c.nome} />
        </Folha>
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
  return (
    <div className="flex flex-col gap-4">
      <article className="rounded-2xl p-6 text-left text-sm ring-1 ring-linha ring-inset">
        <header className="mb-4 flex items-start justify-between">
          <div>
            <Logo tag altura={24} className="mb-2" />
            <p className="text-xs text-suave">
              Pedido nº {numeroPedido(venda.id)} ·{" "}
              {diaMes(venda.data)}
            </p>
          </div>
          <Selo tom="neutro">Sem valor fiscal</Selo>
        </header>
        <p className="mb-4 font-semibold">{nomeCliente}</p>
        <table className="w-full">
          <tbody>
            {venda.itens.map((i, n) => (
              <tr key={n} className="border-t border-linha">
                <td className="num py-2 pr-2 align-top">{i.qtd}×</td>
                <td className="py-2">{i.nome}</td>
                {!venda.ocultarUnitarios && (
                  <td className="num py-2 pl-2 text-right whitespace-nowrap">
                    {moeda(i.qtd * i.preco)}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-4 flex justify-between pt-4 shadow-[inset_0_2px_0_#1B365D]">
          <span className="font-semibold">Total</span>
          <span className="num text-lg">{moeda(venda.total)}</span>
        </div>
        <p className="mt-2 text-xs text-suave">
          {NOME_FORMA[venda.forma]}
          {venda.vencimento && ` · vence ${diaMes(venda.vencimento)}`}
        </p>
      </article>
      <Botao
        variante="contorno"
        onClick={() => window.print()}
        className="nao-imprime"
      >
        <Printer size={16} /> Imprimir
      </Botao>
    </div>
  );
}
