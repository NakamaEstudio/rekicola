"use client";
// Compras do cliente dentro do Receber: data, valor, com ou sem nota, e "ver
// mais" com os produtos. Serve para conferir a dívida com ele ali na hora.
import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { fichaDo } from "@/lib/dados/consultas";
import { notaDaVenda } from "@/lib/dados/fiscal";
import { useLoja } from "@/lib/dados/loja";
import { dataComAno } from "@/lib/domain/datas";
import { moeda, NOME_FORMA, nomeComCodigo } from "@/lib/formato";
import { cx, Rotulo, Selo } from "../ui";

const NOTA = { com: "Com nota", parte: "Parte com nota", sem: "Sem nota" } as const;
const VISIVEIS = 3;

export function HistoricoCompras({ clienteId }: { clienteId: string }) {
  const { estado, hoje } = useLoja();
  const [todas, setTodas] = useState(false);
  const [aberta, setAberta] = useState<string | null>(null);
  const compras = fichaDo(estado, clienteId, hoje).historico.filter((h) => h.tipo === "venda" && h.status !== "cancelado");
  if (compras.length === 0) return null;

  return (
    <section>
      <Rotulo className="mb-2">Compras do cliente · {compras.length}</Rotulo>
      <ul className="divide-y divide-linha rounded-2xl bg-white ring-1 ring-linha ring-inset">
        {(todas ? compras : compras.slice(0, VISIVEIS)).map((h) => {
          if (h.tipo !== "venda") return null;
          const v = h.venda;
          const nota = notaDaVenda(estado, v);
          const ver = aberta === v.id;
          return (
            <li key={v.id} className="px-4 py-3">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-tinta">
                    <span className="num">{dataComAno(v.data)}</span> · {NOME_FORMA[v.forma]}
                  </p>
                  <p className={cx("text-sm", h.aberto > 0 && (v.vencimento ?? v.data) < hoje ? "text-atrasado" : "text-suave")}>
                    {h.aberto <= 0 ? "Pago" : h.aberto < v.total ? `Falta ${moeda(h.aberto)}` : "Em aberto"}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className="num text-base text-naval">{moeda(v.total)}</span>
                  <Selo tom={nota === "com" ? "ok" : "neutro"}>{NOTA[nota]}</Selo>
                </div>
              </div>
              <button
                type="button"
                aria-expanded={ver}
                aria-label={`${ver ? "Esconder" : "Ver"} os produtos da compra de ${dataComAno(v.data)}`}
                onClick={() => setAberta(ver ? null : v.id)}
                className="pressiona -ml-2 inline-flex h-8 items-center gap-1 rounded-full px-2 text-sm font-semibold text-naval hover:bg-fundo"
              >
                {ver ? "Ver menos" : "Ver mais"}
                <ChevronDown size={16} className={cx("transition-transform duration-200", ver && "rotate-180")} />
              </button>
              {ver && (
                <ul className="mt-1 flex flex-col gap-1 rounded-2xl bg-fundo px-4 py-2 text-sm">
                  {v.itens.map((i, n) => (
                    <li key={n} className="flex justify-between gap-4">
                      <span className="min-w-0 text-tinta">
                        <span className="num">{i.qtd}</span> × {nomeComCodigo(i)}
                      </span>
                      <span className="num shrink-0 text-tinta">{moeda(i.qtd * i.preco)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
      {compras.length > VISIVEIS && (
        <button
          type="button"
          onClick={() => setTodas((t) => !t)}
          className="pressiona mt-2 h-8 rounded-full px-2 text-sm font-semibold text-naval hover:bg-fundo"
        >
          {todas ? "Mostrar só as últimas" : `Ver todas as ${compras.length}`}
        </button>
      )}
    </section>
  );
}
