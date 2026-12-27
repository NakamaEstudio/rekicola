"use client";
// F1 Fechamento do mês, F2 por forma de pagamento e F3 Enviar para a contadora
// (R49, R50, R51, R52). A conta: recebido = vendas pagas na hora + fiado
// recebido no mês; o que ficou em aberto é o fiado vendido no mês que
// ainda não foi pago.
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowRight, BarChart3, ChevronRight, Download, FileSpreadsheet, FileText, MessageCircle, Send } from "lucide-react";
import { useState } from "react";
import { cliente } from "@/lib/dados/consultas";
import { filaNoPeriodo, numeroPedido, valoresDosItens } from "@/lib/dados/fiscal";
import { useLoja } from "@/lib/dados/loja";
import {
  linhasDaPlanilha,
  mesDe,
  paraCSV,
  resumoDoPeriodo,
  vendasNoPeriodo,
  vendasPorForma,
  type Periodo,
} from "@/lib/dados/relatorios";
import type { Estado } from "@/lib/dados/estado";
import { diaMes, mesAno } from "@/lib/domain/datas";
import { linkWhatsApp, moeda, moedaCurta, NOME_DOCUMENTO, NOME_FORMA, pct, nomeComCodigo } from "@/lib/formato";
import { BarraEmpilhada, COR_FORMA, partesPorForma } from "../graficos";
import { CabecalhoPagina, Indicador, Painel } from "../ds";
import { Ir } from "../nav";
import { SeletorMes } from "../seletor-mes";
import { Botao, ComDica, cx, Detalhes, entrada, Folha, NumeroVivo, RodapeFolha, Rotulo, Selo } from "../ui";

