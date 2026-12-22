"use client";
// A0 Minhas rotas e A8 Calendário (R01, R02, R03): o mês colorido por rota,
// o que tem no dia tocado e a lista de rotas com a próxima data.
import { motion, useReducedMotion } from "motion/react";
import { ChevronRight, Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { rotasAtivas, rotasNaData } from "@/lib/dados/consultas";
import { useLoja } from "@/lib/dados/loja";
import type { Rota } from "@/lib/dados/tipos";
import { type DataISO, dataCurta, dataLonga, somarDias, somarMeses } from "@/lib/domain/datas";
import { proximaData, semanasDoMes, textoRepeticao } from "@/lib/domain/rotas";
import { CabecalhoPagina, Linha, PainelLista } from "../ds";
import { Ir } from "../nav";
import { FolhaRota } from "../rota/form-rota";
import { SeletorMes } from "../seletor-mes";
import { Botao, BotaoRedondo, cx, entrada, Selo } from "../ui";

type Edicao = { rota?: Rota; inicio: DataISO };

const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const contar = (n: number) => `${n} ${n === 1 ? "cliente" : "clientes"}`;

export function TelaRotas() {
  const { estado, hoje } = useLoja();
  const reduzir = useReducedMotion();
  const [mes, setMes] = useState(`${hoje.slice(0, 7)}-01`);
  const [dia, setDia] = useState(hoje);
  const [edicao, setEdicao] = useState<Edicao | null>(null);

  const amanha = somarDias(hoje, 1);
  const ativos = estado.clientes.filter((c) => c.ativo);
  const clientesDa = (r: Rota) => ativos.filter((c) => c.rotaId === r.id).length;
  const rotas = rotasAtivas(estado)
    .map((rota) => ({ rota, proxima: proximaData(rota.repeticao, amanha) }))
    .sort((a, b) => a.proxima.localeCompare(b.proxima));
  const semRota = ativos.filter((c) => !c.rotaId).length;
  const doDia = rotasNaData(estado, dia, hoje);
  const primeiro = estado.diasFechados.map((d) => d.data).sort().at(0) ?? hoje;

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
                    rotas={rotasNaData(estado, data, hoje)}
                    aoTocar={() => setDia(data)}
                  />
                ) : (
                  <span key={j} />
                ),
              )}
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-2" aria-live="polite">
          <h2 className="flex min-h-6 items-center text-sm font-semibold text-tinta">{dataLonga(dia)}</h2>
          {doDia.length === 0 && <p className="text-sm text-suave">{dia < hoje ? "Nenhuma rota feita" : "Nenhuma rota"}</p>}
          {doDia.map((r) => (
            <Linha
              key={r.id}
              inicio={<Cor rota={r} />}
              titulo={r.nome}
              meta={dia < hoje ? "Rota feita" : r.cidades.join(" · ")}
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
                      meta2={`Próxima: ${dataCurta(proxima)}`}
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
    </div>
  );
}

function Cor({ rota }: { rota: Rota }) {
  return <span aria-hidden className="mt-1 h-10 w-2 rounded-full" style={{ background: rota.cor }} />;
}

function Dia({
  data,
  hoje,
  ativo,
  rotas,
  aoTocar,
}: {
  data: DataISO;
  hoje: DataISO;
  ativo: boolean;
  rotas: Rota[];
  aoTocar: () => void;
}) {
  const nomes = rotas.map((r) => r.nome).join(", ");
  return (
    <button
      type="button"
      onClick={aoTocar}
      aria-pressed={ativo}
      aria-current={data === hoje ? "date" : undefined}
      aria-label={`${dataLonga(data)}${nomes ? `: ${nomes}` : ""}`}
      className={cx(
        "pressiona flex h-12 flex-col items-center justify-center gap-1 rounded-2xl",
        ativo ? "bg-naval text-white" : data === hoje ? "text-naval ring-2 ring-turquesa ring-inset" : "hover:bg-fundo",
        !ativo && data < hoje && "text-suave",
      )}
    >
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
