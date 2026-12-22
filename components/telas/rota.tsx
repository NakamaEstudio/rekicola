"use client";
// A1 Rota do dia (R04, R05, R06, R07). No celular segue o wireframe A1:
// progresso, atendidos recolhidos, "faltam N" e "Fechar o dia".
// A partir de 768 px vira painel: indicadores, lista e mapa ao lado.
import {
  AnimatePresence,
  LayoutGroup,
  motion,
  Reorder,
  useReducedMotion,
} from "motion/react";
import { Ir } from "../nav";
import { CalendarDays, Flag, Map as IconeMapa, Plus, Search } from "lucide-react";
import { useState } from "react";
import { contem } from "@/lib/busca";
import { cliente, fiadoDo, rotaDoDia, vendasAtivas } from "@/lib/dados/consultas";
import { useLoja } from "@/lib/dados/loja";
import { dataLonga } from "@/lib/domain/datas";
import { moedaCurta } from "@/lib/formato";
import { FolhaReceber } from "../fiado/receber";
import { CartaoVisita, LinhaFeita } from "../rota/cartao-visita";
import { MapaRota, ProgressoChevrons } from "../rota/mapa-rota";
import { CabecalhoPagina, Indicador, Painel } from "../ds";
import { FolhaVenda } from "../venda/folha-venda";
import { Botao, entrada, Folha, NumeroVivo, useCelular } from "../ui";

