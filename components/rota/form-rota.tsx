"use client";
// A8 Nova rota / editar (R02): nome, cidades, os clientes delas aparecem,
// divide em 1 e 2 se for grande, e a repetição por dia da semana (R03).
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useSairSemSalvar } from "../sair";
import { simples } from "@/lib/busca";
import { rotasAtivas } from "@/lib/dados/consultas";
import { novoId } from "@/lib/dados/estado";
import { useLoja } from "@/lib/dados/loja";
import type { Cliente, Rota } from "@/lib/dados/tipos";
import { type DataISO, dataCurta, diaDaSemana, somarDias } from "@/lib/domain/datas";
import {
  choque, comRegra, dividirEmDuas, proximaData, semanaDoMesDe, textoRepeticao,
  type Fim, type Regra, type Repeticao, type SemanaDoMes,
} from "@/lib/domain/rotas";
import { Botao, Chip, ComDica, cx, Folha, RodapeFolha, Rotulo } from "../ui";

/** A partir daqui o app oferece dividir em 1 e 2. */
const ROTA_GRANDE = 12;
const CORES = ["#00BCAA", "#1B365D", "#E8A33D", "#7A8CA5", "#D64545", "#7B5EA7", "#3E8E41", "#C2185B", "#2F80C2", "#8D5B3A"];

type Modo = "semanal" | "quinzenal" | "mensal" | "personalizado";
const MODOS: [Modo, string][] = [
  ["semanal", "Toda semana"],
  ["quinzenal", "A cada 15 dias"],
  ["mensal", "Todo mês"],
  ["personalizado", "Personalizado"],
];
/** Segunda primeiro, como na agenda de quem trabalha na rua. */
const DIAS: [number, string, string][] = [
  [1, "Seg", "Segunda"],
  [2, "Ter", "Terça"],
  [3, "Qua", "Quarta"],
  [4, "Qui", "Quinta"],
  [5, "Sex", "Sexta"],
  [6, "Sáb", "Sábado"],
  [0, "Dom", "Domingo"],
];
const SEMANAS: [SemanaDoMes, string][] = [[1, "1ª"], [2, "2ª"], [3, "3ª"], [4, "4ª"], ["ultima", "Última"]];
type TipoFim = "nunca" | "data" | "vezes";
const FINS: [TipoFim, string][] = [["nunca", "Nunca"], ["data", "Numa data"], ["vezes", "Depois de N vezes"]];

/** O que cada parte da rota escolhe; vazio segue o primeiro dia. */
type Parte = { inicio: DataISO; dias: number[] | null; semana: SemanaDoMes | null };

function modoDe(r?: Regra): Modo {
  if (!r) return "semanal";
  if (r.fim) return "personalizado";
  if (r.cada === "semana" && r.intervalo === 1) return "semanal";
  if (r.cada === "semana" && r.intervalo === 2 && r.dias.length === 1) return "quinzenal";
  if (r.cada === "mes" && r.intervalo === 1 && r.dias.length === 1) return "mensal";
  return "personalizado";
}
const CAMPO =
  "h-12 w-full min-w-0 rounded-2xl bg-white px-4 text-tinta outline-none ring-1 ring-linha ring-inset focus:ring-2 focus:ring-turquesa";

export function FolhaRota({
  edicao,
  aoFechar,
}: {
  /** Sem `rota` é uma rota nova, começando em `inicio`. */
  edicao: { rota?: Rota; inicio: DataISO } | null;
  aoFechar: () => void;
}) {
  return (
    <Folha aberta={edicao !== null} aoFechar={aoFechar} titulo={edicao?.rota ? "Editar rota" : "Nova rota"}>
      {edicao && <FormRota key={edicao.rota?.id ?? "nova"} rota={edicao.rota} inicioSugerido={edicao.inicio} aoFechar={aoFechar} />}
    </Folha>
  );
}

