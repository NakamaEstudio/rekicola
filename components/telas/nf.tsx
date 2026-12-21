"use client";
// G1 Conferir NF e G2 NF a emitir (R23, R24, R35, R36, R51).
// A lista vem de filaNF: toda venda ou recebimento com NF ou cupom, seja
// qual for a forma. A contadora abre cada uma, copia CNPJ e valor, confere
// os produtos e marca emitida (com número opcional) ou "não precisa de NF".
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "motion/react";
import { Check, ChevronRight, Copy, FileText, Receipt, Undo2 } from "lucide-react";
import { useEffect, useState } from "react";
import { cliente } from "@/lib/dados/consultas";
import { filaNF, numeroPedido, type EntradaNF } from "@/lib/dados/fiscal";
import { useLoja } from "@/lib/dados/loja";
import { mesDe, periodoAnterior, type Periodo } from "@/lib/dados/relatorios";
import { dataCurta, diaMes } from "@/lib/domain/datas";
import { arredondar } from "@/lib/domain/preco";
import { moeda, NOME_DOCUMENTO, NOME_FORMA } from "@/lib/formato";
import { CabecalhoPagina, FaixaRolavel, Indicador, Ladrilho, Painel } from "../ds";
import { Botao, Chip, ComDica, cx, entrada, Folha, NumeroVivo, RodapeFolha, Rotulo, saida, Selo, useCelular } from "../ui";

type Aba = "a_emitir" | "emitidas";
type Escolha = "mes" | "anterior" | "tudo";

