"use client";
// C2 Ficha do cliente (R40, R41, R42, R43): quanto deve e desde quando,
// o que compra, as notas que vão para o Radar e o histórico com o
// evento "conta zerada". Inativar tira da rota e da lista principal.
import {
  ArrowRight,
  CircleCheck,
  MapPin,
  MessageCircle,
  Pencil,
  ShoppingBag,
  UserPlus,
  UserX,
  Wallet,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { acharCliente, fiadoDo, fichaDo, situacaoDo, type EventoFicha } from "@/lib/dados/consultas";
import { useLoja } from "@/lib/dados/loja";
import { diaMes, dataCurta, haQuanto, mesAno, somarDias } from "@/lib/domain/datas";
import { textoRepeticao } from "@/lib/domain/rotas";
import { tipoDocumento } from "@/lib/domain/enderecos";
import { linkMapa, linkWhatsApp, moeda, moedaCurta, NOME_DOCUMENTO, NOME_FORMA, nomeComCodigo, oi } from "@/lib/formato";
import { FolhaCliente } from "../clientes/form-cliente";
import { AvatarCliente } from "../imagens";
import { CartaoNota, NovaNota } from "../clientes/notas";
import { CabecalhoPagina, Indicador, Painel } from "../ds";
import { BotaoCobrar, FolhaReceber } from "../fiado/receber";
import { Ir, Tela } from "../nav";
import { FolhaVenda } from "../venda/folha-venda";
import { Botao, BotaoRedondo, ComDica, cx, entrada, NumeroVivo, Selo } from "../ui";

export function TelaFichaCliente() {
  const id = useSearchParams().get("id");
  return (
    <Tela chave={id ?? "sem-cliente"}>
      <Ficha id={id} />
    </Tela>
  );
}

function Ficha({ id }: { id: string | null }) {
  const { estado, agir, hoje } = useLoja();
  const reduzir = useReducedMotion();
  const [editar, setEditar] = useState(false);
  const [receber, setReceber] = useState<string | null>(null);
  const [pedido, setPedido] = useState<string | null>(null);
  const [confirmarInativo, setConfirmarInativo] = useState(false);
  const [historicoTodo, setHistoricoTodo] = useState(false);
  const c = acharCliente(estado, id);

  if (!c) {
    return (
      <div className="grade gap-y-6 pt-6 md:pt-8">
        <CabecalhoPagina
          className="tudo"
          voltar={{ href: "/clientes", rotulo: "Voltar para clientes" }}
          titulo="Cliente não encontrado"
        />
      </div>
    );
  }

  const fiado = fiadoDo(estado, c.id, hoje);
  const sit = situacaoDo(estado, c.id, hoje);
  const ficha = fichaDo(estado, c.id, hoje);
  const notas = estado.observacoes
    .filter((o) => o.clienteId === c.id)
    .sort((a, b) => Number(a.resolvida ?? false) - Number(b.resolvida ?? false) || b.data.localeCompare(a.data));
  const rota = estado.rotas.find((r) => r.id === c.rotaId);
  const inativo = !c.ativo || sit.inativo;
  const ano = hoje.slice(0, 4);
  const ultimo = ficha.vendas.at(0);
  const atrasado = fiado.status === "atrasado";
  const compraAtrasada = fiado.compras.find((x) => x.vencimento < hoje);
  const mensagemVolta = `${oi(c.contato)} Aqui é o Renato, da Rekicola. Faz tempo que não passo aí${c.cidade ? ` em ${c.cidade}` : ""}. Vou estar na região ${dataCurta(somarDias(hoje, 7))}. Precisa de alguma coisa?`;

  const eventos = historicoTodo ? ficha.historico : ficha.historico.slice(0, 10);

  return (
    <div className="grade gap-y-6 pt-6 pb-12 md:pt-8">
      <motion.div {...entrada(0, reduzir)} className="tudo">
        <CabecalhoPagina
          voltar={{ href: "/clientes", rotulo: "Voltar para clientes" }}
          titulo={c.nome}
          inicio={<AvatarCliente cliente={c} tamanho={48} className="max-sm:hidden" />}
          linha={[c.bairro, c.cidade].filter(Boolean).join(", ") + (c.documento ? ` · ${tipoDocumento(c.documento) ?? "CNPJ"} ${c.documento}` : "")}
          acoes={
            <>
              {/* No celular o avatar desce para cá, para o nome não espremer */}
              <span className="flex min-w-0 flex-1 items-center gap-2 sm:hidden">
                <AvatarCliente cliente={c} tamanho={40} />
                <span className="truncate text-sm text-suave">{c.contato ? `Fala com ${c.contato}` : "Sem contato"}</span>
              </span>
              <Botao variante="contorno" onClick={() => setEditar(true)}>
                <Pencil size={16} /> Editar
              </Botao>
            </>
          }
        />
      </motion.div>

      {(inativo || sit.inativaEm || sit.chamarDeVolta) && (
        <motion.div {...entrada(1, reduzir)} className="tudo">
          <ComDica rotulo="Quando o cliente fica inativo" dica="Com 5 meses sem comprar, sai da rota e da lista principal.">
            {(botao) => (
              <div className="flex flex-wrap items-center gap-2">
                {inativo ? (
                  <Selo tom="atrasado">Inativo{c.inativadoEm ? ` desde ${diaMes(c.inativadoEm)}` : ""}</Selo>
                ) : sit.inativaEm ? (
                  <Selo tom="atrasado">Vira inativo em {sit.inativaEm} dias</Selo>
                ) : null}
                {(inativo && !c.inativadoEm) || (!inativo && sit.inativaEm) ? botao : null}
                {sit.chamarDeVolta && !inativo && <Selo tom="neutro">{sit.diasSemComprar} dias sem comprar</Selo>}
                {c.chamadas?.length ? (
                  <span className="text-sm text-suave">Chamado de volta {diaMes(c.chamadas.at(-1)!)}</span>
                ) : null}
              </div>
            )}
          </ComDica>
        </motion.div>
      )}

      <div className="col-span-4 flex min-w-0 flex-col gap-6 lg:col-span-7">
        {/* Quanto deve (ou em dia), com as ações da visita */}
        <motion.section {...entrada(2, reduzir)} className="cartao flex flex-col gap-6 p-4 lg:p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-sm text-suave">{fiado.saldo > 0 ? "Deve" : fiado.credito > 0 ? "Crédito" : "Fiado"}</p>
              {fiado.saldo > 0 ? (
                <p className={cx("num text-4xl", atrasado ? "text-atrasado" : "text-naval")}>
                  <NumeroVivo valor={fiado.saldo} formatar={moeda} />
                </p>
              ) : fiado.credito > 0 ? (
                <>
                  <p className="num text-4xl text-turquesa-700">
                    <NumeroVivo valor={fiado.credito} formatar={moeda} />
                  </p>
                  <p className="text-sm text-suave">Pagou a mais: abate na próxima compra</p>
                </>
              ) : (
                <p className="num text-4xl text-turquesa-700">Em dia</p>
              )}
              {compraAtrasada ? (
                <p className="text-sm text-atrasado">
                  Venceu {diaMes(compraAtrasada.vencimento)} · {fiado.diasAtraso} dias de atraso
                </p>
              ) : fiado.saldo > 0 && fiado.vence ? (
                <p className="text-sm text-suave">Vence {diaMes(fiado.vence)}</p>
              ) : null}
            </div>
            {fiado.saldo > 0 && (
              <Selo tom={atrasado ? "atrasado" : "neutro"}>{atrasado ? "Atrasado" : "Em aberto"}</Selo>
            )}
          </div>

          {(fiado.ultimoZerado || ficha.maiorSaldo > 0) && (
            <div className="flex flex-col gap-4 rounded-2xl bg-fundo p-4">
              <ComDica
                rotulo="Como contam estes números"
                dica={
                  fiado.ultimoZerado
                    ? "Fiado comprado e pago desde a última vez que zerou. Maior saldo: o máximo que já deveu."
                    : "Todo o fiado comprado e pago. Maior saldo: o máximo que já deveu."
                }
              >
                {(botao) => (
                  <p className="flex items-center gap-1 text-sm text-tinta">
                    {fiado.ultimoZerado ? (
                      <span>
                        Zerou em <span className="font-semibold">{diaMes(fiado.ultimoZerado)}</span>
                        <span className="text-suave"> · {haQuanto(fiado.ultimoZerado, hoje)}</span>
                      </span>
                    ) : fiado.saldo > 0 ? (
                      <span className="text-atrasado">Nunca zerou</span>
                    ) : (
                      <span>Sempre pagou</span>
                    )}
                    {botao}
                  </p>
                )}
              </ComDica>
              <dl className="grid grid-cols-3 gap-4">
                <Numero rotulo="Comprou" valor={moedaCurta(ficha.desdeZerado.comprou)} />
                <Numero rotulo="Pagou" valor={moedaCurta(ficha.desdeZerado.pagou)} />
                <Numero rotulo="Maior saldo" valor={moedaCurta(ficha.maiorSaldo)} />
              </dl>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {fiado.saldo > 0 ? (
              <BotaoCobrar clienteId={c.id} />
            ) : sit.chamarDeVolta && c.whatsapp ? (
              <a
                href={linkWhatsApp(c.whatsapp, mensagemVolta)}
                target="_blank"
                rel="noreferrer"
                onClick={() => agir({ tipo: "chamar_de_volta", clienteId: c.id, data: hoje })}
                className="pressiona inline-flex h-12 items-center gap-2 rounded-full bg-white px-4 font-semibold text-naval ring-1 ring-inset ring-linha"
              >
                <MessageCircle size={16} /> Chamar de volta
              </a>
            ) : c.whatsapp ? (
              <BotaoRedondo rotulo={`WhatsApp de ${c.nome}`} href={linkWhatsApp(c.whatsapp, `${oi(c.contato)} Aqui é o Renato, da Rekicola.`)}>
                <MessageCircle size={24} />
              </BotaoRedondo>
            ) : null}
            {fiado.saldo > 0 && (
              <Botao variante="contorno" onClick={() => setReceber(c.id)}>
                <Wallet size={16} /> Receber
              </Botao>
            )}
            {!inativo && (
              <Ir
                href={`/venda?cliente=${c.id}`}
                className="group pressiona ml-auto inline-flex h-12 items-center gap-2 rounded-full bg-naval px-6 font-semibold text-white hover:bg-naval-700"
              >
                <ShoppingBag size={16} className="transition-transform group-hover:-rotate-12" /> Vender
              </Ir>
            )}
          </div>
        </motion.section>

        {/* R42: comprou no ano, pedidos, o que mais compra */}
        <motion.div {...entrada(3, reduzir)} className="grid grid-cols-2 gap-4 lg:gap-6">
          <Indicador rotulo={`Comprou em ${ano}`} valor={moedaCurta(ficha.comprouNoAno)} linha={ultimo ? `último pedido ${diaMes(ultimo.data)}` : "nenhum pedido"} />
          <Indicador
            rotulo="Pedidos no ano"
            valor={ficha.pedidosNoAno}
            linha={ficha.pedidosNoAno ? `média ${moedaCurta(ficha.ticketMedio)}` : "—"}
          />
          <div className="cartao col-span-2 flex min-w-0 flex-col gap-4 p-4 lg:p-6">
            <p className="text-sm font-medium text-suave">Mais compra</p>
            {ficha.maisCompra.length === 0 ? (
              <p className="text-sm text-suave">Nada ainda</p>
            ) : (
              <ol className="flex flex-col gap-2">
                {ficha.maisCompra.map((p, i) => (
                  <li key={p.nome} className="flex min-w-0 items-center gap-4">
                    <span className={cx("num grid size-8 shrink-0 place-items-center rounded-xl text-sm", i === 0 ? "bg-naval text-white" : "bg-fundo text-naval")}>
                      {p.sku ?? "·"}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-tinta">{p.nome}</span>
                    <span className="num shrink-0 text-sm text-naval">{p.qtd} un</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </motion.div>

        {/* R43: observações e oportunidades → Radar */}
        <motion.div {...entrada(4, reduzir)}>
          <Painel
            titulo="Notas"
            acao={
              <Ir href="/radar" className="group inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold text-naval hover:bg-fundo">
                Ver no Radar <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
              </Ir>
            }
          >
            <NovaNota clienteId={c.id} />
            {notas.length > 0 && (
              <ul className="flex flex-col gap-2">
                {notas.map((n) => (
                  <li key={n.id}>
                    <CartaoNota nota={n} />
                  </li>
                ))}
              </ul>
            )}
          </Painel>
        </motion.div>

        {/* R42: histórico com "conta zerada" */}
        <motion.div {...entrada(5, reduzir)}>
          <Painel titulo="Histórico" detalhe={`${ficha.vendas.length} pedidos · ${estado.pagamentos.filter((p) => p.clienteId === c.id).length} pagamentos`}>
            {ficha.historico.length === 0 ? (
              <p className="py-4 text-center text-sm text-suave">Nada ainda</p>
            ) : (
              <ol className="flex flex-col">
                {eventos.map((ev, i) => {
                  const novoMes = i === 0 || eventos[i - 1].data.slice(0, 7) !== ev.data.slice(0, 7);
                  return (
                    <li key={`${ev.tipo}-${ev.data}-${i}`} className="flex flex-col">
                      {novoMes && (
                        <p className={cx("pb-2 text-xs font-semibold tracking-wide text-suave uppercase", i > 0 && "pt-4")}>
                          {mesAno(ev.data)}
                        </p>
                      )}
                      {ev.tipo === "venda" ? (
                        <button
                          type="button"
                          onClick={() => setPedido(ev.venda.id)}
                          aria-label={`Ver o pedido de ${moeda(ev.venda.total)} de ${diaMes(ev.data)}`}
                          className="pressiona w-full rounded-2xl text-left hover:bg-fundo"
                        >
                          <Evento ev={ev} />
                        </button>
                      ) : (
                        <Evento ev={ev} />
                      )}
                    </li>
                  );
                })}
              </ol>
            )}
            {ficha.historico.length > 10 && (
              <Botao variante="fantasma" onClick={() => setHistoricoTodo((v) => !v)}>
                {historicoTodo ? "Mostrar menos" : `Ver tudo (${ficha.historico.length})`}
              </Botao>
            )}
          </Painel>
        </motion.div>
      </div>

      {/* Dados do cadastro */}
      <div className="col-span-4 flex min-w-0 flex-col gap-6 lg:col-span-5">
        <motion.div {...entrada(3, reduzir)} className="lg:sticky lg:top-[calc(var(--faixa,0px)+32px)]">
          <Painel titulo="Dados">
            <dl className="flex flex-col">
              <Dado rotulo="Quem atende">{c.contato || "—"}</Dado>
              <Dado rotulo="WhatsApp">{c.whatsapp ? formatarFone(c.whatsapp) : "—"}</Dado>
              {c.pagamentoCom && <Dado rotulo="Pagamento com">{c.pagamentoCom}</Dado>}
              {c.documento && <Dado rotulo={tipoDocumento(c.documento) ?? "CNPJ"}>{c.documento}</Dado>}
              <Dado
                rotulo="Endereço"
                fim={
                  <BotaoRedondo tamanho="p" rotulo="Abrir no mapa" href={linkMapa(c.lat, c.lng)}>
                    <MapPin size={16} />
                  </BotaoRedondo>
                }
              >
                <span className="block">
                  {[c.endereco?.rua, c.endereco?.numero].filter(Boolean).join(", ") || "Sem rua"}
                  {c.endereco?.complemento ? ` · ${c.endereco.complemento}` : ""}
                </span>
                <span className="block text-suave">
                  {[c.bairro, c.cidade && `${c.cidade}${c.endereco?.uf ? `/${c.endereco.uf}` : ""}`, c.endereco?.cep].filter(Boolean).join(" · ")}
                </span>
                {c.endereco?.referencia && <span className="block text-suave">{c.endereco.referencia}</span>}
              </Dado>
              <Dado rotulo="Região da rota">
                {rota ? (
                  <span className="inline-flex items-center gap-2">
                    <span aria-hidden className="size-2 rounded-full" style={{ background: rota.cor }} />
                    {rota.nome} <span className="text-suave">· {textoRepeticao(rota.repeticao)}</span>
                  </span>
                ) : (
                  "Sem rota fixa"
                )}
              </Dado>
              {c.obs && <Dado rotulo="Observação">{c.obs}</Dado>}
              <Dado rotulo="Último pedido">
                {ultimo ? `${diaMes(ultimo.data)} · ${moeda(ultimo.total)} · ${NOME_FORMA[ultimo.forma]}` : "Nunca comprou"}
              </Dado>
              {c.desde && <Dado rotulo="Cliente desde">{diaMes(c.desde)}/{c.desde.slice(0, 4)}</Dado>}
            </dl>
          </Painel>

          <div className="pt-4">
            {inativo ? (
              <Botao
                variante="contorno"
                className="w-full"
                onClick={() => agir({ tipo: "reativar_cliente", clienteId: c.id, data: hoje })}
              >
                <UserPlus size={16} /> Reativar cliente
              </Botao>
            ) : confirmarInativo ? (
              <div className="cartao flex flex-col gap-4 p-4">
                <p className="text-sm text-tinta">Sai da rota e vai para Inativos</p>
                {fiado.credito > 0 && (
                  <p className="text-sm font-semibold text-atrasado" role="alert">
                    Este cliente tem {moeda(fiado.credito)} de crédito guardado.
                  </p>
                )}
                <div className="flex gap-2">
                  <Botao variante="contorno" className="flex-1" onClick={() => setConfirmarInativo(false)}>
                    Cancelar
                  </Botao>
                  <Botao
                    variante="perigo"
                    className="flex-1"
                    onClick={() => {
                      agir({ tipo: "inativar_cliente", clienteId: c.id, data: hoje });
                      setConfirmarInativo(false);
                    }}
                  >
                    Inativar
                  </Botao>
                </div>
              </div>
            ) : (
              <Botao variante="fantasma" className="w-full text-suave hover:text-atrasado" onClick={() => setConfirmarInativo(true)}>
                <UserX size={16} /> Inativar cliente
              </Botao>
            )}
          </div>
        </motion.div>
      </div>

      <FolhaCliente aberta={editar} aoFechar={() => setEditar(false)} inicial={c} />
      <FolhaReceber clienteId={receber} aoFechar={() => setReceber(null)} />
      <FolhaVenda vendaId={pedido} aoFechar={() => setPedido(null)} />
    </div>
  );
}

function Numero({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="min-w-0">
      <dt className="truncate text-xs text-suave">{rotulo}</dt>
      <dd className="num truncate text-lg text-naval">{valor}</dd>
    </div>
  );
}

function Dado({ rotulo, children, fim }: { rotulo: string; children: ReactNode; fim?: ReactNode }) {
  return (
    <div className="flex min-w-0 items-start gap-4 py-3 shadow-[inset_0_-1px_0_var(--color-linha)] last:shadow-none">
      <div className="min-w-0 flex-1">
        <dt className="text-xs text-suave">{rotulo}</dt>
        <dd className="text-sm text-pretty break-words text-tinta">{children}</dd>
      </div>
      {fim}
    </div>
  );
}

function formatarFone(d: string) {
  if (d.length < 10) return d;
  return `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}`;
}

const STATUS = {
  pago: { tom: "ok", texto: "Pago" },
  parcial: { tom: "neutro", texto: "Parcial" },
  aberto: { tom: "neutro", texto: "Aberto" },
  cancelado: { tom: "neutro", texto: "Cancelado" },
} as const;

function Evento({ ev }: { ev: EventoFicha }) {
  const { hoje } = useLoja();
  let icone: ReactNode;
  let titulo: ReactNode;
  let meta: ReactNode = null;
  let fim: ReactNode = null;
  let destaque = false;

  switch (ev.tipo) {
    case "venda": {
      const v = ev.venda;
      const vencido = v.forma === "fiado" && ev.aberto > 0 && (v.vencimento ?? v.data) < hoje;
      icone = <ShoppingBag size={16} />;
      titulo = (
        <span className={cx(ev.status === "cancelado" && "line-through")}>
          Pedido de {moeda(v.total)}
        </span>
      );
      meta = (
        <>
          <span className="block truncate">
            {diaMes(v.data)} · {NOME_FORMA[v.forma]}
            {v.documento !== "sem_nota" ? ` · ${NOME_DOCUMENTO[v.documento]}` : ""}
            {ev.status === "parcial" ? ` · falta ${moeda(ev.aberto)}` : ""}
            {ev.status === "cancelado" && v.motivoCancelamento ? ` · ${v.motivoCancelamento}` : ""}
          </span>
          <span className="block truncate">{v.itens.map((i) => `${i.qtd}× ${nomeComCodigo(i)}`).join(", ")}</span>
        </>
      );
      fim = <Selo tom={vencido ? "atrasado" : STATUS[ev.status].tom}>{vencido ? "Atrasado" : STATUS[ev.status].texto}</Selo>;
      break;
    }
    case "pagamento":
      icone = <Wallet size={16} />;
      titulo = `Pagou ${moeda(ev.pagamento.valor)}`;
      meta = `${diaMes(ev.data)} · ${NOME_FORMA[ev.pagamento.forma]}${ev.saldoDepois > 0 ? ` · resta ${moeda(ev.saldoDepois)}` : ""}`;
      break;
    case "zerou":
      icone = <CircleCheck size={16} />;
      titulo = "Conta zerada";
      meta = diaMes(ev.data);
      destaque = true;
      break;
    case "chamada":
      icone = <MessageCircle size={16} />;
      titulo = "Chamado para voltar";
      meta = `${diaMes(ev.data)} · WhatsApp`;
      break;
    case "cadastro":
      icone = <UserPlus size={16} />;
      titulo = "Virou cliente";
      meta = diaMes(ev.data);
      break;
  }

  return (
    <div className={cx("flex min-w-0 items-start gap-4 rounded-2xl px-2 py-3", destaque && "bg-turquesa-50")}>
      <span
        className={cx(
          "grid size-8 shrink-0 place-items-center rounded-full",
          destaque ? "bg-turquesa text-white" : "bg-fundo text-naval",
        )}
      >
        {icone}
      </span>
      <div className="min-w-0 flex-1">
        <p className={cx("text-sm font-semibold", destaque ? "text-turquesa-700" : "text-tinta")}>{titulo}</p>
        {meta && <div className="text-sm text-suave">{meta}</div>}
      </div>
      {fim && <div className="shrink-0">{fim}</div>}
    </div>
  );
}