export function TelaFechamento() {
  const { estado, hoje } = useLoja();
  const reduzir = useReducedMotion();
  const atual = `${hoje.slice(0, 7)}-01`;
  const [mes, setMes] = useState(atual);
  const [enviar, setEnviar] = useState(false);
  const periodo = mesDe(mes);
  const r = resumoDoPeriodo(estado, periodo);
  const formas = vendasPorForma(estado, periodo);
  const nf = filaNoPeriodo(estado, periodo.de, periodo.ate);
  const nfPendentes = nf.filter((x) => x.status === "a_emitir").length;
  const primeiroMes = estado.vendas.reduce((m, v) => (v.data < m ? v.data : m), hoje).slice(0, 7);
  const ehAtual = mes === atual;
  const p = `${periodo.de}_${periodo.ate}`;

  return (
    <div className="grade gap-y-6 pt-6 pb-12 md:pt-8">
      <motion.div {...entrada(0, reduzir)} className="tudo">
        <CabecalhoPagina
          titulo="Fechamento"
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
          rotulo="Ficou em aberto"
          dica="Fiado das vendas deste mês que ainda não foi pago."
          valor={<NumeroVivo valor={r.ficouEmAberto} formatar={moedaCurta} />}
          linha="fiado do mês"
        />
        <Ir href={`/relatorios/ver?r=clientes&p=${p}`} className="group pressiona block rounded-[inherit]">
          <Indicador
            rotulo="Clientes"
            valor={<NumeroVivo valor={r.clientes} formatar={(v) => String(Math.round(v))} />}
            linha={
              <span className="inline-flex items-center gap-1 font-semibold text-naval">
                ver lista <ChevronRight size={14} className="transition-transform group-hover:translate-x-0.5" />
              </span>
            }
            className="h-full"
          />
        </Ir>
      </motion.div>

      <motion.div {...entrada(2, reduzir)} className="col-span-4 lg:col-span-7">
        <Painel titulo="Por forma de pagamento">
          <BarraEmpilhada partes={partesPorForma(formas)} formatar={moeda} legenda={false} altura={24} />
          <ul className="flex flex-col">
            {formas.filter((f) => f.valor > 0).map((f, i) => {
              const parte = r.vendas > 0 ? f.valor / r.vendas : 0;
              return (
                <motion.li
                  key={f.forma}
                  {...entrada(i + 3, reduzir)}
                  className="flex min-h-16 items-center gap-4 border-b border-linha py-2 last:border-0"
                >
                  <span aria-hidden className="size-3 shrink-0 rounded-full" style={{ backgroundColor: COR_FORMA[f.forma] }} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-tinta">{NOME_FORMA[f.forma]}</span>
                    <span className="block truncate text-xs text-suave">
                      {f.pedidos} {f.pedidos === 1 ? "pedido" : "pedidos"} · {pct(parte)}
                    </span>
                  </span>
                  {f.forma === "pix_pj" && f.valor > 0 && (
                    <Ir href="/nf" className="hidden shrink-0 items-center gap-1 text-xs font-semibold text-naval sm:inline-flex">
                      Entra na NF <ChevronRight size={14} />
                    </Ir>
                  )}
                  {f.forma === "fiado" && r.ficouEmAberto > 0 && <Selo tom="neutro">a receber</Selo>}
                  <NumeroVivo valor={f.valor} formatar={moeda} className="num shrink-0 text-base text-tinta" />
                </motion.li>
              );
            })}
          </ul>
          <Ir
            href={`/fechamento/graficos?mes=${mes}`}
            className="group pressiona inline-flex h-12 items-center justify-center gap-2 rounded-full bg-white px-4 font-semibold text-naval ring-1 ring-inset ring-linha hover:bg-fundo"
          >
            <BarChart3 size={20} /> Ver gráficos
            <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
          </Ir>
        </Painel>
      </motion.div>

      <div className="col-span-4 flex flex-col gap-6 lg:col-span-5">
        <motion.div {...entrada(3, reduzir)}>
          <Painel>
            <ComDica dica="Conta as vendas feitas no mês, recebidas ou não.">
              {(botao) => (
                <h2 className="flex min-h-12 items-center gap-1 font-titulo text-xl font-bold text-naval">Lucro do mês {botao}</h2>
              )}
            </ComDica>
            <dl className="flex flex-col gap-2 text-sm">
              <Conta rotulo="Lucro das vendas" valor={r.lucroVendas} />
              <Conta rotulo="Custos de rota" valor={-r.custosRota.total} />
              <div className="my-1 h-px bg-linha" />
              <Conta rotulo="Lucro líquido" valor={r.lucroLiquido} forte />
            </dl>
          </Painel>
        </motion.div>

        <motion.div {...entrada(4, reduzir)}>
          <Painel titulo="Para a contadora">
            <Ir
              href="/nf"
              className="group pressiona flex min-h-16 items-center gap-4 rounded-2xl bg-white px-4 py-2 ring-1 ring-linha ring-inset hover:ring-naval/20"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-naval-50 text-naval">
                <FileText size={20} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-tinta">Conferir NF do mês</span>
                <span className="block truncate text-xs text-suave">
                  {nf.length} no total · {nfPendentes} a emitir
                </span>
              </span>
              <ChevronRight size={16} className="shrink-0 text-suave transition-transform group-hover:translate-x-0.5" />
            </Ir>
            <Botao tamanho="g" className="w-full" onClick={() => setEnviar(true)}>
              <Send size={20} /> Enviar para a contadora
            </Botao>
          </Painel>
        </motion.div>
      </div>

      <Folha aberta={enviar} aoFechar={() => setEnviar(false)} titulo="Enviar para a contadora">
        <EnviarContador periodo={periodo} />
      </Folha>
    </div>
  );
}

function Conta({ rotulo, valor, forte }: { rotulo: string; valor: number; forte?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className={forte ? "font-semibold text-tinta" : "text-suave"}>{rotulo}</dt>
      <dd>
        <NumeroVivo
          valor={valor}
          formatar={(v) => (v < 0 ? `− ${moeda(-v)}` : moeda(v))}
          className={cx("num", forte ? cx("text-2xl", valor >= 0 ? "text-turquesa-700" : "text-atrasado") : "text-tinta")}
        />
      </dd>
    </div>
  );
}