function FormRota({ rota, inicioSugerido, aoFechar }: { rota?: Rota; inicioSugerido: DataISO; aoFechar: () => void }) {
  const { estado, agir, hoje } = useLoja();
  const reduzir = useReducedMotion();
  const [nome, setNome] = useState(rota?.nome ?? "");
  const [cidades, setCidades] = useState<string[]>(rota?.cidades ?? []);
  const [outra, setOutra] = useState("");
  // Só o que foi tocado; o resto segue a regra de `marcado`
  const [toques, setToques] = useState<Record<string, boolean>>({});
  const atual = rota?.repeticao;
  const [modo, setModo] = useState<Modo>(modoDe(atual));
  const [parte1, setParte1] = useState<Parte>({ inicio: inicioSugerido, dias: atual?.dias ?? null, semana: atual?.semana ?? null });
  const [parte2, setParte2] = useState<Parte>({ inicio: somarDias(inicioSugerido, 1), dias: null, semana: null });
  // Só do "Personalizado"
  const [intervalo, setIntervalo] = useState(String(atual?.intervalo ?? 3));
  const [cada, setCada] = useState<Regra["cada"]>(atual?.cada ?? "semana");
  const [tipoFim, setTipoFim] = useState<TipoFim>(atual?.fim?.tipo ?? "nunca");
  const [fimData, setFimData] = useState(atual?.fim?.tipo === "data" ? atual.fim.ate : "");
  const [fimVezes, setFimVezes] = useState(atual?.fim?.tipo === "vezes" ? String(atual.fim.n) : "10");
  const [dividir, setDividir] = useState(false);
  const [excluir, setExcluir] = useState(false);
  // 3.2: campo digitado e chip tocado contam como mudança
  const { vigia } = useSairSemSalvar();

  const rotas = rotasAtivas(estado);
  const tem = (lista: string[], cidade: string) => lista.some((c) => simples(c) === simples(cidade));
  const opcoes = [...cidades, ...estado.clientes.filter((c) => c.ativo).map((c) => c.cidade)]
    .filter((c, i, todas) => c && todas.findIndex((x) => simples(x) === simples(c)) === i)
    .sort((a, b) => a.localeCompare(b));

  // Os das cidades escolhidas, mais quem já está na rota mesmo sendo de outra cidade
  const candidatos = estado.clientes
    .filter((c) => c.ativo && (tem(cidades, c.cidade) || (rota && c.rotaId === rota.id && !tem(rota.cidades, c.cidade))))
    .sort((a, b) => a.cidade.localeCompare(b.cidade) || a.nome.localeCompare(b.nome));
  /** Entra sozinho quem já é desta rota ou não tem nenhuma; ninguém sai de outra rota sem um toque. */
  const marcado = (c: Cliente) => toques[c.id] ?? (!c.rotaId || c.rotaId === rota?.id);
  const escolhidos = candidatos.filter(marcado);
  const todos = candidatos.length > 0 && escolhidos.length === candidatos.length;

  const grande = escolhidos.length >= ROTA_GRANDE;
  const emDuas = grande && dividir;
  const partes = emDuas ? dividirEmDuas(escolhidos) : [escolhidos];
  const definidas = emDuas ? [parte1, parte2] : [parte1];

  const porMes = modo === "mensal" || (modo === "personalizado" && cada === "mes");
  // Quinzenal e mensal pedem um dia só; os outros aceitam vários
  const umDia = modo === "quinzenal" || porMes;
  const n = Math.floor(Number(intervalo));
  const vezes = Math.floor(Number(fimVezes));
  const fim: Fim | undefined =
    modo !== "personalizado" || tipoFim === "nunca" ? undefined : tipoFim === "data" ? { tipo: "data", ate: fimData } : { tipo: "vezes", n: vezes };
  const fimCerto = !fim || (fim.tipo === "data" ? fim.ate !== "" && definidas.every((p) => fim.ate >= p.inicio) : fim.n >= 1);
  const regraCerta = (modo !== "personalizado" || n >= 1) && fimCerto;

  const diasDa = (p: Parte) => {
    const dias = p.dias?.length ? p.dias : [diaDaSemana(p.inicio)];
    return umDia ? dias.slice(0, 1) : dias;
  };
  const semanaDa = (p: Parte) => p.semana ?? semanaDoMesDe(p.inicio);
  /** A regra da parte; a que já existe leva junto as datas mudadas à mão. */
  const repeticao = (i: number): Repeticao =>
    comRegra(
      {
        cada: porMes ? "mes" : "semana",
        intervalo: modo === "quinzenal" ? 2 : modo === "personalizado" ? Math.max(1, n || 1) : 1,
        dias: diasDa(definidas[i]),
        semana: porMes ? semanaDa(definidas[i]) : undefined,
        inicio: definidas[i].inicio,
        fim,
      },
      i === 0 ? atual : undefined,
    );
  const datasCertas = definidas.every((p) => p.inicio);
  const pronto = nome.trim() !== "" && cidades.length > 0 && datasCertas && regraCerta;

  const choques = !datasCertas || !regraCerta ? [] : definidas.flatMap((_, i) =>
    rotas
      .filter((r) => r.id !== rota?.id)
      .map((r) => ({ nome: r.nome, data: choque(repeticao(i), r.repeticao, hoje) }))
      .filter((x) => x.data !== undefined),
  );

  /** Dias (e semana do mês) de uma parte, com as próximas datas para conferir. */
  const escolhaDe = (p: Parte, mudar: (p: Parte) => void, i: number) => {
    const dias = diasDa(p);
    const tocar = (d: number) => {
      if (umDia) return mudar({ ...p, dias: [d] });
      const novos = dias.includes(d) ? dias.filter((x) => x !== d) : [...dias, d];
      // Pelo menos um dia fica marcado
      if (novos.length) mudar({ ...p, dias: novos });
    };
    const r = p.inicio && regraCerta ? repeticao(i) : undefined;
    const proximas: DataISO[] = [];
    if (r) for (let d = proximaData(r, r.inicio); d && proximas.length < 3; d = proximaData(r, somarDias(d, 1))) proximas.push(d);
    return (
      <>
        {porMes && (
          <div role="group" aria-label="Semana do mês" className="flex flex-wrap gap-2">
            {SEMANAS.map(([s, nomeSemana]) => (
              <Chip key={s} ativo={semanaDa(p) === s} onClick={() => mudar({ ...p, semana: s })}>
                {nomeSemana}
              </Chip>
            ))}
          </div>
        )}
        <div role="group" aria-label={umDia ? "Dia da semana" : "Dias da semana"} className="flex flex-wrap gap-2">
          {DIAS.map(([d, curto, longo]) => (
            <Chip key={d} ativo={dias.includes(d)} onClick={() => tocar(d)}>
              <span aria-hidden>{curto}</span>
              <span className="sr-only">{longo}</span>
            </Chip>
          ))}
        </div>
        {r && (
          <p aria-live="polite" className="text-sm text-suave">
            <span className="font-semibold text-tinta first-letter:uppercase">{textoRepeticao(r)}</span>
            {proximas.length > 0 ? ` · ${proximas.map(dataCurta).join("; ")}` : " · nenhuma data"}
          </p>
        )}
      </>
    );
  };

  function incluirCidade() {
    const nova = outra.trim();
    if (nova && !tem(cidades, nova)) setCidades([...cidades, opcoes.find((c) => simples(c) === simples(nova)) ?? nova]);
    setOutra("");
  }

  function salvar() {
    if (!pronto) return;
    // Inativo não aparece na lista, mas continua desta rota se for reativado
    const inativos = rota ? estado.clientes.filter((c) => !c.ativo && c.rotaId === rota.id).map((c) => c.id) : [];
    const usadas = rotas.map((r) => r.cor);
    const livres = CORES.filter((c) => !usadas.includes(c));
    partes.forEach((clientes, i) => {
      const daParte = emDuas ? cidades.filter((c) => clientes.some((x) => simples(x.cidade) === simples(c))) : cidades;
      agir({
        tipo: "salvar_rota",
        rota: {
          id: i === 0 && rota ? rota.id : novoId("r"),
          nome: emDuas ? `${nome.trim()} ${i + 1}` : nome.trim(),
          cidades: daParte.length ? daParte : cidades,
          repeticao: repeticao(i),
          cor: i === 0 && rota ? rota.cor : (livres[i] ?? CORES[(rotas.length + i) % CORES.length]),
        },
        clienteIds: [...clientes.map((c) => c.id), ...(i === 0 ? inativos : [])],
      });
    });
    aoFechar();
  }

  if (excluir && rota) {
    const n = estado.clientes.filter((c) => c.ativo && c.rotaId === rota.id).length;
    return (
      <div className="flex flex-col gap-6">
        <div>
          <p className="font-titulo text-2xl font-bold text-naval">Excluir {rota.nome}?</p>
          <p className="mt-2 text-sm text-tinta">
            Sai do calendário{n > 0 ? ` e ${n} ${n === 1 ? "cliente fica" : "clientes ficam"} sem rota` : ""}. Os dias já feitos continuam no histórico.
          </p>
        </div>
        <div className="flex gap-2">
          <Botao variante="contorno" className="flex-1" onClick={() => setExcluir(false)}>
            Voltar
          </Botao>
          <Botao
            variante="perigo"
            className="flex-1"
            onClick={() => {
              agir({ tipo: "excluir_rota", rotaId: rota.id });
              aoFechar();
            }}
          >
            Excluir
          </Botao>
        </div>
      </div>
    );
  }

  return (
    <form
      {...vigia}
      onSubmit={(e) => {
        e.preventDefault();
        salvar();
      }}
      className="flex flex-col gap-6"
    >
      <label className="flex flex-col gap-2">
        <Rotulo>Nome</Rotulo>
        <input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={40} placeholder="Litoral Sul" className={CAMPO} />
      </label>

      <section className="flex flex-col gap-2">
        <Rotulo>Cidades</Rotulo>
        <div className="flex flex-wrap gap-2">
          {opcoes.map((c) => (
            <Chip
              key={simples(c)}
              ativo={tem(cidades, c)}
              onClick={() => setCidades((cs) => (tem(cs, c) ? cs.filter((x) => simples(x) !== simples(c)) : [...cs, c]))}
            >
              {c}
            </Chip>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            value={outra}
            onChange={(e) => setOutra(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              e.preventDefault();
              incluirCidade();
            }}
            placeholder="Outra cidade"
            aria-label="Outra cidade"
            className={CAMPO}
          />
          {outra.trim() && (
            <Botao variante="contorno" onClick={incluirCidade}>
              <Plus size={16} /> Incluir
            </Botao>
          )}
        </div>
      </section>

      {cidades.length > 0 && (
        <section className="flex flex-col gap-2">
          <div className="flex min-h-10 items-center justify-between gap-4">
            <Rotulo>
              Clientes · {escolhidos.length} de {candidatos.length}
            </Rotulo>
            {candidatos.length > 0 && (
              <Botao
                variante="fantasma"
                tamanho="p"
                onClick={() => setToques((t) => ({ ...t, ...Object.fromEntries(candidatos.map((c) => [c.id, !todos])) }))}
              >
                {todos ? "Desmarcar todos" : "Marcar todos"}
              </Botao>
            )}
          </div>
          {candidatos.length === 0 ? (
            <p className="text-sm text-suave">Nenhum cliente nestas cidades ainda</p>
          ) : (
            <ul className="divide-y divide-linha overflow-hidden rounded-2xl ring-1 ring-linha ring-inset">
              {candidatos.map((c) => {
                const sim = marcado(c);
                const atual = rotas.find((r) => r.id === c.rotaId && r.id !== rota?.id);
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={sim}
                      onClick={() => setToques((t) => ({ ...t, [c.id]: !sim }))}
                      className="flex min-h-14 w-full min-w-0 items-center gap-4 px-4 py-2 text-left hover:bg-fundo"
                    >
                      <span
                        aria-hidden
                        className={cx(
                          "grid size-6 shrink-0 place-items-center rounded-lg",
                          sim ? "bg-naval text-white" : "ring-1 ring-suave ring-inset",
                        )}
                      >
                        {sim && <Check size={16} strokeWidth={3} />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-tinta">{c.nome}</span>
                        <span className="block truncate text-xs text-suave">
                          {c.cidade}
                          {atual && ` · ${sim ? "sai de" : "está em"} ${atual.nome}`}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      <section className="flex flex-col gap-2">
        <Rotulo>Repetir</Rotulo>
        <div className="flex flex-wrap gap-2">
          {MODOS.map(([m, rotulo]) => (
            <Chip key={m} ativo={modo === m} onClick={() => setModo(m)}>
              {rotulo}
            </Chip>
          ))}
        </div>
        {modo === "personalizado" && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-tinta">A cada</span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={52}
              value={intervalo}
              onChange={(e) => setIntervalo(e.target.value)}
              aria-label="De quanto em quanto"
              className={cx(CAMPO, "num w-20 text-center")}
            />
            <Chip ativo={cada === "semana"} onClick={() => setCada("semana")}>
              {n === 1 ? "semana" : "semanas"}
            </Chip>
            <Chip ativo={cada === "mes"} onClick={() => setCada("mes")}>
              {n === 1 ? "mês" : "meses"}
            </Chip>
          </div>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <label className="flex flex-col gap-2">
          <Rotulo>{emDuas ? "Primeiro dia da parte 1" : modo === "quinzenal" ? "Semana de início" : "Primeiro dia"}</Rotulo>
          <input type="date" required value={parte1.inicio} onChange={(e) => setParte1({ ...parte1, inicio: e.target.value })} className={CAMPO} />
        </label>
        {escolhaDe(parte1, setParte1, 0)}
      </section>

      {modo === "personalizado" && (
        <section className="flex flex-col gap-2">
          <Rotulo>Termina</Rotulo>
          <div className="flex flex-wrap gap-2">
            {FINS.map(([t, rotulo]) => (
              <Chip key={t} ativo={tipoFim === t} onClick={() => setTipoFim(t)}>
                {rotulo}
              </Chip>
            ))}
          </div>
          {tipoFim === "data" && (
            <input type="date" required min={parte1.inicio} value={fimData} onChange={(e) => setFimData(e.target.value)} aria-label="Último dia" className={CAMPO} />
          )}
          {tipoFim === "vezes" && (
            <div className="flex items-center gap-2">
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={999}
                value={fimVezes}
                onChange={(e) => setFimVezes(e.target.value)}
                aria-label="Quantas vezes"
                className={cx(CAMPO, "num w-24 text-center")}
              />
              <span className="text-sm text-tinta">{vezes === 1 ? "vez" : "vezes"}</span>
            </div>
          )}
        </section>
      )}

      {grande && (
        <section className="flex flex-col gap-2">
          <Chip ativo={dividir} onClick={() => setDividir(!dividir)} className="self-start">
            Dividir em 1 e 2
          </Chip>
          <AnimatePresence initial={false}>
            {emDuas && (
              <motion.div
                initial={reduzir ? false : { opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="flex flex-col gap-2"
              >
                <p className="text-sm text-suave">
                  Parte 1: {partes[0].length} clientes · parte 2: {partes[1]?.length} clientes, divididas pelo mapa
                </p>
                <label className="flex flex-col gap-2">
                  <Rotulo>Primeiro dia da parte 2</Rotulo>
                  <input type="date" required value={parte2.inicio} onChange={(e) => setParte2({ ...parte2, inicio: e.target.value })} className={CAMPO} />
                </label>
                {escolhaDe(parte2, setParte2, 1)}
              </motion.div>
            )}
          </AnimatePresence>
        </section>
      )}

      {choques.length > 0 && (
        <p role="status" className="rounded-2xl bg-naval-50 p-4 text-sm text-naval">
          Cai junto com {choques.map((x) => `${x.nome} em ${dataCurta(x.data!)}`).join("; ")}
        </p>
      )}

      {rota?.id === estado.dia.rotaId && (
        <ComDica rotulo="Por que hoje não muda" dica="Para mexer nas paradas de hoje, use Incluir cliente na tela da rota.">
          {(botao) => <p className="flex items-center gap-1 text-sm text-suave">A rota de hoje não muda {botao}</p>}
        </ComDica>
      )}

      {rota && (
        <Botao variante="fantasma" className="text-suave hover:text-atrasado" onClick={() => setExcluir(true)}>
          <Trash2 size={16} /> Excluir rota
        </Botao>
      )}

      <RodapeFolha>
        <Botao type="submit" tamanho="g" disabled={!pronto}>
          {emDuas ? "Salvar as duas rotas" : "Salvar rota"}
        </Botao>
      </RodapeFolha>
    </form>
  );
}
