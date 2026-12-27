"use client";
// C1 Clientes (R39, R40, R41): filtros, aviso de inativação e
// "chamar de volta" com mensagem pronta.
import { ArrowRight, MessageCircle, Plus, Radar } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { contem } from "@/lib/busca";
import { fiadoDo, situacaoDo, ultimaCompra } from "@/lib/dados/consultas";
import { useLoja } from "@/lib/dados/loja";
import { dataCurta, diaMes, somarDias } from "@/lib/domain/datas";
import { linkWhatsApp, moeda, oi } from "@/lib/formato";
import { FolhaCliente } from "../clientes/form-cliente";
import { AvatarCliente } from "../imagens";
import { Busca, CabecalhoPagina, Linha, PainelLista, FaixaRolavel } from "../ds";
import { Ir, useIr } from "../nav";
import { Botao, BotaoRedondo, Chip, cx, entrada, saida } from "../ui";

type Filtro = "ativos" | "fiado" | "sumidos" | "inativos";

export function TelaClientes() {
  const { estado, agir, hoje } = useLoja();
  const { ir } = useIr();
  const [filtro, setFiltro] = useState<Filtro>("ativos");
  const [busca, setBusca] = useState("");
  // O Painel do mês e os Primeiros cadastros abrem aqui com ?novo=1
  const veioPeloLink = useSearchParams().get("novo") === "1";
  const router = useRouter();
  const [novo, setNovoBruto] = useState(veioPeloLink);
  const setNovo = (v: boolean) => {
    setNovoBruto(v);
    // fecha e tira o ?novo=1, para voltar ou recarregar não abrir de novo
    if (!v && veioPeloLink) router.replace("/clientes");
  };
  const reduzir = useReducedMotion();
  const notasRadar = estado.observacoes.filter((o) => !o.resolvida && (o.etiqueta === "produto" || o.etiqueta === "preco")).length;

  const todos = estado.clientes
    .map((c) => ({
      c,
      fiado: fiadoDo(estado, c.id, hoje),
      sit: situacaoDo(estado, c.id, hoje),
      ultima: ultimaCompra(estado, c.id),
    }))
    .map((l) => ({ ...l, inativo: !l.c.ativo || l.sit.inativo }))
    .sort((a, b) => a.c.nome.localeCompare(b.c.nome, "pt-BR"));

  const grupos: Record<Filtro, typeof todos> = {
    ativos: todos.filter((l) => !l.inativo),
    fiado: todos.filter((l) => l.fiado.saldo > 0),
    sumidos: todos
      .filter((l) => !l.inativo && l.sit.chamarDeVolta)
      .sort(
        (a, b) => (b.sit.diasSemComprar ?? 0) - (a.sit.diasSemComprar ?? 0),
      ),
    inativos: todos.filter((l) => l.inativo),
  };
  const lista = grupos[filtro].filter((l) =>
    contem(`${l.c.nome} ${l.c.cidade} ${l.c.bairro} ${l.c.contato}`, busca),
  );

  return (
    <div className="grade gap-y-6 pt-6 md:pt-8">
      <motion.div {...entrada(0, reduzir)} className="tudo">
        <CabecalhoPagina
          titulo="Clientes"
          acoes={
            <>
              <Busca valor={busca} aoMudar={setBusca} rotulo="Buscar cliente" dica="Nome ou cidade" className="min-w-0 flex-1 xl:w-80 xl:flex-none" />
              <Botao className="shrink-0" onClick={() => setNovo(true)}>
                <Plus size={16} strokeWidth={2.5} /> <span className="hidden sm:inline">Novo cliente</span>
                <span className="sm:hidden">Novo</span>
              </Botao>
            </>
          }
        />
      </motion.div>

      {/* No celular o Radar não cabe na barra de baixo: entra por aqui */}
      <motion.div {...entrada(1, reduzir)} className="tudo md:hidden">
        <Ir
          href="/radar"
          className="group pressiona flex h-16 items-center gap-4 rounded-2xl bg-white px-4 ring-1 ring-inset ring-linha"
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-naval-50 text-naval">
            <Radar size={24} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold text-tinta">Radar de ideias</span>
            <span className="block truncate text-sm text-suave">
              <span className="num">{notasRadar}</span> pedidos e preços
            </span>
          </span>
          <ArrowRight size={24} className="shrink-0 text-suave transition-transform group-hover:translate-x-0.5" />
        </Ir>
      </motion.div>

      <motion.div {...entrada(1, reduzir)} className="tudo">
        <PainelLista
          titulo={TITULO[filtro]}
          filtros={
            <FaixaRolavel>
              {(
                [
                  ["ativos", "Ativos"],
                  ["fiado", "Com fiado"],
                  ["sumidos", "+45 dias"],
                  ["inativos", "Inativos"],
                ] as const
              ).map(([v, t]) => (
                <Chip key={v} ativo={filtro === v} onClick={() => setFiltro(v)}>
                  {t} <span className="opacity-60">{grupos[v].length}</span>
                </Chip>
              ))}
            </FaixaRolavel>
          }
        >
          <ul className="grid grid-cols-1 gap-2 xl:grid-cols-2">
            <AnimatePresence mode="popLayout">
              {lista.map(({ c, fiado, sit, ultima }, i) => (
                <motion.li key={c.id} layout={!reduzir} {...entrada(i + 2, reduzir)} exit={reduzir ? undefined : saida}>
                  <Linha
                    className="relative h-full transition-shadow hover:shadow-cartao"
                    duasLinhas="celular"
                    inicio={<AvatarCliente cliente={c} />}
                    titulo={
                      // O link cobre a linha toda; o WhatsApp fica por cima dele
                      <Ir href={`/clientes/ficha?id=${c.id}`} className="after:absolute after:inset-0 after:rounded-2xl after:content-['']">
                        {c.nome}
                      </Ir>
                    }
                    meta={
                      <>
                        {c.cidade && `${c.cidade} · `}
                        {fiado.saldo > 0 ? (
                          <span className={cx("font-semibold", fiado.status === "atrasado" ? "text-atrasado" : "text-tinta")}>
                            Deve {moeda(fiado.saldo)}
                          </span>
                        ) : fiado.credito > 0 ? (
                          <span className="font-semibold text-turquesa-700">Crédito {moeda(fiado.credito)}</span>
                        ) : (
                          <span className="font-semibold text-turquesa-700">Em dia</span>
                        )}
                      </>
                    }
                    meta2={
                      sit.chamarDeVolta && ultimaChamada(c.chamadas) ? (
                        `Chamado de volta ${diaMes(ultimaChamada(c.chamadas)!)}`
                      ) : sit.inativaEm ? (
                        <span className="text-atrasado">Vira inativo em {sit.inativaEm} dias</span>
                      ) : sit.chamarDeVolta ? (
                        `${sit.diasSemComprar} dias sem comprar`
                      ) : ultima ? (
                        `Último pedido ${diaMes(ultima)}`
                      ) : (
                        "Nunca comprou"
                      )
                    }
                    fim={
                      c.whatsapp ? (
                        <BotaoRedondo
                          tamanho="p"
                          className="relative z-10"
                          rotulo={sit.chamarDeVolta ? "Chamar de volta" : `WhatsApp de ${c.nome}`}
                          // R41: chamar de volta fica registrado na ficha
                          onClick={sit.chamarDeVolta ? () => agir({ tipo: "chamar_de_volta", clienteId: c.id, data: hoje }) : undefined}
                          href={linkWhatsApp(
                            c.whatsapp,
                            sit.chamarDeVolta
                              ? `${oi(c.contato)} Aqui é o Renato, da Rekicola. Faz tempo que não passo aí${c.cidade ? ` em ${c.cidade}` : ""}. Vou estar na região ${dataCurta(somarDias(hoje, 7))}. Precisa de alguma coisa?`
                              : `${oi(c.contato)} Aqui é o Renato, da Rekicola.`,
                          )}
                        >
                          <MessageCircle size={16} />
                        </BotaoRedondo>
                      ) : undefined
                    }
                  />
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
          {lista.length === 0 && <p className="py-8 text-center text-suave">Ninguém nessa lista</p>}
        </PainelLista>
      </motion.div>

      <FolhaCliente
        aberta={novo}
        aoFechar={() => setNovo(false)}
        aoSalvar={(id, vender) => ir(vender ? `/venda?cliente=${id}` : `/clientes/ficha?id=${id}`)}
      />
    </div>
  );
}

/** Última chamada para voltar (R41). */
function ultimaChamada(chamadas?: string[]) {
  return chamadas?.at(-1);
}

const TITULO: Record<Filtro, string> = {
  ativos: "Clientes ativos",
  fiado: "Com fiado",
  sumidos: "Sem comprar há +45 dias",
  inativos: "Inativos",
};
