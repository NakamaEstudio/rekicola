"use client";
// Linha da parada na rota (A1): só o que é preciso para agir.
import { Ir } from "../nav";
import {
  AnimatePresence,
  Reorder,
  motion,
  useDragControls,
  useReducedMotion,
} from "motion/react";
import { useState, ViewTransition, type FormEvent } from "react";
import {
  Check,
  ChevronRight,
  GripVertical,
  MapPin,
  MessageCircle,
  ShoppingBag,
  StickyNote,
  X,
} from "lucide-react";
import {
  cliente,
  fiadoDo,
  observacoesPendentes,
  ultimaCompra,
  vendasAtivas,
} from "@/lib/dados/consultas";
import { novoId } from "@/lib/dados/estado";
import { diasEntre } from "@/lib/domain/datas";
import { useLoja } from "@/lib/dados/loja";
import type { Visita } from "@/lib/dados/tipos";
import { linkMapa, linkWhatsApp, moeda, oi } from "@/lib/formato";
import { Ladrilho } from "../ds";
import { Botao, BotaoRedondo, cx, Selo } from "../ui";

export function CartaoVisita({
  visita,
  numero,
  ordem = 0,
  proxima = false,
  aoReceber,
  aoSoltar,
}: {
  visita: Visita;
  numero: number;
  ordem?: number;
  /** A próxima parada é a única com "Vender" em destaque na tela. */
  proxima?: boolean;
  aoReceber: (clienteId: string) => void;
  aoSoltar: () => void;
}) {
  const { estado, agir, hoje } = useLoja();
  const controles = useDragControls();
  const c = cliente(estado, visita.clienteId);
  const fiado = fiadoDo(estado, c.id, hoje);
  const obs = observacoesPendentes(estado, c.id, ["geral", "faltou"]);
  const ultima = ultimaCompra(estado, c.id);
  const reduzir = useReducedMotion();
  const atrasado = fiado.status === "atrasado";

  return (
    <Reorder.Item
      value={visita.id}
      dragListener={false}
      dragControls={controles}
      onDragEnd={aoSoltar}
      layout="position"
      layoutId={`visita-${visita.id}`}
      initial={reduzir ? false : { opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={reduzir ? { opacity: 0 } : { opacity: 0, scale: 0.96, transition: { duration: 0.18 } }}
      transition={{
        opacity: { duration: 0.4, delay: Math.min(ordem, 8) * 0.05 },
        scale: { duration: 0.4, delay: Math.min(ordem, 8) * 0.05, ease: [0.2, 0.8, 0.2, 1] },
        layout: { type: "spring", stiffness: 500, damping: 40 },
      }}
      className={cx(
        "relative flex list-none flex-col gap-4 rounded-2xl bg-white p-4 ring-inset transition-shadow select-none",
        proxima ? "brilho" : "ring-1 ring-linha hover:shadow-cartao",
      )}
      whileDrag={{ scale: 1.02, boxShadow: "0 16px 40px rgb(15 27 45 / 0.18)", zIndex: 10 }}
    >
      {/* Nome / cidade e histórico (A1). O número só aparece com o mapa ao lado. */}
      <div className="flex items-start gap-4">
        <span className="hidden md:flex">
          <Ladrilho tom={proxima ? "acento" : "neutro"}>{numero}</Ladrilho>
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-start gap-2">
            <ViewTransition name={`cliente-${c.id}`} share="morph" default="none">
              <h3 className="line-clamp-2 min-w-0 text-base font-semibold text-pretty text-tinta">{c.nome}</h3>
            </ViewTransition>
            {visita.foraDaRota && (
              <Selo tom="neutro" className="shrink-0">
                Só hoje
              </Selo>
            )}
          </div>
            <p className="truncate text-sm text-suave">
              {c.cidade && `${c.cidade} · `}{ultima ? `pedido ${haDias(ultima, hoje)}` : "nunca comprou"}
            </p>
        </div>
        {visita.foraDaRota && (
          <BotaoRedondo
            rotulo="Tirar da rota de hoje"
            cor="solto"
            onClick={() => agir({ tipo: "tirar_hoje", visitaId: visita.id })}
            className="hover:rotate-90"
          >
            <X size={24} />
          </BotaoRedondo>
        )}
        <button
          type="button"
          onPointerDown={(e) => controles.start(e)}
          className="grid size-12 shrink-0 cursor-grab touch-none place-items-center rounded-full text-suave hover:bg-fundo active:cursor-grabbing"
          aria-label="Arrastar para mudar a ordem"
        >
          <GripVertical size={24} />
        </button>
      </div>

      {/* Débito: o número fala primeiro; a cor só quando atrasado. */}
      {fiado.saldo > 0 && (
        <div className="flex min-w-0 items-center gap-4 md:pl-16">
          <div className="min-w-0 flex-1">
            <p className={cx("num truncate text-xl", atrasado ? "text-atrasado" : "text-naval")}>
              {moeda(fiado.saldo)}
            </p>
            <p className="truncate text-xs text-suave">
              <span className={cx("font-semibold", atrasado ? "text-atrasado" : "text-tinta")}>
                {atrasado ? "Atrasado" : "Em aberto"}
              </span>
              {fiado.diasSemZerar ? ` · ${fiado.diasSemZerar} dias sem zerar` : ""}
            </p>
          </div>
          <Botao variante="contorno" tamanho="p" onClick={() => aoReceber(c.id)}>
            Receber
          </Botao>
        </div>
      )}

      {(obs.length > 0 || proxima) && (
        <div className="flex flex-col gap-2 md:pl-16">
          <AnimatePresence initial={false}>
            {obs.map((o) => (
              <motion.div
                key={o.id}
                exit={reduzir ? { opacity: 0 } : { opacity: 0, height: 0 }}
                transition={{ duration: 0.3 }}
                className="flex min-h-12 items-center gap-2 overflow-hidden border-l-2 border-naval pl-4 text-sm text-tinta"
              >
                <span className="min-w-0 flex-1">{o.texto}</span>
                <button
                  type="button"
                  onClick={() => agir({ tipo: "resolver_obs", id: o.id })}
                  className="grid size-12 shrink-0 place-items-center rounded-full text-suave hover:bg-fundo hover:text-naval"
                  aria-label="Marcar como resolvida"
                >
                  <Check size={16} />
                </button>
              </motion.div>
            ))}
          </AnimatePresence>
          {proxima && <NovaObservacao clienteId={c.id} />}
        </div>
      )}

      <div className="grid grid-cols-[48px_48px_minmax(0,1fr)_minmax(0,1fr)] gap-2 md:pl-16">
        <BotaoRedondo
          rotulo="WhatsApp"
          href={linkWhatsApp(c.whatsapp, `${oi(c.contato)} Aqui é o Renato, da Rekicola.`)}
        >
          <MessageCircle size={24} />
        </BotaoRedondo>
        <BotaoRedondo rotulo="Abrir no mapa" href={linkMapa(c.lat, c.lng)}>
          <MapPin size={24} />
        </BotaoRedondo>
        <button
          type="button"
          onClick={() => agir({ tipo: "visitado", visitaId: visita.id })}
          className={cx(ACAO, "bg-white text-naval ring-1 ring-linha ring-inset hover:bg-fundo")}
        >
          <Check size={24} className="hidden shrink-0 sm:block" /> Visitado
        </button>
        <Ir
          href={`/venda?cliente=${c.id}`}
          className={cx(
            ACAO,
            "group",
            proxima
              ? "bg-naval text-white hover:bg-naval-700"
              : "bg-white text-naval ring-1 ring-linha ring-inset hover:bg-fundo",
          )}
        >
          <ShoppingBag size={24} className="hidden shrink-0 transition-transform duration-300 group-hover:-rotate-12 sm:block" />
          Vender
        </Ir>
      </div>
    </Reorder.Item>
  );
}

/** Observação para a próxima visita (R07), só na parada da vez. */
function NovaObservacao({ clienteId }: { clienteId: string }) {
  const { agir, hoje } = useLoja();
  const [texto, setTexto] = useState("");
  function salvar(e: FormEvent) {
    e.preventDefault();
    const t = texto.trim();
    if (!t) return;
    agir({ tipo: "observar", observacao: { id: novoId("ob"), clienteId, etiqueta: "geral", texto: t, data: hoje } });
    setTexto("");
  }
  return (
    <form onSubmit={salvar} className="flex h-12 items-center gap-2 rounded-full bg-white pr-2 pl-4 ring-1 ring-linha ring-inset focus-within:ring-2 focus-within:ring-turquesa">
      <StickyNote size={16} className="shrink-0 text-suave" />
      <input
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        placeholder="Anotar para a próxima visita"
        aria-label="Observação para a próxima visita"
        className="min-w-0 flex-1 bg-transparent text-sm outline-none"
      />
      {texto.trim() && (
        <button type="submit" className="pressiona h-8 shrink-0 rounded-full px-4 text-sm font-semibold text-naval hover:bg-fundo">
          Salvar
        </button>
      )}
    </form>
  );
}

/** Botões da fileira de ações: texto sem ícone no celular estreito para caber em 360 px. */
const ACAO =
  "pressiona inline-flex h-12 min-w-0 items-center justify-center gap-2 rounded-full px-2 text-base font-semibold whitespace-nowrap sm:px-4";

function haDias(data: string, hoje: string) {
  const d = diasEntre(data, hoje);
  return d <= 0 ? "hoje" : d === 1 ? "ontem" : `há ${d} dias`;
}

const VALOR_FEITA = "pressiona -mr-2 flex h-10 shrink-0 items-center gap-1 rounded-full px-2 text-base text-naval hover:bg-fundo";

/** Quem já foi atendido recolhe para o topo (R06). O valor abre o pedido (A6). */
export function LinhaFeita({ visita, aoAbrirVenda }: { visita: Visita; aoAbrirVenda: (vendaId: string) => void }) {
  const { estado, agir, hoje } = useLoja();
  const c = cliente(estado, visita.clienteId);
  const vendasHoje = vendasAtivas(estado, c.id).filter((v) => v.data === hoje);
  const ultima = vendasHoje.at(-1);
  const venda =
    vendasHoje.length > 0 ? vendasHoje.reduce((s, v) => s + v.total, 0) : null;
  return (
    <motion.li
      layoutId={`visita-${visita.id}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ type: "spring", stiffness: 420, damping: 38 }}
      className="list-none overflow-hidden rounded-2xl"
    >
      <div className="flex h-14 items-center gap-4 rounded-2xl bg-white px-2 pr-4 ring-1 ring-linha ring-inset">
        <span
          className={cx(
            "grid size-10 shrink-0 place-items-center rounded-2xl ring-1 ring-linha ring-inset",
            venda !== null ? "text-turquesa-700" : "text-suave",
          )}
        >
          <motion.svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
            <motion.path
              d="M3.5 8.5 L6.5 11.5 L12.5 4.5"
              fill="none"
              stroke="currentColor"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.32, delay: 0.24 }}
            />
          </motion.svg>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-tinta">{c.nome}</span>
          <span className="block truncate text-xs text-suave">
            {venda === null ? "Sem venda" : vendasHoje.length > 1 ? `Comprou · ${vendasHoje.length} pedidos` : "Comprou"}
          </span>
        </span>
        {ultima ? (
          // Mais de um pedido no dia: a ficha tem todos
          vendasHoje.length > 1 ? (
            <Ir href={`/clientes/ficha?id=${c.id}`} aria-label={`Ver os pedidos de ${c.nome}`} className={VALOR_FEITA}>
              <span className="num">{moeda(venda ?? 0)}</span>
              <ChevronRight size={16} className="text-suave" />
            </Ir>
          ) : (
            <button type="button" onClick={() => aoAbrirVenda(ultima.id)} aria-label={`Ver o pedido de ${c.nome}`} className={VALOR_FEITA}>
              <span className="num">{moeda(venda ?? 0)}</span>
              <ChevronRight size={16} className="text-suave" />
            </button>
          )
        ) : (
          <button
            type="button"
            onClick={() =>
              agir({ tipo: "desfazer_visita", visitaId: visita.id })
            }
            className="h-10 shrink-0 text-sm text-suave underline-offset-2 hover:underline"
          >
            Desfazer
          </button>
        )}
      </div>
    </motion.li>
  );
}
