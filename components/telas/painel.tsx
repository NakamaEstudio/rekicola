"use client";
// E1 Painel do mês (R49, R50) e E2 Em atraso (R32).
// O painel é a tela de entrada da administração: o mês em quatro números,
// o lucro líquido (vendas − custos de rota), o que precisa de atenção e
// os atalhos do dia a dia.
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  FileText,
  HandCoins,
  PackagePlus,
  Package,
  Plus,
  TriangleAlert,
  UserPlus,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { resumoFiado } from "@/lib/dados/consultas";
import { filaNF } from "@/lib/dados/fiscal";
import { useLoja } from "@/lib/dados/loja";
import { emAtraso, mesDe, resumoDoPeriodo } from "@/lib/dados/relatorios";
import { diaMes } from "@/lib/domain/datas";
import { statusEstoque } from "@/lib/domain/estoque";
import { moeda, moedaCurta, NOME_FORMA, pct } from "@/lib/formato";
import { CabecalhoPagina, Indicador, Painel } from "../ds";
import { BotaoCobrar } from "../fiado/receber";
import { usePerfil } from "../moldura";
import { Ir } from "../nav";
import { SeletorMes } from "../seletor-mes";
import { ComDica, cx, entrada, NumeroVivo, Selo } from "../ui";

export function TelaPainel() {
  const { estado, hoje } = useLoja();
  const reduzir = useReducedMotion();
  const atual = `${hoje.slice(0, 7)}-01`;
  const [mes, setMes] = useState(atual);
  const [verCustos, setVerCustos] = useState(false);

  const periodo = mesDe(mes);
  const r = resumoDoPeriodo(estado, periodo);
  const fiado = resumoFiado(estado, hoje);
  const atrasados = emAtraso(estado, hoje);
  const repor = estado.produtos.filter((p) => !p.inativoEm && statusEstoque(p.estoque, p.minimo) === "repor").length;
  const esperandoNF = filaNF(estado).filter((x) => x.status === "a_emitir").length;
  const primeiroMes = estado.vendas.reduce((m, v) => (v.data < m ? v.data : m), hoje).slice(0, 7);
  const ehAtual = mes === atual;

  const custos = r.custosRota;
  const linhasCusto: [string, number][] = [
    ["Gasolina", custos.gasolina],
    ["Desgaste do carro", custos.desgaste],
    ["Almoço", custos.almoco],
    ["Outros", custos.outros],
  ];

  return (
    <div className="grade gap-y-6 pt-6 pb-12 md:pt-8">
      <motion.div {...entrada(0, reduzir)} className="tudo">
        <CabecalhoPagina
          titulo="Painel do mês"
          linha={ehAtual ? `Até hoje, ${diaMes(hoje)}` : "Mês fechado"}
          acoes={<SeletorMes mes={mes} aoMudar={setMes} primeiro={primeiroMes} ultimo={atual.slice(0, 7)} />}
        />
      </motion.div>

      <motion.div {...entrada(1, reduzir)} className="tudo grid grid-cols-2 gap-4 lg:gap-6 xl:grid-cols-4">
        <Indicador
          rotulo="Vendas"
          valor={<NumeroVivo valor={r.vendas} formatar={moedaCurta} />}
          linha={`${r.pedidos} ${r.pedidos === 1 ? "pedido" : "pedidos"}`}
        />
        <Indicador
          rotulo="Recebido"
          dica="Vendas pagas na hora + fiado recebido no mês."
          valor={<NumeroVivo valor={r.recebido} formatar={moedaCurta} />}
          linha="no mês"
        />
        <Indicador
          rotulo="Em aberto"
          dica="Todo o fiado que ainda não foi pago, de qualquer mês."
          alerta={fiado.atrasado > 0}
          valor={<NumeroVivo valor={fiado.total} formatar={moedaCurta} />}
          linha="fiado de todos"
        />
        <Indicador
          rotulo="Clientes"
          valor={<NumeroVivo valor={r.clientes} formatar={(v) => String(Math.round(v))} />}
          linha="compraram no mês"
        />
      </motion.div>

      <motion.section {...entrada(2, reduzir)} className="col-span-4 lg:col-span-7">
        <div className="brilho cartao flex flex-col gap-4 p-4 lg:p-6">
          <div className="flex items-start justify-between gap-4">
            <ComDica className="min-w-0" dica="Conta as vendas feitas no mês, recebidas ou não.">
              {(botao) => (
                <h2 className="flex items-center gap-1 font-titulo text-xl font-bold text-naval">Lucro líquido do mês {botao}</h2>
              )}
            </ComDica>
            <Selo tom={r.lucroLiquido >= 0 ? "ok" : "atrasado"}>{r.lucroLiquido >= 0 ? "No azul" : "No vermelho"}</Selo>
          </div>

          <dl className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-4">
              <dt className="min-w-0 text-sm text-tinta">
                Lucro das vendas
                <span className="block text-xs text-suave">margem média {pct(r.margem)}</span>
              </dt>
              <dd className="num shrink-0 text-lg text-tinta">
                <NumeroVivo valor={r.lucroVendas} formatar={moeda} />
              </dd>
            </div>
            <div>
              <button
                type="button"
                aria-expanded={verCustos}
                onClick={() => setVerCustos(!verCustos)}
                className="flex w-full items-baseline justify-between gap-4 text-left"
              >
                <span className="min-w-0 text-sm text-tinta">
                  − Custos de rota
                  <span className="flex items-center gap-1 text-xs text-suave">
                    {custos.dias} {custos.dias === 1 ? "dia fechado" : "dias fechados"}
                    <ChevronDown size={12} className={cx("transition-transform", verCustos && "rotate-180")} />
                  </span>
                </span>
                <span className="num shrink-0 text-lg text-tinta">
                  <NumeroVivo valor={-custos.total} formatar={(v) => (v < 0 ? `− ${moeda(-v)}` : moeda(v))} />
                </span>
              </button>
              <AnimatePresence initial={false}>
                {verCustos && (
                  <motion.ul
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
                    className="overflow-hidden"
                  >
                    <div className="mt-2 flex flex-col gap-1 rounded-2xl bg-fundo p-4 text-sm">
                      {linhasCusto.map(([n, v]) => (
                        <li key={n} className="flex justify-between gap-4">
                          <span className="text-suave">{n}</span>
                          <span className="num text-tinta">{moeda(v)}</span>
                        </li>
                      ))}
                    </div>
                  </motion.ul>
                )}
              </AnimatePresence>
            </div>
            <div className="my-2 h-px bg-linha" />
            <div className="flex items-end justify-between gap-4">
              <dt className="text-sm font-semibold text-tinta">= Lucro líquido</dt>
              <dd>
                <NumeroVivo
                  valor={r.lucroLiquido}
                  formatar={moeda}
                  className={cx("num text-3xl", r.lucroLiquido >= 0 ? "text-turquesa-700" : "text-atrasado")}
                />
              </dd>
            </div>
          </dl>

          <div className="grid grid-cols-2 gap-2 text-xs text-suave">
            <p className="rounded-2xl bg-fundo px-4 py-2">
              Recebido na venda <span className="num block text-sm text-tinta">{moeda(r.recebidoNaVenda)}</span>
            </p>
            <p className="rounded-2xl bg-fundo px-4 py-2">
              Fiado recebido <span className="num block text-sm text-tinta">{moeda(r.recebidoDeFiado)}</span>
            </p>
          </div>

          <Ir
            href="/fechamento"
            className="group pressiona inline-flex h-12 items-center justify-center gap-2 rounded-full bg-white px-4 font-semibold text-naval ring-1 ring-inset ring-linha hover:bg-fundo"
          >
            Ver fechamento <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
          </Ir>
        </div>
      </motion.section>

      <div className="col-span-4 flex flex-col gap-6 lg:col-span-5">
        <motion.div {...entrada(3, reduzir)}>
          <Painel titulo="Precisa de atenção">
            <ul className="flex flex-col gap-2">
              <Atencao
                href="/painel/atraso"
                icone={<TriangleAlert size={20} />}
                alerta={atrasados.length > 0}
                n={atrasados.length}
                texto={atrasados.length === 1 ? "cliente em atraso" : "clientes em atraso"}
                sub={atrasados.length ? `${moeda(fiado.atrasado)} vencido` : undefined}
              />
              <Atencao
                href="/estoque"
                icone={<Package size={20} />}
                alerta={repor > 0}
                n={repor}
                texto={repor === 1 ? "produto para repor" : "produtos para repor"}
              />
              <Atencao
                href="/nf"
                icone={<FileText size={20} />}
                n={esperandoNF}
                texto="à espera de NF"
              />
            </ul>
          </Painel>
        </motion.div>

        <motion.div {...entrada(4, reduzir)}>
          <Painel titulo="Ações rápidas">
            <ul className="grid grid-cols-2 gap-2">
              <Acao href="/venda" icone={<Plus size={20} strokeWidth={2.5} />} texto="Nova venda" />
              <Acao href="/clientes?novo=1" icone={<UserPlus size={20} />} texto="Novo cliente" />
              <Acao href="/fiado" icone={<HandCoins size={20} />} texto="Registrar pagamento" />
              <Acao href="/estoque?entrada=1" icone={<PackagePlus size={20} />} texto="Entrada de estoque" />
            </ul>
          </Painel>
        </motion.div>
      </div>
    </div>
  );
}

