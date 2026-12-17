"use client";
// C4 Radar de ideias (R43): todas as notas dos clientes num lugar só,
// com busca, filtros por etiqueta, "paga hoje" e o atalho para a ficha.
// Em cima, o que mais de um cliente pediu: candidato a produto novo.
import { ArrowRight, Lightbulb } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { useLoja } from "@/lib/dados/loja";
import type { EtiquetaObservacao, Observacao } from "@/lib/dados/tipos";
import { moeda } from "@/lib/formato";
import { CartaoNota, ETIQUETA } from "../clientes/notas";
import { Busca, CabecalhoPagina, FaixaRolavel, Indicador, Painel } from "../ds";
import { Ir } from "../nav";
import { Chip, entrada, saida, useCelular } from "../ui";

type Filtro = "todas" | EtiquetaObservacao;

const ORDEM: EtiquetaObservacao[] = ["produto", "preco", "faltou", "geral"];

export function TelaRadar() {
  const { estado } = useLoja();
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const [busca, setBusca] = useState("");
  const [resolvidas, setResolvidas] = useState(false);
  const reduzir = useReducedMotion();
  const celular = useCelular();

  const clientes = new Map(estado.clientes.map((c) => [c.id, c]));
  const visiveis = estado.observacoes.filter((o) => resolvidas || !o.resolvida);
  const conta = (f: Filtro) => visiveis.filter((o) => f === "todas" || o.etiqueta === f).length;
  const termo = busca.trim().toLowerCase();
  const lista = visiveis
    .filter((o) => filtro === "todas" || o.etiqueta === filtro)
    .filter((o) => {
      if (!termo) return true;
      const c = clientes.get(o.clienteId);
      return `${o.texto} ${c?.nome ?? ""} ${c?.cidade ?? ""}`.toLowerCase().includes(termo);
    })
    .sort((a, b) => Number(a.resolvida ?? false) - Number(b.resolvida ?? false) || b.data.localeCompare(a.data));

  const pendentes = estado.observacoes.filter((o) => !o.resolvida);
  const ideias = pendentes.filter((o) => o.etiqueta === "produto");
  const precos = pendentes.filter((o) => o.etiqueta === "preco");
  const faltou = pendentes.filter((o) => o.etiqueta === "faltou");
  const grupos = pedidosRepetidos(ideias);

  return (
    <div className="grade gap-y-6 pt-6 md:pt-8">
      <motion.div {...entrada(0, reduzir)} className="tudo">
        <CabecalhoPagina
          titulo="Radar de ideias"
          linha="Pedidos, preços da concorrência e o que faltou"
          acoes={<Busca valor={busca} aoMudar={setBusca} rotulo="Buscar no radar" dica="Produto, cliente ou cidade" className="w-full xl:w-80" />}
        />
      </motion.div>

      {!celular && (
        <motion.div {...entrada(1, reduzir)} className="tudo grid grid-cols-2 gap-4 xl:grid-cols-4 lg:gap-6">
          <Indicador rotulo="Ideias de produto" valor={ideias.length} linha={`de ${new Set(ideias.map((o) => o.clienteId)).size} clientes`} />
          <Indicador rotulo="Preço ou concorrência" valor={precos.length} linha={precos.some((o) => o.pagaHoje) ? "com quanto pagam hoje" : "sem valores"} />
          <Indicador alerta={faltou.length > 0} rotulo="Faltou no carro" valor={faltou.length} linha="para levar na próxima" />
          <Indicador rotulo="Pedido por mais de um" valor={grupos.length} linha={grupos.length ? "candidato a produto" : "nada repetido ainda"} />
        </motion.div>
      )}

      {grupos.length > 0 && (
        <motion.section {...entrada(2, reduzir)} className="tudo flex flex-col gap-4">
          <h2 className="font-titulo text-xl font-bold text-naval">Mais de um cliente pediu</h2>
          <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 lg:gap-6">
            {grupos.map((g, i) => {
              const valores = g.notas.map((n) => n.pagaHoje).filter((v): v is number => Boolean(v));
              const nomes = [...new Set(g.notas.map((n) => clientes.get(n.clienteId)?.nome).filter(Boolean))];
              return (
                <motion.li key={g.rotulo} {...entrada(i + 3, reduzir)} className={i === 0 ? "brilho cartao" : "cartao"}>
                  <div className="flex h-full flex-col gap-4 p-4 lg:p-6">
                    <div className="flex items-start gap-4">
                      <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-naval-50 text-naval">
                        <Lightbulb size={24} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-titulo text-xl font-bold text-pretty text-naval first-letter:uppercase">{g.rotulo}</p>
                        <p className="text-sm text-suave">
                          <span className="num">{nomes.length}</span> clientes · {nomes.join(", ")}
                        </p>
                      </div>
                    </div>
                    {valores.length > 0 && (
                      <p className="text-sm text-tinta">
                        Pagam hoje{" "}
                        <span className="num text-naval">
                          {Math.min(...valores) === Math.max(...valores)
                            ? moeda(valores[0])
                            : `${moeda(Math.min(...valores))} a ${moeda(Math.max(...valores))}`}
                        </span>
                      </p>
                    )}
                    <Ir
                      href={`/estoque?novo=${encodeURIComponent(primeiraMaiuscula(g.rotulo))}`}
                      className="group pressiona mt-auto inline-flex h-12 items-center justify-center gap-2 rounded-full bg-white px-4 font-semibold text-naval ring-1 ring-inset ring-linha hover:bg-fundo"
                    >
                      Cadastrar produto <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
                    </Ir>
                  </div>
                </motion.li>
              );
            })}
          </ul>
        </motion.section>
      )}

      <motion.div {...entrada(3, reduzir)} className="tudo">
        <Painel
          soltoNoCelular
          titulo={filtro === "todas" ? "Todas as notas" : ETIQUETA[filtro].nome}
          detalhe={`${lista.length} ${lista.length === 1 ? "nota" : "notas"} · mais nova primeiro`}
        >
          {/* Chips embaixo do título: são muitos para dividir a linha com ele */}
            <FaixaRolavel className="xl:flex-wrap">
              <Chip ativo={filtro === "todas"} onClick={() => setFiltro("todas")}>
                Todas <span className="opacity-60">{conta("todas")}</span>
              </Chip>
              {ORDEM.map((et) => {
                const Icone = ETIQUETA[et].icone;
                return (
                  <Chip key={et} ativo={filtro === et} onClick={() => setFiltro(et)}>
                    <Icone size={16} /> {ETIQUETA[et].nome} <span className="opacity-60">{conta(et)}</span>
                  </Chip>
                );
              })}
              <span className="mx-2 w-px shrink-0 bg-linha" />
              <Chip ativo={resolvidas} onClick={() => setResolvidas((v) => !v)}>
                Resolvidas
              </Chip>
            </FaixaRolavel>
          <ul className="grid grid-cols-1 gap-2 xl:grid-cols-2">
            <AnimatePresence mode="popLayout">
              {lista.map((o, i) => {
                const c = clientes.get(o.clienteId);
                return (
                  <motion.li key={o.id} layout={!reduzir} {...entrada(i + 4, reduzir)} exit={reduzir ? undefined : saida}>
                    <CartaoNota nota={o} cliente={c ? { id: c.id, nome: c.nome, cidade: c.cidade, foto: c.foto } : undefined} />
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
          {lista.length === 0 && (
            <p className="py-8 text-center text-suave">
              {termo ? "Nada com essa busca." : "Nenhuma nota aqui. Anote na ficha do cliente."}
            </p>
          )}
        </Painel>
      </motion.div>
    </div>
  );
}

function primeiraMaiuscula(t: string) {
  return t.charAt(0).toUpperCase() + t.slice(1);
}

// Palavras que não dizem o produto
const VAZIAS = new Set([
  "quer", "pediu", "pediram", "também", "tambem", "perguntou", "precisa", "para", "pela", "pelo",
  "caixa", "pares", "compra", "internet", "usa", "muito", "bastante", "mais", "menos", "outra",
]);

function palavras(texto: string) {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-z0-9]+/)
    .filter((p) => p.length > 3 && !VAZIAS.has(p));
}

/**
 * Ideias de produto de clientes diferentes que dividem pelo menos duas
 * palavras ("dobradiça com amortecedor"). O rótulo é o trecho em comum,
 * tirado da primeira nota.
 */
function pedidosRepetidos(ideias: Observacao[]) {
  const grupos: { rotulo: string; notas: Observacao[] }[] = [];
  const usadas = new Set<string>();
  for (const a of ideias) {
    if (usadas.has(a.id)) continue;
    const pa = new Set(palavras(a.texto));
    const juntas = ideias.filter(
      (b) => b.id !== a.id && !usadas.has(b.id) && b.clienteId !== a.clienteId && palavras(b.texto).filter((p) => pa.has(p)).length >= 2,
    );
    if (juntas.length === 0) continue;
    const comuns = palavras(juntas[0].texto).filter((p) => pa.has(p));
    [a, ...juntas].forEach((n) => usadas.add(n.id));
    grupos.push({ rotulo: trechoComum(a.texto, comuns), notas: [a, ...juntas] });
  }
  return grupos.sort((x, y) => y.notas.length - x.notas.length);
}

/** Do texto original, o trecho entre a primeira e a última palavra em comum. */
function trechoComum(texto: string, comuns: string[]) {
  const tokens = texto.split(/(\s+)/);
  const norm = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
  const idx = tokens.map((t, i) => (comuns.includes(norm(t)) ? i : -1)).filter((i) => i >= 0);
  if (idx.length === 0) return texto;
  return tokens
    .slice(idx[0], idx.at(-1)! + 1)
    .join("")
    .replace(/[,.;:]+$/, "");
}
