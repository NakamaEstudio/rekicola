"use client";
// Comprovante do pagamento do fiado: mandar no WhatsApp ou imprimir, como o
// pedido da venda (A4.1).
import { Printer } from "lucide-react";
import { useRef } from "react";
import { numeroPedido } from "@/lib/dados/fiscal";
import type { PagamentoFiado } from "@/lib/dados/tipos";
import { dataComAno } from "@/lib/domain/datas";
import type { CompraAberta } from "@/lib/domain/fiado";
import { linkWhatsApp, moeda, NOME_FORMA } from "@/lib/formato";
import { imprimir } from "@/lib/imprimir";
import { Logo } from "../marca";
import { Botao, Selo } from "../ui";

type Props = {
  pagamento: PagamentoFiado;
  nomeCliente: string;
  /** As compras em aberto depois de abater este pagamento (R31). */
  compras: CompraAberta[];
  resta: number;
  /** 2.5: crédito do cliente depois deste pagamento. */
  creditoTotal?: number;
};

/** Só as compras em que este pagamento mexeu. */
const abatidas = (compras: CompraAberta[]) => compras.filter((c) => c.aberto < c.total);
const situacao = (c: CompraAberta) => (c.aberto === 0 ? "paga" : `falta ${moeda(c.aberto)}`);

export function textoComprovante({ pagamento: p, nomeCliente, compras, resta, creditoTotal = 0 }: Props) {
  const credito = p.credito ?? 0;
  return [
    `*Comprovante de pagamento Rekicola* · ${dataComAno(p.data)}`,
    nomeCliente,
    "",
    `*Recebido: ${moeda(p.valor)}*`,
    `Pagamento: ${NOME_FORMA[p.forma]}`,
    "",
    ...abatidas(compras).map((c) => `Compra de ${dataComAno(c.data)}: ${situacao(c)}`),
    resta > 0 ? `Ainda em aberto: ${moeda(resta)}` : "Conta zerada",
    ...(credito > 0 ? [`*Ficou de crédito: ${moeda(credito)}*`] : []),
    ...(creditoTotal > credito ? [`Crédito para a próxima compra: ${moeda(creditoTotal)}`] : []),
    "",
    "_Documento sem valor fiscal_",
  ].join("\n");
}

export function Comprovante({ whatsapp, ...props }: Props & { whatsapp: string }) {
  const { pagamento: p, nomeCliente, compras, resta, creditoTotal = 0 } = props;
  const credito = p.credito ?? 0;
  const papel = useRef<HTMLElement>(null);
  return (
    <div className="flex w-full flex-col gap-4">
      <article ref={papel} className="rounded-2xl p-4 text-left text-sm ring-1 ring-linha ring-inset">
        <header className="mb-4 flex items-start justify-between gap-4">
          <div>
            <Logo tag altura={24} className="mb-2" />
            <p className="text-xs text-suave">
              Pagamento nº {numeroPedido(p.id)} · {dataComAno(p.data)}
            </p>
          </div>
          <Selo tom="neutro">Sem valor fiscal</Selo>
        </header>
        <p className="mb-2 font-semibold">{nomeCliente}</p>
        <ul className="flex flex-col">
          {abatidas(compras).map((c) => (
            <li key={c.id} className="flex justify-between gap-4 border-t border-linha py-2">
              <span>Compra de {dataComAno(c.data)}</span>
              <span className="text-suave">{situacao(c)}</span>
            </li>
          ))}
        </ul>
        <div className="flex justify-between pt-4 border-t-2 border-naval">
          <span className="font-semibold">Recebido</span>
          <span className="num text-lg">{moeda(p.valor)}</span>
        </div>
        <p className="mt-1 text-xs text-suave">
          {NOME_FORMA[p.forma]} · {resta > 0 ? `ainda em aberto ${moeda(resta)}` : "conta zerada"}
        </p>
        {credito > 0 && (
          <div className="mt-2 flex justify-between border-t border-linha pt-2">
            <span className="font-semibold">Ficou de crédito</span>
            <span className="num text-turquesa-700">{moeda(credito)}</span>
          </div>
        )}
        {creditoTotal > credito && (
          <p className="mt-1 text-xs text-suave">Crédito para a próxima compra: {moeda(creditoTotal)}</p>
        )}
      </article>
      <div className="grid grid-cols-2 gap-2">
        <a
          href={linkWhatsApp(whatsapp, textoComprovante(props))}
          target="_blank"
          rel="noreferrer"
          className="pressiona inline-flex h-12 items-center justify-center gap-2 rounded-full bg-naval px-4 font-semibold text-white hover:bg-naval-700"
        >
          WhatsApp
        </a>
        <Botao variante="contorno" onClick={() => imprimir(papel.current)}>
          <Printer size={16} /> Imprimir
        </Botao>
      </div>
    </div>
  );
}