export function TelaRota() {
  const { estado, agir, hoje } = useLoja();
  const rota = rotaDoDia(estado);
  const visitas = [...estado.dia.visitas].sort((a, b) => a.ordem - b.ordem);
  const feitas = visitas.filter((v) => v.resultado !== "a_visitar");
  const faltam = visitas.filter((v) => v.resultado === "a_visitar");
  const [ordemArraste, setOrdemArraste] = useState<string[] | null>(null);
  const [receber, setReceber] = useState<string | null>(null);
  const [pedido, setPedido] = useState<string | null>(null);
  const [incluir, setIncluir] = useState(false);
  const [mapa, setMapa] = useState(false);
  const reduzir = useReducedMotion();
  const celular = useCelular();

  const ids = ordemArraste ?? faltam.map((v) => v.id);
  const porId = new Map(faltam.map((v) => [v.id, v]));
  const naTela = [
    ...feitas,
    ...ids.map((id) => porId.get(id)).filter((v) => v !== undefined),
  ];
  const itensMapa = naTela.map((v, i) => ({
    visita: v,
    cliente: cliente(estado, v.clienteId),
    numero: i + 1,
  }));
  const vendasHoje = vendasAtivas(estado).filter((v) => v.data === hoje);
  const vendido = vendasHoje.reduce((s, v) => s + v.total, 0);

  function soltar() {
    if (ordemArraste) agir({ tipo: "reordenar", ids: ordemArraste });
    setOrdemArraste(null);
  }

  // Fiado a receber de quem ainda falta visitar hoje
  const fiadoParadas = faltam
    .map((v) => fiadoDo(estado, v.clienteId, hoje))
    .filter((f) => f.saldo > 0);
  const totalFiadoParadas = fiadoParadas.reduce((s, f) => s + f.saldo, 0);
  const compraram = new Set(vendasHoje.map((v) => v.clienteId)).size;

  const lista =
    faltam.length === 0 ? (
      <div className="flex flex-col items-center gap-4 rounded-2xl bg-white p-8 text-center ring-1 ring-linha ring-inset">
        <ProgressoChevrons feitos={visitas.length} total={visitas.length} />
        <p className="font-titulo text-2xl font-bold text-naval">Rota completa</p>
      </div>
    ) : (
      <Reorder.Group axis="y" values={ids} onReorder={setOrdemArraste} className="flex flex-col gap-2">
        <AnimatePresence mode="popLayout">
          {ids.map((id, i) => {
            const v = porId.get(id);
            if (!v) return null;
            return (
              <CartaoVisita
                key={id}
                visita={v}
                numero={feitas.length + i + 1}
                ordem={i}
                proxima={i === 0}
                aoReceber={setReceber}
                aoSoltar={soltar}
              />
            );
          })}
        </AnimatePresence>
      </Reorder.Group>
    );

  const atendidos = (
    <ul className="flex flex-col gap-2">
      {feitas.map((v) => (
        <LinhaFeita key={v.id} visita={v} aoAbrirVenda={setPedido} />
      ))}
    </ul>
  );

  const minhasRotas = (
    <Ir
      href="/rota/rotas"
      className="pressiona inline-flex h-12 shrink-0 items-center gap-2 rounded-full bg-white px-4 font-semibold text-naval ring-1 ring-linha ring-inset hover:bg-fundo"
    >
      <CalendarDays size={24} /> Rotas
    </Ir>
  );
  const textoFechar = estado.dia.fechado ? "Dia fechado · ver resumo" : "Fechar o dia";
  const folhas = (
    <>
      <FolhaReceber clienteId={receber} aoFechar={() => setReceber(null)} />
      <FolhaVenda vendaId={pedido} aoFechar={() => setPedido(null)} />
      <Folha aberta={incluir} aoFechar={() => setIncluir(false)} titulo="Cliente só hoje">
        <IncluirHoje aoEscolher={() => setIncluir(false)} />
      </Folha>
      <Folha aberta={mapa} aoFechar={() => setMapa(false)} titulo="Mapa da rota">
        <MapaRota itens={itensMapa} className="h-[60dvh] rounded-2xl" />
      </Folha>
    </>
  );

  // Celular: a lista do wireframe A1, de cima para baixo, sem painéis.
  if (celular) {
    return (
      <div className="grade gap-y-6 pt-6">
        <motion.header {...entrada(0, reduzir)} className="tudo flex flex-col gap-4">
          <div className="flex items-start gap-4">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm text-suave">{dataLonga(hoje)}</p>
              <h1 className="truncate font-titulo text-3xl font-bold text-naval">{rota?.nome}</h1>
              <p className="truncate text-sm text-suave">{rota?.cidades.join(" · ")}</p>
            </div>
            {minhasRotas}
          </div>
          <div className="flex h-6 items-center gap-4">
            <div className="min-w-0 flex-1">
              <BarraProgresso feitos={feitas.length} total={visitas.length} />
            </div>
            <span className="shrink-0 text-sm font-semibold text-tinta">
              <span className="num">{feitas.length}</span> de <span className="num">{visitas.length}</span> visitados
            </span>
          </div>
          <button
            type="button"
            onClick={() => setIncluir(true)}
            className="pressiona flex h-12 items-center justify-center gap-2 rounded-full text-base font-semibold text-naval outline-2 -outline-offset-2 outline-linha outline-dashed hover:bg-white"
          >
            <Plus size={24} /> Incluir cliente
          </button>
        </motion.header>

        <LayoutGroup id="rota">
          <AnimatePresence initial={false}>
            {feitas.length > 0 && (
              <motion.section
                key="feitas"
                initial={reduzir ? false : { opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="tudo flex flex-col gap-2 overflow-hidden"
              >
                <h2 className="flex h-6 items-center text-sm font-semibold text-tinta">
                  Atendidos · <span className="num ml-1">{feitas.length}</span>
                </h2>
                {atendidos}
              </motion.section>
            )}
          </AnimatePresence>
          <motion.section {...entrada(1, reduzir)} className="tudo flex flex-col gap-2">
            <h2 className="flex h-6 items-center justify-between gap-4 text-sm">
              <span className="font-semibold text-tinta">
                Faltam <span className="num">{faltam.length}</span>
              </span>
              <button
                type="button"
                onClick={() => setMapa(true)}
                className="pressiona -mr-2 inline-flex h-8 items-center gap-2 rounded-full px-2 font-semibold text-naval hover:bg-white"
              >
                <IconeMapa size={16} /> Ver mapa
              </button>
            </h2>
            {lista}
          </motion.section>
        </LayoutGroup>

        <motion.div {...entrada(2, reduzir)} className="tudo">
          <Ir
            href="/fechar"
            className="group pressiona flex h-14 items-center justify-center gap-2 rounded-full bg-white text-base font-semibold text-naval ring-1 ring-linha ring-inset hover:bg-fundo"
          >
            <Flag size={24} className="transition-transform duration-300 group-hover:-rotate-12" />
            {textoFechar}
          </Ir>
        </motion.div>
        {folhas}
      </div>
    );
  }

  // Tablet e desktop: painel com indicadores, lista e o mapa ao lado.
  return (
    <div className="grade gap-y-6 pt-8">
      <motion.div {...entrada(0, reduzir)} className="tudo">
        <CabecalhoPagina
          titulo={rota?.nome}
          linha={`${dataLonga(hoje)} · ${rota?.cidades.join(" · ")}`}
          acoes={
            <>
              {minhasRotas}
              <Botao variante="contorno" onClick={() => setIncluir(true)} className="group">
                <Plus size={24} className="transition-transform duration-300 group-hover:rotate-90" />
                Incluir cliente
              </Botao>
              <Ir
                href="/fechar"
                className="group pressiona inline-flex h-12 items-center gap-2 rounded-full bg-white px-4 text-base font-semibold text-naval ring-1 ring-linha ring-inset hover:bg-fundo"
              >
                <Flag size={24} className="transition-transform duration-300 group-hover:-rotate-12" />
                {textoFechar}
              </Ir>
            </>
          }
        />
      </motion.div>

      <motion.div {...entrada(1, reduzir)} className="tudo grid grid-cols-2 gap-4 xl:grid-cols-4 lg:gap-6">
        <Indicador
          rotulo="Visitados"
          valor={<NumeroVivo valor={feitas.length} formatar={(v) => String(Math.round(v))} />}
          linha={`de ${visitas.length} paradas`}
        />
        <Indicador
          rotulo="Vendido hoje"
          valor={<NumeroVivo valor={vendido} formatar={moedaCurta} />}
          linha={`${vendasHoje.length} ${vendasHoje.length === 1 ? "venda" : "vendas"}`}
        />
        <Indicador
          rotulo="Compraram"
          valor={<NumeroVivo valor={compraram} formatar={(v) => String(Math.round(v))} />}
          linha={`de ${feitas.length} ${feitas.length === 1 ? "visitado" : "visitados"}`}
        />
        <Indicador
          rotulo="Fiado a receber"
          valor={<NumeroVivo valor={totalFiadoParadas} formatar={moedaCurta} />}
          linha={`em ${fiadoParadas.length} ${fiadoParadas.length === 1 ? "parada" : "paradas"}`}
        />
      </motion.div>

      <LayoutGroup id="rota">
        <motion.div {...entrada(2, reduzir)} className="col-span-4 lg:col-span-12 xl:col-span-7">
          <Painel titulo={`Próximas paradas · ${faltam.length}`}>
            {lista}
          </Painel>
        </motion.div>

        <aside className="col-span-4 flex flex-col gap-6 lg:col-span-12 lg:grid lg:grid-cols-2 xl:sticky xl:top-[calc(var(--faixa,0px)+32px)] xl:col-span-5 xl:flex xl:self-start">
          <Painel titulo="Mapa da rota">
            <MapaRota itens={itensMapa} className="h-72 rounded-2xl lg:h-96" />
          </Painel>
          <Painel titulo={`Atendidos · ${feitas.length}`} detalhe={feitas.length ? undefined : "Ninguém ainda"}>
            {feitas.length > 0 && atendidos}
          </Painel>
        </aside>
      </LayoutGroup>
      {folhas}
    </div>
  );
}

/** Barra de progresso da rota (turquesa = feito). */
function BarraProgresso({ feitos, total }: { feitos: number; total: number }) {
  const reduzir = useReducedMotion();
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={feitos}
      aria-label={`${feitos} de ${total} visitados`}
      className="h-2 overflow-hidden rounded-full bg-linha"
    >
      <motion.div
        className="h-full rounded-full bg-turquesa"
        initial={reduzir ? false : { width: 0 }}
        animate={{ width: `${total ? (feitos / total) * 100 : 0}%` }}
        transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}
      />
    </div>
  );
}