export function TelaNF() {
  const { estado, hoje } = useLoja();
  const reduzir = useReducedMotion();
  const celular = useCelular();
  const [aba, setAba] = useState<Aba>("a_emitir");
  const [escolha, setEscolha] = useState<Escolha>("mes");
  const [aberta, setAberta] = useState<string | null>(null);
  const [aviso, setAviso] = useState<{ chave: string; texto: string } | null>(null);

  const mes = mesDe(hoje);
  const periodo: Periodo =
    escolha === "mes"
      ? { de: mes.de, ate: hoje }
      : escolha === "anterior"
        ? periodoAnterior("mes", mes)
        : { de: "2000-01-01", ate: hoje };

  const fila = filaNF(estado);
  // Pendente não some por ser de mês passado: entra tudo até o fim do período.
  const aEmitir = fila.filter((x) => x.status === "a_emitir" && x.data <= periodo.ate);
  const emitidas = fila
    .filter((x) => x.status !== "a_emitir" && x.data >= periodo.de && x.data <= periodo.ate)
    .sort((a, b) => (b.emissao?.data ?? b.data).localeCompare(a.emissao?.data ?? a.data));
  const lista = aba === "a_emitir" ? aEmitir : emitidas;
  const totalAEmitir = arredondar(aEmitir.reduce((s, x) => s + x.valor, 0));
  const totalEmitidas = arredondar(emitidas.filter((x) => x.status === "emitida").reduce((s, x) => s + x.valor, 0));
  const dispensadas = emitidas.filter((x) => x.status === "dispensada").length;
  const atual = fila.find((x) => x.chave === aberta) ?? null;

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 5000);
    return () => clearTimeout(t);
  }, [aviso]);

  const ESCOLHAS: { id: Escolha; rotulo: string }[] = [
    { id: "mes", rotulo: "Este mês" },
    { id: "anterior", rotulo: "Mês passado" },
    { id: "tudo", rotulo: "Tudo" },
  ];

  return (
    <div className="grade gap-y-6 pt-6 pb-12 md:pt-8">
      <motion.div {...entrada(0, reduzir)} className="tudo flex flex-col gap-4">
        <CabecalhoPagina
          titulo="Conferir NF"
          linha={escolha === "tudo" ? "Tudo até hoje" : `${diaMes(periodo.de)} a ${diaMes(periodo.ate)}`}
          acoes={
            !celular && (
              <div className="flex gap-2">
                {ESCOLHAS.map((e) => (
                  <Chip key={e.id} ativo={escolha === e.id} onClick={() => setEscolha(e.id)}>
                    {e.rotulo}
                  </Chip>
                ))}
              </div>
            )
          }
        />
        {celular && (
          <FaixaRolavel>
            {ESCOLHAS.map((e) => (
              <Chip key={e.id} ativo={escolha === e.id} onClick={() => setEscolha(e.id)}>
                {e.rotulo}
              </Chip>
            ))}
          </FaixaRolavel>
        )}
      </motion.div>

      <div className="col-span-4 flex flex-col gap-4 lg:col-span-7">
        <motion.div {...entrada(1, reduzir)}>
          <Abas
            aba={aba}
            aoMudar={setAba}
            itens={[
              { id: "a_emitir", rotulo: "A emitir", n: aEmitir.length },
              { id: "emitidas", rotulo: "Emitidas", n: emitidas.length },
            ]}
          />
        </motion.div>

        <AnimatePresence mode="popLayout" initial={false}>
          {aba === "a_emitir" ? (
            <motion.div
              key="total"
              initial={reduzir ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="cartao p-4 lg:p-6"
            >
              <ComDica rotulo="Nota fiscal ou cupom fiscal" dica={DICA_DOCUMENTO}>
                {(botao) => (
                  <div>
                    <p className="text-sm text-suave">Total</p>
                    <NumeroVivo valor={totalAEmitir} formatar={moeda} className="num block text-3xl text-naval" />
                    <p className="flex items-center gap-1 text-sm text-suave">
                      <span>
                        {contar(aEmitir.filter((x) => x.documento === "nf").length, "nota", "notas")} ·{" "}
                        {contar(aEmitir.filter((x) => x.documento === "cupom").length, "cupom", "cupons")}
                      </span>
                      {botao}
                    </p>
                  </div>
                )}
              </ComDica>
            </motion.div>
          ) : (
            <motion.div
              key="emitidas"
              initial={reduzir ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="cartao flex items-end justify-between gap-4 p-4 lg:p-6"
            >
              <div className="min-w-0">
                <p className="text-sm text-suave">Total</p>
                <NumeroVivo valor={totalEmitidas} formatar={moeda} className="num block text-3xl text-naval" />
              </div>
              {dispensadas > 0 && (
                <p className="shrink-0 text-right text-xs text-suave">
                  <span className="num">{dispensadas}</span> sem NF
                </p>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        <LayoutGroup>
          <motion.ul layout className="flex flex-col gap-2">
            <AnimatePresence initial={false} mode="popLayout">
              {lista.map((x, i) => (
                <motion.li key={x.chave} layout {...entrada(i, reduzir)} exit={saida}>
                  <LinhaNF entrada={x} aoAbrir={() => setAberta(x.chave)} />
                </motion.li>
              ))}
            </AnimatePresence>
            {lista.length === 0 && (
              <motion.li
                key="vazio"
                initial={reduzir ? false : { opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex flex-col items-center gap-2 rounded-3xl bg-white p-8 text-center ring-1 ring-linha ring-inset"
              >
                <span className="grid size-12 place-items-center rounded-full bg-turquesa-50 text-turquesa-700">
                  <Check size={24} />
                </span>
                <p className="font-semibold text-tinta">
                  {aba === "a_emitir" ? "Nada para emitir" : "Nenhuma nota no período"}
                </p>
              </motion.li>
            )}
          </motion.ul>
        </LayoutGroup>
      </div>

      {!celular && (
        <aside className="hidden lg:col-span-5 lg:block">
          <div className="sticky top-8 flex flex-col gap-4">
            <Indicador
              rotulo="Esperando NF"
              valor={aEmitir.length}
              linha={aEmitir.length ? `mais antiga ${diaMes(aEmitir[aEmitir.length - 1].data)}` : undefined}
            />
            <Painel titulo="Por forma">
              <ul className="flex flex-col gap-2 text-sm">
                {porForma(aEmitir).map(([f, v]) => (
                  <li key={f} className="flex items-center justify-between gap-4">
                    <span className="text-suave">{NOME_FORMA[f]}</span>
                    <span className="num text-tinta">{moeda(v)}</span>
                  </li>
                ))}
                {aEmitir.length === 0 && <li className="text-suave">Nada pendente</li>}
              </ul>
            </Painel>
          </div>
        </aside>
      )}

      <Folha aberta={atual !== null} aoFechar={() => setAberta(null)} titulo={atual ? tituloFolha(atual) : "NF"}>
        {atual && (
          <DetalheNF
            key={atual.chave}
            entrada={atual}
            aoFeito={(texto) => {
              setAviso({ chave: atual.chave, texto });
              setAberta(null);
            }}
          />
        )}
      </Folha>

      <AvisoDesfazer aviso={aviso} aoFechar={() => setAviso(null)} />
    </div>
  );
}

function tituloFolha(x: EntradaNF) {
  if (x.status === "emitida") return x.documento === "cupom" ? "Cupom emitido" : "NF emitida";
  if (x.status === "dispensada") return "Sem NF";
  return x.documento === "cupom" ? "Cupom a emitir" : "NF a emitir";
}

function porForma(lista: EntradaNF[]) {
  const m = new Map<EntradaNF["forma"], number>();
  for (const x of lista) m.set(x.forma, arredondar((m.get(x.forma) ?? 0) + x.valor));
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}

function Abas({
  aba,
  aoMudar,
  itens,
}: {
  aba: Aba;
  aoMudar: (a: Aba) => void;
  itens: { id: Aba; rotulo: string; n: number }[];
}) {
  return (
    <div role="tablist" className="grid grid-cols-2 rounded-full bg-white p-1 ring-1 ring-linha ring-inset">
      {itens.map((t) => (
        <button
          key={t.id}
          role="tab"
          type="button"
          aria-selected={aba === t.id}
          onClick={() => aoMudar(t.id)}
          className={cx(
            "relative h-10 rounded-full text-sm font-semibold transition-colors",
            aba === t.id ? "text-white" : "text-suave hover:text-naval",
          )}
        >
          {aba === t.id && (
            <motion.span
              layoutId="aba-nf"
              className="absolute inset-0 rounded-full bg-naval"
              transition={{ type: "spring", stiffness: 500, damping: 38 }}
            />
          )}
          <span className="relative">
            {t.rotulo} · <span className="num">{t.n}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

const DICA_DOCUMENTO = (
  <>
    <strong>Nota fiscal:</strong> o cliente pediu, com CNPJ. Sai igual ao pedido.
    <br />
    <strong>Cupom fiscal:</strong> o pagamento pede documento, mas o cliente não pediu nota.
  </>
);

const DOC_CURTO = { nf: "NF", cupom: "Cupom" } as const;

function contar(n: number, um: string, varios: string) {
  return `${n} ${n === 1 ? um : varios}`;
}

function LinhaNF({ entrada: x, aoAbrir }: { entrada: EntradaNF; aoAbrir: () => void }) {
  const { estado } = useLoja();
  const c = cliente(estado, x.clienteId);
  const meta = [
    diaMes(x.data),
    NOME_FORMA[x.forma],
    x.origem === "pagamento" ? "fiado" : numeroPedido(x.origemId).replace("-", "\u2011"), // hífen que não quebra a linha
    DOC_CURTO[x.emissao?.documento ?? x.documento],
  ].join(" · ");
  return (
    <button
      type="button"
      onClick={aoAbrir}
      className="group pressiona flex w-full min-w-0 items-center gap-4 rounded-2xl bg-white p-4 text-left ring-1 ring-linha ring-inset hover:ring-naval/20"
    >
      <Ladrilho tom={x.status === "a_emitir" ? "neutro" : "acento"}>
        {x.status === "a_emitir" ? (
          x.documento === "cupom" ? <Receipt size={24} /> : <FileText size={24} />
        ) : (
          <Check size={24} />
        )}
      </Ladrilho>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 font-semibold text-tinta">{c.nome}</span>
        <span className="line-clamp-2 text-sm text-suave xl:line-clamp-1">{meta}</span>
        {x.status !== "a_emitir" && (
          <span className="block truncate text-xs text-suave">
            {x.status === "dispensada"
              ? `Sem NF · ${diaMes(x.emissao?.data ?? x.data)}`
              : `Emitida${x.emissao?.data ? ` ${diaMes(x.emissao.data)}` : ""}${x.emissao?.numero ? ` · nº ${x.emissao.numero}` : ""}`}
          </span>
        )}
      </span>
      <span className="flex shrink-0 items-center gap-1">
        <span className="num text-base text-tinta">{moeda(x.valor)}</span>
        <ChevronRight size={16} className="text-suave transition-transform group-hover:translate-x-0.5" />
      </span>
    </button>
  );
}

function DetalheNF({ entrada: x, aoFeito }: { entrada: EntradaNF; aoFeito: (texto: string) => void }) {
  const { estado, agir, hoje } = useLoja();
  const c = cliente(estado, x.clienteId);
  const reduzir = useReducedMotion();
  const [documento, setDocumento] = useState<"nf" | "cupom">(x.emissao?.documento ?? x.documento);
  const [numero, setNumero] = useState(x.emissao?.numero ?? "");
  const pendente = x.status === "a_emitir";

  const naNota = arredondar(
    x.itens.reduce((s, i) => s + i.valor, 0),
  );
  const diferenca = arredondar(naNota - x.valor);

  function marcar(status: "emitida" | "dispensada") {
    agir({ tipo: "marcar_nf", origem: x.origem, origemId: x.origemId, status, numero, documento, data: hoje });
    aoFeito(
      status === "dispensada"
        ? `${c.nome}: sem NF`
        : documento === "cupom"
          ? `Cupom de ${c.nome} emitido`
          : `NF de ${c.nome} emitida`,
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="truncate font-titulo text-xl font-bold text-naval">{c.nome}</p>
          <p className="text-sm text-suave">
            {x.origem === "pagamento" ? "Recebido" : "Venda"} {diaMes(x.data)} · {NOME_FORMA[x.forma]}
            {x.origem === "venda" && ` · pedido ${numeroPedido(x.origemId)}`}
          </p>
        </div>
        {x.status === "a_emitir" ? (
          <Selo tom="neutro">Pendente</Selo>
        ) : x.status === "emitida" ? (
          <Selo tom="ok">Emitida</Selo>
        ) : (
          <Selo tom="naval">Sem NF</Selo>
        )}
      </div>

      {pendente && (
        <div role="radiogroup" aria-label="Documento" className="grid grid-cols-2 rounded-full bg-fundo p-1">
          {(["nf", "cupom"] as const).map((d) => (
            <button
              key={d}
              type="button"
              role="radio"
              aria-checked={documento === d}
              onClick={() => setDocumento(d)}
              className={cx("relative h-10 rounded-full text-sm font-semibold", documento === d ? "text-naval" : "text-suave")}
            >
              {documento === d && (
                <motion.span
                  layoutId="doc-nf"
                  className="absolute inset-0 rounded-full bg-white shadow-cartao"
                  transition={{ type: "spring", stiffness: 500, damping: 38 }}
                />
              )}
              <span className="relative">{NOME_DOCUMENTO[d]}</span>
            </button>
          ))}
        </div>
      )}

      <div className="rounded-2xl bg-naval-50 p-4 text-sm text-naval">
        <p className="font-semibold">{x.documento === "nf" ? "Cliente pediu nota fiscal" : "Pagamento pede cupom fiscal"}</p>
        {x.obsContadora && (
          <div className="mt-4">
            <Rotulo className="mb-1">Observação do Renato</Rotulo>
            <p className="text-tinta">{x.obsContadora}</p>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <Copiavel rotulo={c.documento && c.documento.replace(/\D/g, "").length > 11 ? "CNPJ" : "CPF ou CNPJ"} valor={c.documento ?? ""} />
        <Copiavel rotulo={x.origem === "pagamento" ? "Valor recebido" : "Valor da venda"} valor={moeda(x.valor)} copiar={x.valor.toFixed(2).replace(".", ",")} />
      </div>

      <section className="flex flex-col gap-2">
        <Rotulo>Produtos da nota</Rotulo>
        {x.itens.length === 0 ? (
          <ComDica
            rotulo="Por que sem produtos"
            dica="Os produtos destes pedidos já entraram em outras notas."
            className="rounded-2xl bg-fundo p-4"
          >
            {(botao) => <p className="flex items-center gap-1 text-sm text-suave">Emitir só pelo valor {botao}</p>}
          </ComDica>
        ) : (
          <ul className="divide-y divide-linha overflow-hidden rounded-2xl bg-white ring-1 ring-linha ring-inset">
            {x.itens.map((i) => (
              <li key={`${i.vendaId}:${i.indice}`} className="flex min-h-12 items-center gap-2 px-4">
                <span className="min-w-0 flex-1 truncate py-2 text-sm text-tinta">
                  <span className="num">{i.qtd}</span> × {i.sku ? `${i.sku} · ` : ""}
                  {i.nome}
                </span>
                <span className="num shrink-0 text-sm text-tinta">{moeda(i.valor)}</span>
              </li>
            ))}
          </ul>
        )}
        {x.itens.length > 0 && (
          <div className="flex items-center justify-between gap-4 px-2 pt-2">
            <span className="text-sm text-suave">Na nota</span>
            <NumeroVivo valor={naNota} formatar={moeda} className="num text-xl text-naval" />
          </div>
        )}
        {x.itens.length > 0 && (
          <AnimatePresence mode="wait" initial={false}>
            <motion.p
              key={diferenca === 0 ? "bate" : "difere"}
              initial={reduzir ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              className={cx(
                "flex items-center gap-2 rounded-2xl px-4 py-2 text-sm",
                diferenca === 0 ? "bg-turquesa-50 text-turquesa-700" : "bg-fundo text-tinta",
              )}
            >
              {diferenca === 0 ? (
                <>
                  <Check size={16} /> Bate com o valor {x.origem === "pagamento" ? "recebido" : "da venda"}
                </>
              ) : (
                `${moeda(Math.abs(diferenca))} ${diferenca > 0 ? "acima" : "abaixo"} do valor ${x.origem === "pagamento" ? "recebido" : "da venda"}`
              )}
            </motion.p>
          </AnimatePresence>
        )}
      </section>

      {pendente ? (
        <label className="block">
          <span className="mb-2 block text-sm text-suave">{documento === "cupom" ? "Número do cupom" : "Número da NF"} (opcional)</span>
          <input
            value={numero}
            onChange={(e) => setNumero(e.target.value)}
            inputMode="numeric"
            placeholder="Ex.: 001234"
            className="num h-12 w-full rounded-2xl bg-white px-4 text-lg outline-none ring-1 ring-linha ring-inset focus:ring-2 focus:ring-turquesa"
          />
        </label>
      ) : (
        <p className="rounded-2xl bg-fundo p-4 text-sm text-tinta">
          {x.status === "emitida"
            ? !x.emissao
              ? "Já emitida · marcada pelo Renato"
              : `${NOME_DOCUMENTO[x.emissao.documento ?? x.documento]} ${(x.emissao.documento ?? x.documento) === "cupom" ? "emitido" : "emitida"}${x.emissao.data ? ` ${dataCurta(x.emissao.data)}` : ""}${x.emissao.numero ? ` · nº ${x.emissao.numero}` : ""}`
            : `Sem NF${x.emissao?.data ? ` · ${dataCurta(x.emissao.data)}` : ""}`}
        </p>
      )}

      <RodapeFolha>
        {pendente ? (
          <>
            <Botao tamanho="g" className="w-full" onClick={() => marcar("emitida")}>
              <Check size={20} /> Marcar {documento === "cupom" ? "cupom emitido" : "NF emitida"}
            </Botao>
            <Botao variante="fantasma" className="w-full" onClick={() => marcar("dispensada")}>
              Não precisa de NF
            </Botao>
          </>
        ) : (
          x.emissao && (
            <Botao
              variante="contorno"
              tamanho="g"
              className="w-full"
              onClick={() => {
                agir({ tipo: "desfazer_nf", origem: x.origem, origemId: x.origemId });
                aoFeito(`${c.nome} voltou para A emitir`);
              }}
            >
              <Undo2 size={20} /> Voltar para A emitir
            </Botao>
          )
        )}
      </RodapeFolha>
    </div>
  );
}

function Copiavel({ rotulo, valor, copiar }: { rotulo: string; valor: string; copiar?: string }) {
  const [copiado, setCopiado] = useState(false);
  useEffect(() => {
    if (!copiado) return;
    const t = setTimeout(() => setCopiado(false), 1600);
    return () => clearTimeout(t);
  }, [copiado]);
  return (
    <div className="flex min-h-16 items-center gap-4 rounded-2xl bg-white px-4 py-2 ring-1 ring-linha ring-inset">
      <div className="min-w-0 flex-1">
        <p className="text-xs text-suave">{rotulo}</p>
        <p className="num truncate text-base text-tinta">{valor || "Sem cadastro"}</p>
      </div>
      {valor && (
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard?.writeText(copiar ?? valor).catch(() => undefined);
            setCopiado(true);
          }}
          className={cx(
            "pressiona inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors",
            copiado ? "bg-turquesa-50 text-turquesa-700" : "text-naval hover:bg-fundo",
          )}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={copiado ? "ok" : "copiar"}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ duration: 0.12 }}
              className="inline-flex items-center gap-2"
            >
              {copiado ? <Check size={16} /> : <Copy size={16} />}
              {copiado ? "Copiado" : "Copiar"}
            </motion.span>
          </AnimatePresence>
        </button>
      )}
    </div>
  );
}

/** Aviso de baixo depois de marcar, com desfazer (some em 5 s). */
function AvisoDesfazer({
  aviso,
  aoFechar,
}: {
  aviso: { chave: string; texto: string } | null;
  aoFechar: () => void;
}) {
  const { estado, agir } = useLoja();
  const x = aviso ? filaNF(estado).find((e) => e.chave === aviso.chave) : null;
  return (
    <AnimatePresence>
      {aviso && (
        <motion.div
          key={aviso.chave + aviso.texto}
          role="status"
          initial={{ y: 24, opacity: 0, scale: 0.96 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={{ y: 24, opacity: 0 }}
          transition={{ type: "spring", stiffness: 480, damping: 34 }}
          className="nao-imprime fixed inset-x-4 bottom-28 z-50 mx-auto flex max-w-md items-center gap-4 rounded-2xl bg-tinta py-2 pr-2 pl-4 text-sm text-white shadow-flutua md:bottom-8"
        >
          <span className="min-w-0 flex-1 truncate">{aviso.texto}</span>
          {x?.emissao && (
            <button
              type="button"
              onClick={() => {
                agir({ tipo: "desfazer_nf", origem: x.origem, origemId: x.origemId });
                aoFechar();
              }}
              className="pressiona h-10 shrink-0 rounded-full px-4 font-semibold text-turquesa"
            >
              Desfazer
            </button>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