function Atencao({
  href,
  icone,
  n,
  texto,
  sub,
  alerta = false,
}: {
  href: string;
  icone: ReactNode;
  n: number;
  texto: string;
  sub?: string;
  alerta?: boolean;
}) {
  return (
    <li>
      <Ir
        href={href}
        className="group pressiona flex min-h-16 items-center gap-4 rounded-2xl bg-white px-4 py-2 ring-1 ring-linha ring-inset hover:ring-naval/20"
      >
        <span
          className={cx(
            "grid size-10 shrink-0 place-items-center rounded-full",
            alerta ? "bg-atrasado-50 text-atrasado" : n > 0 ? "bg-naval-50 text-naval" : "bg-turquesa-50 text-turquesa-700",
          )}
        >
          {icone}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-tinta">
            <span className={cx("num", alerta && "text-atrasado")}>{n}</span> {texto}
          </span>
          {sub && <span className="block truncate text-xs text-suave">{sub}</span>}
        </span>
        <span className="flex shrink-0 items-center gap-1 text-sm font-semibold text-naval">
          Ver <ChevronRight size={16} className="transition-transform group-hover:translate-x-0.5" />
        </span>
      </Ir>
    </li>
  );
}

function Acao({ href, icone, texto }: { href: string; icone: ReactNode; texto: string }) {
  return (
    <li>
      <Ir
        href={href}
        className="group pressiona flex h-full min-h-24 flex-col justify-between gap-2 rounded-2xl bg-white p-4 ring-1 ring-linha ring-inset hover:ring-naval/20"
      >
        <span className="grid size-10 place-items-center rounded-full bg-naval-50 text-naval transition-transform group-hover:scale-105">
          {icone}
        </span>
        <span className="text-sm leading-5 font-semibold text-tinta">{texto}</span>
      </Ir>
    </li>
  );
}