type Formato = "pdf" | "planilha";

const INCLUI = ["Resumo do mês", "Total por forma de pagamento", "Notas e cupons", "Vendas com produtos"];

/** F3 (R52): PDF para ler ou planilha com uma linha por produto. */
function EnviarContador({ periodo }: { periodo: Periodo }) {
  const { estado } = useLoja();
  const reduzir = useReducedMotion();
  const [formato, setFormato] = useState<Formato>("pdf");
  const [baixou, setBaixou] = useState(false);
  const contador = estado.config.contador;
  const vendas = [...vendasNoPeriodo(estado, periodo)].sort((a, b) => b.data.localeCompare(a.data));
  const exemplo = vendas.slice(0, 2);
  const nome = `rekicola-${periodo.de.slice(0, 7)}`;

  function baixar() {
    if (formato === "planilha") baixarPlanilha(estado, periodo, `${nome}.csv`);
    else imprimirRelatorio(estado, periodo);
    setBaixou(true);
  }

  const r = resumoDoPeriodo(estado, periodo);
  const texto = [
    `Oi${contador.nome ? `, ${contador.nome}` : ""}! Segue o fechamento de ${mesAno(periodo.de)} da Rekicola.`,
    `Vendas: ${moeda(r.vendas)} em ${r.pedidos} pedidos. Recebido: ${moeda(r.recebido)}.`,
    `Mando o arquivo ${formato === "pdf" ? "em PDF" : "da planilha"} aqui na conversa.`,
  ].join(" ");

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Rotulo className="mb-2">Formato</Rotulo>
        <div role="radiogroup" className="grid grid-cols-2 gap-2">
          {(
            [
              ["pdf", "PDF", "Para ler e imprimir", FileText],
              ["planilha", "Planilha", "Abre no Excel", FileSpreadsheet],
            ] as const
          ).map(([id, rotulo, sub, Icone]) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={formato === id}
              onClick={() => {
                setFormato(id);
                setBaixou(false);
              }}
              className={cx(
                "pressiona relative flex flex-col items-start gap-2 rounded-2xl p-4 text-left ring-inset transition-shadow",
                formato === id ? "bg-naval-50 ring-2 ring-naval" : "bg-white ring-1 ring-linha",
              )}
            >
              <Icone size={24} className={formato === id ? "text-naval" : "text-suave"} />
              <span>
                <span className="block font-semibold text-tinta">{rotulo}</span>
                <span className="block text-xs text-suave">{sub}</span>
              </span>
            </button>
          ))}
        </div>
      </div>

      <Detalhes rotulo="Ver conteúdo">
        <div className="flex flex-col gap-6">
          {formato === "pdf" && (
            <ul className="flex flex-col gap-2 text-sm text-tinta">
              {INCLUI.map((t) => (
                <li key={t} className="flex items-start gap-2">
                  <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-turquesa" />
                  {t}
                </li>
              ))}
            </ul>
          )}
          <div>
            <Rotulo className="mb-2">Exemplo</Rotulo>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={formato}
                initial={reduzir ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18 }}
              >
                {formato === "pdf" ? (
                  <div className="flex flex-col gap-2">
                    {exemplo.map((v) => (
                      <div key={v.id} className="rounded-2xl bg-white p-4 ring-1 ring-linha ring-inset">
                        <p className="flex justify-between gap-4 text-sm font-semibold text-tinta">
                          <span className="min-w-0 truncate">
                            Pedido {numeroPedido(v.id)} · {diaMes(v.data)} · {cliente(estado, v.clienteId).nome}
                          </span>
                          <span className="num shrink-0">{moeda(v.total)}</span>
                        </p>
                        <table className="mt-2 w-full text-xs">
                          <thead className="text-suave">
                            <tr>
                              <th className="text-left font-medium">Produto</th>
                              <th className="w-10 text-right font-medium">Qtd</th>
                              <th className="w-20 text-right font-medium">Valor</th>
                            </tr>
                          </thead>
                          <tbody>
                            {v.itens.slice(0, 3).map((i, n) => (
                              <tr key={n}>
                                <td className="max-w-0 truncate pr-2 text-tinta">{nomeComCodigo(i)}</td>
                                <td className="num text-right">{i.qtd}</td>
                                <td className="num text-right">{moeda(valoresDosItens(v)[n])}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        <p className="mt-2 text-xs text-suave">
                          {NOME_FORMA[v.forma]} · {NOME_DOCUMENTO[v.documento]}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-2xl bg-fundo p-4 text-sm text-tinta">
                    Uma linha por produto: pedido, data, cliente, código, quantidade, valor e forma de pagamento.{" "}
                    <span className="text-suave">
                      {linhasDaPlanilha(estado, periodo).length} linhas
                    </span>
                  </p>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </Detalhes>

      <div className="flex items-center gap-4 rounded-2xl bg-white p-4 ring-1 ring-linha ring-inset">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-turquesa-50 text-turquesa-700">
          <MessageCircle size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs text-suave">Enviar para</span>
          <span className="block truncate text-sm font-semibold text-tinta">
            {contador.nome || "Contador"} · WhatsApp
          </span>
        </span>
        <Ir href="/ajustes" className="shrink-0 text-sm font-semibold text-naval">
          Trocar
        </Ir>
      </div>

      <RodapeFolha>
        <AnimatePresence initial={false}>
          {baixou && (
            <motion.p
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden text-center text-xs text-suave"
            >
              {formato === "pdf"
                ? "Escolha “Salvar como PDF” e anexe no WhatsApp"
                : `${nome}.csv está nos downloads. Anexe no WhatsApp`}
            </motion.p>
          )}
        </AnimatePresence>
        <div className="grid grid-cols-2 gap-2">
          <Botao variante="contorno" tamanho="g" onClick={baixar}>
            <Download size={20} /> Baixar
          </Botao>
          <a
            href={linkWhatsApp(contador.whatsapp, texto)}
            target="_blank"
            rel="noreferrer"
            className="pressiona inline-flex h-14 items-center justify-center gap-2 rounded-full bg-naval px-4 font-semibold text-white hover:bg-naval-700"
          >
            <MessageCircle size={20} /> WhatsApp
          </a>
        </div>
      </RodapeFolha>
    </div>
  );
}

function baixarPlanilha(e: Estado, p: Periodo, arquivo: string) {
  const linhas = linhasDaPlanilha(e, p);
  const csv = paraCSV(
    ["Pedido", "Data", "Cliente", "CPF/CNPJ", "Código", "Produto", "Quantidade", "Valor unitário", "Total", "Forma de pagamento", "Documento"],
    linhas.map((l) => [
      l.pedido,
      l.data.split("-").reverse().join("/"),
      l.cliente,
      l.documentoCliente,
      l.codigo,
      l.produto,
      l.qtd,
      l.unitario,
      l.total,
      NOME_FORMA[l.forma],
      NOME_DOCUMENTO[l.documento as keyof typeof NOME_DOCUMENTO] ?? l.documento,
    ]),
  );
  // BOM para o Excel abrir os acentos certos
  const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = arquivo;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** PDF pelo imprimir do navegador: uma página limpa, sem o app em volta. */
function imprimirRelatorio(e: Estado, p: Periodo) {
  const r = resumoDoPeriodo(e, p);
  const formas = vendasPorForma(e, p).filter((f) => f.valor > 0);
  const nf = filaNoPeriodo(e, p.de, p.ate);
  const vendas = [...vendasNoPeriodo(e, p)].sort((a, b) => a.data.localeCompare(b.data));
  const nomeCliente = (id: string) => esc(e.clientes.find((c) => c.id === id)?.nome ?? "");
  const situacao = { a_emitir: "A emitir", emitida: "Emitida", dispensada: "Não precisa" } as const;
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Fechamento ${esc(mesAno(p.de))}</title>
<style>
body{font:12px/1.4 system-ui,sans-serif;color:#0f1b2d;margin:24px}
h1{font-size:20px;margin:0;color:#1b365d}h2{font-size:14px;margin:24px 0 8px;color:#1b365d}
.sub{color:#6b7686;margin:0 0 16px}table{width:100%;border-collapse:collapse}
th,td{text-align:left;padding:4px 6px;border-bottom:1px solid #e5e8ec}th{color:#6b7686;font-weight:600}
.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.kpi{display:flex;gap:24px}.kpi div{flex:1}.kpi b{display:block;font-size:16px}
.pedido{break-inside:avoid;margin-bottom:12px}.pedido p{margin:0 0 4px;font-weight:600}
.aviso{margin-top:24px;color:#6b7686;font-size:10px}
</style></head><body>
<h1>Rekicola · Fechamento de ${esc(mesAno(p.de))}</h1>
<p class="sub">${diaMes(p.de)} a ${diaMes(p.ate)} · CNPJ ${esc(e.config.empresa.cnpj)}</p>
<div class="kpi">
<div>Vendas<b>${moeda(r.vendas)}</b>${r.pedidos} pedidos</div>
<div>Recebido<b>${moeda(r.recebido)}</b>vendas pagas + fiado recebido</div>
<div>Ficou em aberto<b>${moeda(r.ficouEmAberto)}</b>fiado do mês</div>
</div>
<h2>Por forma de pagamento</h2>
<table><tr><th>Forma</th><th class="n">Pedidos</th><th class="n">Valor</th></tr>
${formas.map((f) => `<tr><td>${NOME_FORMA[f.forma]}</td><td class="n">${f.pedidos}</td><td class="n">${moeda(f.valor)}</td></tr>`).join("")}
</table>
<h2>Notas e cupons</h2>
<table><tr><th>Data</th><th>Cliente</th><th>Origem</th><th>Documento</th><th>Situação</th><th class="n">Valor</th></tr>
${nf
  .map(
    (x) =>
      `<tr><td>${diaMes(x.data)}</td><td>${nomeCliente(x.clienteId)}</td><td>${x.origem === "venda" ? `Pedido ${numeroPedido(x.origemId)}` : "Pgto. de fiado"}</td><td>${NOME_DOCUMENTO[x.emissao?.documento ?? x.documento]}</td><td>${situacao[x.status]}${x.emissao?.numero ? ` nº ${esc(x.emissao.numero)}` : ""}</td><td class="n">${moeda(x.valor)}</td></tr>`,
  )
  .join("")}
</table>
<h2>Vendas com produtos</h2>
${vendas
  .map(
    (v) => `<div class="pedido"><p>Pedido ${numeroPedido(v.id)} · ${diaMes(v.data)} · ${nomeCliente(v.clienteId)} · ${moeda(v.total)}</p>
<table><tr><th>Código</th><th>Produto</th><th class="n">Qtd</th><th class="n">Valor</th></tr>
${(() => {
  const valores = valoresDosItens(v);
  return v.itens.map((i, n) => `<tr><td>${esc(i.sku ?? "")}</td><td>${esc(i.nome)}</td><td class="n">${i.qtd}</td><td class="n">${moeda(valores[n])}</td></tr>`).join("");
})()}
</table><div class="sub">${NOME_FORMA[v.forma]} · ${NOME_DOCUMENTO[v.documento]}</div></div>`,
  )
  .join("")}
<p class="aviso">Documento sem valor fiscal. Gerado pelo app da Rekicola.</p>
</body></html>`;
  const janela = window.open("", "_blank");
  if (!janela) return;
  janela.document.write(html);
  janela.document.close();
  janela.focus();
  setTimeout(() => janela.print(), 300);
}
