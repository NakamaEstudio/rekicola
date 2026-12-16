"use client";
// C1 Clientes (R39, R40, R41): filtros, aviso de inativação e
// "chamar de volta" com mensagem pronta.
import { MessageCircle } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { fiadoDo, situacaoDo, ultimaCompra } from "@/lib/dados/consultas";
import { useLoja } from "@/lib/dados/loja";
import { dataCurta, diaMes, somarDias } from "@/lib/domain/datas";
import { linkWhatsApp, moeda } from "@/lib/formato";
import { Busca, CabecalhoPagina, Linha, Painel, FaixaRolavel } from "../ds";
import { BotaoRedondo, Chip, cx, entrada, saida } from "../ui";

type Filtro = "ativos" | "fiado" | "sumidos" | "inativos";

export function TelaClientes() {
  const { estado, hoje } = useLoja();
  const [filtro, setFiltro] = useState<Filtro>("ativos");
  const [busca, setBusca] = useState("");
  const reduzir = useReducedMotion();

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
    `${l.c.nome} ${l.c.cidade}`.toLowerCase().includes(busca.toLowerCase()),
  );

  const nSumidos = grupos.sumidos.length;
  const nFiado = grupos.fiado.length;

  return (
    <div className="grade gap-y-6 pt-6 md:pt-8">
      <motion.div {...entrada(0, reduzir)} className="tudo">
        <CabecalhoPagina
          titulo="Clientes"
          linha={`${grupos.ativos.length} ativos · ${nSumidos} sem comprar há mais de 45 dias`}
          acoes={
            <Busca valor={busca} aoMudar={setBusca} rotulo="Buscar cliente" dica="Nome ou cidade" className="w-full xl:w-80" />
          }
        />
      </motion.div>

      <motion.div {...entrada(1, reduzir)} className="tudo">
        <Painel
          soltoNoCelular
          titulo={TITULO[filtro]}
          detalhe={`${lista.length} ${lista.length === 1 ? "cliente" : "clientes"}${nFiado && filtro === "ativos" ? ` · ${nFiado} com fiado` : ""}`}
          acao={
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
                    className="h-full"
                    duasLinhas="celular"
                    titulo={c.nome}
                    meta={
                      <>
                        {c.cidade} ·{" "}
                        {fiado.saldo > 0 ? (
                          <span className={cx("font-semibold", fiado.status === "atrasado" ? "text-atrasado" : "text-tinta")}>
                            Deve {moeda(fiado.saldo)}
                          </span>
                        ) : (
                          <span className="font-semibold text-turquesa-700">Em dia</span>
                        )}
                      </>
                    }
                    meta2={
                      sit.inativaEm ? (
                        <span className="text-atrasado">Vira inativo em {sit.inativaEm} dias</span>
                      ) : sit.chamarDeVolta ? (
                        `Sem comprar há ${sit.diasSemComprar} dias`
                      ) : ultima ? (
                        `Último pedido em ${diaMes(ultima)}`
                      ) : (
                        "Nunca comprou"
                      )
                    }
                    fim={
                      <BotaoRedondo
                        tamanho="p"
                        rotulo={sit.chamarDeVolta ? "Chamar de volta" : `WhatsApp de ${c.nome}`}
                        href={linkWhatsApp(
                          c.whatsapp,
                          sit.chamarDeVolta
                            ? `Oi, ${c.contato}! Aqui é o Renato, da Rekicola. Faz tempo que não passo aí em ${c.cidade}. Vou estar na região ${dataCurta(somarDias(hoje, 7))}. Precisa de alguma coisa?`
                            : `Oi, ${c.contato}! Aqui é o Renato, da Rekicola.`,
                        )}
                      >
                        <MessageCircle size={16} />
                      </BotaoRedondo>
                    }
                  />
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
          {lista.length === 0 && <p className="py-8 text-center text-suave">Ninguém nessa lista.</p>}
        </Painel>
      </motion.div>
    </div>
  );
}

const TITULO: Record<Filtro, string> = {
  ativos: "Clientes ativos",
  fiado: "Com fiado",
  sumidos: "Sem comprar há mais de 45 dias",
  inativos: "Inativos",
};