/** E2: quem passou do vencimento, do mais atrasado ao menos. */
export function TelaAtraso() {
  const { estado, hoje } = useLoja();
  const reduzir = useReducedMotion();
  const lista = emAtraso(estado, hoje);
  const vencido = lista.reduce((s, l) => s + l.vencido, 0);
  const papel = usePerfil().papel;

  return (
    <div className="grade gap-y-6 pt-6 pb-12 md:pt-8">
      <motion.div {...entrada(0, reduzir)} className="tudo">
        <CabecalhoPagina
          titulo="Em atraso"
          linha="Passou do dia 5 sem pagar"
          voltar={papel === "dono" ? { href: "/fiado", rotulo: "Voltar ao fiado" } : { href: "/painel", rotulo: "Voltar ao painel" }}
        />
      </motion.div>

      <motion.div {...entrada(1, reduzir)} className="tudo grid grid-cols-2 gap-4 lg:gap-6 xl:grid-cols-4">
        <Indicador rotulo="Vencido" alerta={vencido > 0} valor={<NumeroVivo valor={vencido} formatar={moedaCurta} />} />
        <Indicador rotulo="Clientes" valor={lista.length} linha={lista.length ? `até ${lista[0].diasAtraso} dias` : undefined} />
      </motion.div>

      <ul className="tudo grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-6">
        {lista.map((l, i) => {
          const ultimos = l.pagamentos.slice(0, 3);
          return (
            <motion.li key={l.cliente.id} {...entrada(i + 2, reduzir)} className={cx("cartao flex flex-col gap-4 p-4 lg:p-6", i === 0 && "brilho")}>
              <div className="flex items-start gap-4">
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 font-titulo text-xl font-bold text-naval">{l.cliente.nome}</p>
                  <p className="text-sm text-suave">
                    Compra {diaMes(l.compra)} · venceu {diaMes(l.vencimento)} ·{" "}
                    <span className="font-semibold text-atrasado">
                      <span className="num">{l.diasAtraso}</span> dias
                    </span>
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className="num text-xl text-atrasado">{moeda(l.vencido)}</span>
                  <Selo tom="atrasado">Atrasado</Selo>
                </div>
              </div>
              {l.saldo > l.vencido && (
                <p className="text-xs text-suave">
                  Deve ao todo <span className="num text-tinta">{moeda(l.saldo)}</span>
                </p>
              )}
              <div className="rounded-2xl bg-fundo p-4">
                <p className="mb-2 text-xs font-semibold tracking-wide text-suave uppercase">Pagamentos</p>
                {ultimos.length === 0 ? (
                  <p className="text-sm text-tinta">Nenhum desde {diaMes(l.compra)}</p>
                ) : (
                  <ul className="flex flex-col gap-1 text-sm">
                    {ultimos.map((p) => (
                      <li key={p.id} className="flex justify-between gap-4">
                        <span className="text-suave">
                          {diaMes(p.data)} · {NOME_FORMA[p.forma]}
                        </span>
                        <span className="num text-tinta">{moeda(p.valor)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <BotaoCobrar clienteId={l.cliente.id} />
                <Ir
                  href={`/clientes/ficha?id=${l.cliente.id}`}
                  className="pressiona inline-flex h-12 items-center justify-center gap-2 rounded-full px-4 font-semibold text-naval hover:bg-fundo"
                >
                  Ver ficha <ArrowRight size={16} />
                </Ir>
              </div>
            </motion.li>
          );
        })}
        {lista.length === 0 && (
          <li className="cartao p-8 text-center text-suave lg:col-span-2">Ninguém em atraso</li>
        )}
      </ul>
    </div>
  );
}