/** R05: entra na rota só hoje, sem mudar a rota fixa. */
function IncluirHoje({ aoEscolher }: { aoEscolher: () => void }) {
  const { estado, agir } = useLoja();
  const [busca, setBusca] = useState("");
  const naRota = new Set(estado.dia.visitas.map((v) => v.clienteId));
  const lista = estado.clientes.filter(
    (c) =>
      c.ativo &&
      !naRota.has(c.id) &&
      contem(`${c.nome} ${c.cidade}`, busca),
  );
  return (
    <div className="flex flex-col gap-4">
      <label className="flex h-12 items-center gap-2 rounded-2xl bg-white ring-1 ring-linha ring-inset px-4">
        <Search size={24} className="text-suave" />
        <input
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Nome ou cidade"
          className="w-full bg-transparent outline-none"
          aria-label="Buscar cliente"
        />
      </label>
      {lista.length === 0 ? (
        <p className="py-6 text-center text-sm text-suave">
          {busca.trim() ? "Nada com essa busca" : "Todos já estão na rota"}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {lista.map((c) => (
            <li key={c.id}>
              <Botao
                variante="contorno"
                className="h-14 w-full justify-between rounded-2xl px-4"
                onClick={() => {
                  agir({ tipo: "incluir_hoje", clienteId: c.id });
                  aoEscolher();
                }}
              >
                <span>{c.nome}</span>
                <span className="text-sm font-normal text-suave">
                  {c.cidade}
                </span>
              </Botao>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
