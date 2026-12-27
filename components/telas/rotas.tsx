"use client";
// A0 Minhas rotas e A8 Calendário (R01, R02, R03): o mês colorido por rota,
// o que tem no dia tocado (com aviso de feriado e mudança de data), o filtro
// por cidade e a lista de rotas com a próxima data.
import { motion, useReducedMotion } from "motion/react";
import { CalendarClock, ChevronRight, Pencil, Plus, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { simples } from "@/lib/busca";
import { rotasAtivas, rotasNaData } from "@/lib/dados/consultas";
import { useLoja } from "@/lib/dados/loja";
import type { Rota } from "@/lib/dados/tipos";
import { type DataISO, dataCurta, dataLonga, mesAno, somarDias, somarMeses } from "@/lib/domain/datas";
import { type Feriado, feriadoEm, textoFeriado } from "@/lib/domain/feriados";
import { aconteceEm, type Escopo, mudarData, origemDe, proximaData, semanasDoMes, textoRepeticao } from "@/lib/domain/rotas";
import { CabecalhoPagina, FaixaRolavel, Linha, PainelLista } from "../ds";
import { Ir } from "../nav";
import { FolhaRota } from "../rota/form-rota";
import { SeletorMes } from "../seletor-mes";
import { Botao, BotaoRedondo, Chip, cx, entrada, Folha, Rotulo, Selo } from "../ui";

type Edicao = { rota?: Rota; inicio: DataISO };
/** Uma data futura de uma rota que vai mudar; em feriado, só ela. */
type Mudanca = { rota: Rota; data: DataISO; feriado?: Feriado };

/** O filtro de cidade fica no aparelho até voltar para "Todas". */
const CHAVE_CIDADE = "rekicola:filtro-cidade";
function cidadeGuardada() {
  try {
    return localStorage.getItem(CHAVE_CIDADE) ?? "";
  } catch {
    return "";
  }
}
function guardarCidade(cidade: string) {
  try {
    if (cidade) localStorage.setItem(CHAVE_CIDADE, cidade);
    else localStorage.removeItem(CHAVE_CIDADE);
  } catch {
    // sem armazenamento: o filtro vale só enquanto a tela está aberta
  }
}
/** "3, 10, 17 e 24" */
const enumerar = (itens: (string | number)[]) =>
  itens.length > 1 ? `${itens.slice(0, -1).join(", ")} e ${itens.at(-1)}` : String(itens[0] ?? "");

const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const contar = (n: number) => `${n} ${n === 1 ? "cliente" : "clientes"}`;

export function TelaRotas() {
  const { estado, agir, hoje } = useLoja();
  const reduzir = useReducedMotion();
  const [mes, setMes] = useState(`${hoje.slice(0, 7)}-01`);
  const [dia, setDia] = useState(hoje);
  const [edicao, setEdicao] = useState<Edicao | null>(null);
  const [mudanca, setMudanca] = useState<Mudanca | null>(null);
  // A tela só existe no navegador (AppNavegador): dá para ler na primeira vez
  const [guardada, setGuardada] = useState(cidadeGuardada);

  const amanha = somarDias(hoje, 1);
  const ativos = estado.clientes.filter((c) => c.ativo);
  const clientesDa = (r: Rota) => ativos.filter((c) => c.rotaId === r.id).length;
  const rotas = rotasAtivas(estado)
    .map((rota) => ({ rota, proxima: proximaData(rota.repeticao, amanha) }))
    // Rota que já acabou (tinha fim) vai para o fim da lista
    .sort((a, b) => (a.proxima ?? "9").localeCompare(b.proxima ?? "9"));
  const semRota = ativos.filter((c) => !c.rotaId).length;
  const doDia = rotasNaData(estado, dia, hoje);
  const primeiro = estado.diasFechados.map((d) => d.data).sort().at(0) ?? hoje;
  const feriadoDoDia = feriadoEm(dia);
  // Rotas que saíram deste dia (mudadas ou puladas): ficam à vista para desfazer
  const tiradas =
    dia > hoje
      ? rotas.flatMap(({ rota }) => (rota.repeticao.excecoes ?? []).filter((x) => x.de === dia).map((excecao) => ({ rota, excecao })))
      : [];

  // Filtro "Cidade": as das rotas e as dos clientes, sem repetir
  const opcoesCidade = [...rotas.flatMap(({ rota }) => rota.cidades), ...ativos.map((c) => c.cidade)]
    .filter((c, i, todas) => c && todas.findIndex((x) => simples(x) === simples(c)) === i)
    .sort((a, b) => a.localeCompare(b));
  // Cidade guardada que não existe mais volta para "Todas"
  const cidade = opcoesCidade.find((c) => simples(c) === simples(guardada)) ?? "";
  const filtrar = (c: string) => {
    setGuardada(c);
    guardarCidade(c);
  };
  /** A rota passa pela cidade: está na lista dela ou tem cliente lá. */
  const passaPor = (r: Rota) =>
    r.cidades.some((c) => simples(c) === simples(cidade)) ||
    ativos.some((c) => c.rotaId === r.id && simples(c.cidade) === simples(cidade));
  const doMes = semanasDoMes(mes)
    .flat()
    .filter((d) => d !== null)
    .map((data) => {
      const todas = rotasNaData(estado, data, hoje);
      return { data, rotas: cidade ? todas.filter(passaPor) : todas };
    });
  const rotasEm = new Map(doMes.map((d) => [d.data, d.rotas]));
  const visitas = cidade ? doMes.filter((d) => d.rotas.length > 0) : [];
  const nomeMes = mesAno(mes).split(" de ")[0];

  // R01: roteiro = uma cidade com seus clientes
  const cidades = [...new Set(ativos.map((c) => c.cidade).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b))
    .map((cidade) => {
      const cs = ativos.filter((c) => c.cidade === cidade);
      const nomes = rotas.filter(({ rota }) => cs.some((c) => c.rotaId === rota.id)).map(({ rota }) => rota.nome);
      return { cidade, n: cs.length, nomes };
    });

  return (
    <div className="grade gap-y-6 pt-6 md:pt-8">
      <motion.div {...entrada(0, reduzir)} className="tudo">
        <CabecalhoPagina
          titulo="Minhas rotas"
          linha={`${rotas.length} ${rotas.length === 1 ? "rota" : "rotas"}${semRota ? ` · ${contar(semRota)} sem rota` : ""}`}
          voltar={{ href: "/rota", rotulo: "Voltar para a rota de hoje" }}
          acoes={
            <Botao onClick={() => setEdicao({ inicio: dia > hoje ? dia : amanha })}>
              <Plus size={24} /> Nova rota
            </Botao>
          }
        />
      </motion.div>

      <motion.section {...entrada(1, reduzir)} aria-label="Calendário" className="col-span-4 flex min-w-0 flex-col gap-4 lg:col-span-6">
        {opcoesCidade.length > 0 && (
          <div className="flex min-w-0 flex-col gap-2">
            <Rotulo>Cidade</Rotulo>
            <FaixaRolavel>
              <Chip ativo={cidade === ""} onClick={() => filtrar("")}>
                Todas
              </Chip>
              {opcoesCidade.map((c) => (
                <Chip key={simples(c)} ativo={cidade === c} onClick={() => filtrar(c)}>
                  {c}
                </Chip>
              ))}
            </FaixaRolavel>
          </div>
        )}
        <div className="flex">
          <SeletorMes mes={mes} aoMudar={setMes} primeiro={primeiro.slice(0, 7)} ultimo={somarMeses(hoje, 12).slice(0, 7)} />
        </div>
        <div className="cartao p-2 lg:p-6">
          <div className="grid grid-cols-7 text-center text-xs font-semibold text-suave" aria-hidden>
            {["D", "S", "T", "Q", "Q", "S", "S"].map((d, i) => (
              <span key={i} className="grid h-8 place-items-center">
                {d}
              </span>
            ))}
          </div>
          {semanasDoMes(mes).map((semana, i) => (
            <div key={i} className="grid grid-cols-7">
              {semana.map((data, j) =>
                data ? (
                  <Dia
                    key={data}
                    data={data}
                    hoje={hoje}
                    ativo={data === dia}
                    rotas={rotasEm.get(data) ?? []}
                    filtrando={cidade !== ""}
                    aoTocar={() => setDia(data)}
                  />
                ) : (
                  <span key={j} />
                ),
              )}
            </div>
          ))}
        </div>

        {cidade && (
          <div className="flex flex-col gap-2" aria-live="polite">
            <p className="text-sm font-semibold text-tinta">
              {visitas.length === 0
                ? `${cidade}: nenhuma visita em ${nomeMes}`
                : `${cidade}: ${visitas.length} ${visitas.length === 1 ? "visita" : "visitas"} em ${nomeMes} (${enumerar(visitas.map((v) => Number(v.data.slice(8))))})`}
            </p>
            {visitas.length > 0 && (
              <ul className="flex flex-col gap-1 text-sm text-suave">
                {visitas.map((v) => (
                  <li key={v.data}>
                    <button type="button" onClick={() => setDia(v.data)} className="pressiona -mx-2 rounded-lg px-2 py-1 text-left hover:bg-fundo">
                      <span className="num font-semibold text-tinta">{dataCurta(v.data)}</span> · {v.rotas.map((r) => r.nome).join(", ")}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="flex flex-col gap-2" aria-live="polite">
          <h2 className="flex min-h-6 flex-wrap items-center gap-2 text-sm font-semibold text-tinta">
            {dataLonga(dia)}
            {feriadoDoDia && (
              <Selo tom={doDia.length > 0 && dia >= hoje ? "atrasado" : "neutro"}>
                {doDia.length > 0 && dia >= hoje && <TriangleAlert size={12} aria-hidden />}
                {textoFeriado(feriadoDoDia)}
              </Selo>
            )}
          </h2>
          {doDia.length === 0 && tiradas.length === 0 && <p className="text-sm text-suave">{dia < hoje ? "Nenhuma rota feita" : "Nenhuma rota"}</p>}
          {doDia.map((r) => (
            <Linha
              key={r.id}
              inicio={<Cor rota={r} />}
              titulo={r.nome}
              meta={dia < hoje ? "Rota feita" : r.cidades.join(" · ")}
              meta2={dia > hoje && origemDe(r.repeticao, dia) !== dia ? `Mudada de ${dataCurta(origemDe(r.repeticao, dia))}` : undefined}
              acoes={
                dia > hoje ? (
                  <Botao variante="contorno" tamanho="p" onClick={() => setMudanca({ rota: r, data: dia, feriado: feriadoDoDia })}>
                    <CalendarClock size={16} /> {feriadoDoDia ? "Mudar só esta data" : "Mudar data"}
                  </Botao>
                ) : undefined
              }
              fim={
                dia === hoje ? (
                  <Ir
                    href="/rota"
                    sentido="volta"
                    className="pressiona inline-flex h-10 items-center gap-1 rounded-full pr-2 pl-4 text-sm font-semibold text-naval ring-1 ring-linha ring-inset hover:bg-fundo"
                  >
                    Abrir <ChevronRight size={16} />
                  </Ir>
                ) : dia > hoje ? (
                  <span className="text-sm text-suave">{contar(clientesDa(r))}</span>
                ) : null
              }
            />
          ))}
          {tiradas.map(({ rota, excecao }) => (
            <Linha
              key={`fora-${rota.id}`}
              className="bg-fundo"
              inicio={<Cor rota={rota} />}
              titulo={<span className="text-suave">{rota.nome}</span>}
              meta={excecao.para ? `Mudada para ${dataCurta(excecao.para)}` : "Não passa nesta data"}
              fim={
                <Botao
                  variante="fantasma"
                  tamanho="p"
                  onClick={() =>
                    agir({ tipo: "mudar_data_rota", rotaId: rota.id, repeticao: mudarData(rota.repeticao, excecao.para ?? dia, dia, "so") })
                  }
                >
                  Desfazer
                </Botao>
              }
            />
          ))}
        </div>
      </motion.section>

      <div className="col-span-4 flex min-w-0 flex-col gap-6 lg:col-span-6">
        <motion.div {...entrada(2, reduzir)}>
          <PainelLista titulo="Rotas">
            {rotas.length === 0 ? (
              <p className="py-4 text-center text-sm text-suave">Nenhuma rota ainda</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {rotas.map(({ rota, proxima }) => (
                  <li key={rota.id}>
                    <Linha
                      inicio={<Cor rota={rota} />}
                      titulo={
                        <>
                          {rota.nome}
                          {rota.id === estado.dia.rotaId && (
                            <Selo tom="ok" className="ml-2 align-middle">
                              Hoje
                            </Selo>
                          )}
                        </>
                      }
                      meta={`${maiuscula(textoRepeticao(rota.repeticao))} · ${contar(clientesDa(rota))}`}
                      meta2={proxima ? `Próxima: ${dataCurta(proxima)}` : "Sem próxima data"}
                      fim={
                        <BotaoRedondo rotulo={`Editar ${rota.nome}`} onClick={() => setEdicao({ rota, inicio: rota.repeticao.inicio })}>
                          <Pencil size={16} />
                        </BotaoRedondo>
                      }
                    />
                  </li>
                ))}
              </ul>
            )}
          </PainelLista>
        </motion.div>

        <motion.div {...entrada(3, reduzir)}>
          <PainelLista titulo="Cidades" sempreCaixa>
            <ul className="divide-y divide-linha">
              {cidades.map((c) => (
                <li key={c.cidade} className="flex min-h-12 min-w-0 items-center gap-4 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-tinta">{c.cidade}</span>
                    <span className="block truncate text-xs text-suave">{c.nomes.join(", ") || "Sem rota"}</span>
                  </span>
                  <span className="shrink-0 text-sm text-suave">{contar(c.n)}</span>
                </li>
              ))}
            </ul>
          </PainelLista>
        </motion.div>
      </div>

      <FolhaRota edicao={edicao} aoFechar={() => setEdicao(null)} />
      <Folha aberta={mudanca !== null} aoFechar={() => setMudanca(null)} titulo={mudanca?.feriado ? "Mudar só esta data" : "Mudar data"}>
        {mudanca && (
          <MudarData
            key={`${mudanca.rota.id}-${mudanca.data}`}
            mudanca={mudanca}
            hoje={hoje}
            aoMudar={(para, escopo) => {
              agir({ tipo: "mudar_data_rota", rotaId: mudanca.rota.id, repeticao: mudarData(mudanca.rota.repeticao, mudanca.data, para, escopo) });
              if (para) {
                setDia(para);
                setMes(`${para.slice(0, 7)}-01`);
              }
              setMudanca(null);
            }}
          />
        )}
      </Folha>
    </div>
  );
}

function Cor({ rota }: { rota: Rota }) {
  return <span aria-hidden className="mt-1 h-10 w-2 rounded-full" style={{ background: rota.cor }} />;
}

/**
 * R03: a data nova e a pergunta "só esta, esta e as próximas ou todas".
 * Vindo de um feriado, muda só a data tocada.
 */
function MudarData({
  mudanca: { rota, data, feriado },
  hoje,
  aoMudar,
}: {
  mudanca: Mudanca;
  hoje: DataISO;
  /** Sem `para`, pula a data. */
  aoMudar: (para: DataISO | undefined, escopo: Escopo) => void;
}) {
  const [para, setPara] = useState("");
  const origem = origemDe(rota.repeticao, data);
  const repetida = para !== "" && para !== data && para !== origem && aconteceEm(rota.repeticao, para);
  const noFeriado = para ? feriadoEm(para) : undefined;
  const pronto = para > hoje && para !== data && !repetida;
  const opcoes: [Escopo, string][] = feriado
    ? [["so", "Mudar só esta data"]]
    : [["so", "Só esta data"], ["proximas", "Esta e as próximas"], ["todas", "Todas"]];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <p className="text-base font-semibold text-tinta">
          {rota.nome} <span className="font-normal text-suave">· {dataCurta(data)}</span>
        </p>
        {feriado && (
          <p role="status" className="flex items-start gap-2 rounded-2xl bg-atrasado-50 p-4 text-sm text-atrasado">
            <TriangleAlert size={16} className="mt-0.5 shrink-0" aria-hidden />
            {textoFeriado(feriado)}. As outras datas da rota continuam como estão.
          </p>
        )}
        {origem !== data && <p className="text-sm text-suave">Esta data já foi mudada: era {dataCurta(origem)}</p>}
      </div>

      <label className="flex flex-col gap-2">
        <Rotulo>Nova data</Rotulo>
        <input
          type="date"
          min={somarDias(hoje, 1)}
          value={para}
          onChange={(e) => setPara(e.target.value)}
          className="h-12 w-full min-w-0 rounded-2xl bg-white px-4 text-tinta outline-none ring-1 ring-linha ring-inset focus:ring-2 focus:ring-turquesa"
        />
        {para !== "" && para <= hoje && <span className="text-sm text-atrasado">Escolha um dia depois de hoje</span>}
        {repetida && <span className="text-sm text-atrasado">A rota já passa em {dataCurta(para)}</span>}
        {pronto && noFeriado && <span className="text-sm text-atrasado">{dataCurta(para)} também é {textoFeriado(noFeriado).toLowerCase()}</span>}
      </label>

      <div className="flex flex-col gap-2">
        {!feriado && <Rotulo>Mudar quais datas?</Rotulo>}
        {opcoes.map(([escopo, rotulo], i) => (
          <Botao
            key={escopo}
            variante={i === 0 ? "principal" : "contorno"}
            // Voltar para a data original só faz sentido nesta
            disabled={!pronto || (escopo !== "so" && para === origem)}
            onClick={() => aoMudar(para, escopo)}
          >
            {rotulo}
          </Botao>
        ))}
        <Botao variante="fantasma" className="text-suave" onClick={() => aoMudar(undefined, "so")}>
          Não passar em {dataCurta(data)}
        </Botao>
      </div>
    </div>
  );
}

function Dia({
  data,
  hoje,
  ativo,
  rotas,
  filtrando,
  aoTocar,
}: {
  data: DataISO;
  hoje: DataISO;
  ativo: boolean;
  /** Com filtro de cidade, só as que passam por ela. */
  rotas: Rota[];
  filtrando: boolean;
  aoTocar: () => void;
}) {
  const nomes = rotas.map((r) => r.nome).join(", ");
  // Rota em feriado: aviso no dia (o que já passou não tem mais o que mudar)
  const feriado = rotas.length > 0 && data >= hoje ? feriadoEm(data) : undefined;
  const apagado = filtrando && rotas.length === 0;
  const destacado = filtrando && rotas.length > 0;
  return (
    <button
      type="button"
      onClick={aoTocar}
      aria-pressed={ativo}
      aria-current={data === hoje ? "date" : undefined}
      aria-label={`${dataLonga(data)}${nomes ? `: ${nomes}` : ""}${feriado ? `. ${textoFeriado(feriado)}` : ""}`}
      className={cx(
        "pressiona relative flex h-12 flex-col items-center justify-center gap-1 rounded-2xl",
        ativo ? "bg-naval text-white" : data === hoje ? "text-naval ring-2 ring-turquesa ring-inset" : "hover:bg-fundo",
        !ativo && destacado && "bg-turquesa-50 font-semibold text-naval",
        !ativo && !destacado && data < hoje && "text-suave",
        // Fora da cidade escolhida: continua tocável, só apagado
        !ativo && apagado && "opacity-30",
      )}
    >
      {feriado && (
        <TriangleAlert aria-hidden size={12} strokeWidth={3} className={cx("absolute top-1 right-1", ativo ? "text-white" : "text-atrasado")} />
      )}
      <span className="num text-sm">{Number(data.slice(8))}</span>
      <span aria-hidden className="flex h-2 items-center gap-1">
        {rotas.slice(0, 3).map((r) => (
          <span
            key={r.id}
            className={cx("size-2 rounded-full", ativo && "ring-1 ring-white", !ativo && data < hoje && "opacity-50")}
            style={{ background: r.cor }}
          />
        ))}
      </span>
    </button>
  );
}
