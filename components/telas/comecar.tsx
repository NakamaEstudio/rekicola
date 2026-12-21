"use client";
// I2 Primeiros cadastros: três passos antes de largar o caderno (clientes
// ativos, produtos principais e estoque inicial). Quem já tem lista pronta
// manda o arquivo e a Nákama coloca no app (nada sobe daqui).
import { ArrowRight, FileUp, Undo2 } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useRef } from "react";
import { useLoja } from "@/lib/dados/loja";
import type { PassoInicio } from "@/lib/dados/tipos";
import { diaMes } from "@/lib/domain/datas";
import { CabecalhoPagina, Ladrilho } from "../ds";
import { MENU, usePerfil } from "../moldura";
import { Ir } from "../nav";
import { Botao, BotaoRedondo, CheckDesenhado, ComDica, cx, entrada } from "../ui";

const MOLA = { type: "spring" as const, stiffness: 420, damping: 36 };

type Passo = {
  passo: PassoInicio;
  titulo: string;
  linha: string;
  /** Linha curta quando já está pronto. */
  pronto: string;
  href: string;
  acao: string;
};

export function TelaComecar() {
  const { estado, agir, hoje } = useLoja();
  const perfil = usePerfil();
  const reduzir = useReducedMotion();
  const arquivo = useRef<HTMLInputElement>(null);
  const { inicio, importacao } = estado.config;

  const clientes = estado.clientes.filter((c) => c.ativo).length;
  const produtos = estado.produtos.length;
  const passos: Passo[] = [
    {
      passo: "clientes",
      titulo: "Clientes ativos",
      linha: `${clientes} cadastrados`,
      pronto: `${clientes} cadastrados`,
      href: "/clientes?novo=1",
      acao: "Cadastrar mais",
    },
    {
      passo: "produtos",
      titulo: "Produtos principais",
      linha: `${produtos} cadastrados`,
      pronto: `${produtos} cadastrados`,
      // ?novo=1 abre a folha de produto novo, vazia
      href: "/estoque?novo=1",
      acao: "Cadastrar mais",
    },
    {
      passo: "estoque",
      titulo: "Estoque inicial",
      linha: "Tudo o que você tem hoje",
      pronto: "Contado",
      // ?entrada=1 abre o Dar entrada
      href: "/estoque?entrada=1",
      acao: "Dar entrada",
    },
  ];

  const feitos = passos.filter((p) => inicio[p.passo]).length;
  const faltam = passos.length - feitos;
  const daVez = passos.find((p) => !inicio[p.passo])?.passo;
  const destino = MENU[perfil.papel][0].href;

  return (
    <div className="grade gap-y-6 pt-6 pb-12 md:pt-8">
      <motion.div {...entrada(0, reduzir)} className="tudo flex flex-col gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <CabecalhoPagina titulo="Primeiros cadastros" />
          <p className="text-sm text-suave">
            <span className="num text-naval">{feitos} de 3</span> prontos
          </p>
        </div>
        <div
          className="h-2 overflow-hidden rounded-full bg-turquesa-50 lg:max-w-xl"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={3}
          aria-valuenow={feitos}
          aria-label="Passos prontos"
        >
          <motion.div
            className="h-full origin-left rounded-full bg-turquesa"
            initial={reduzir ? false : { scaleX: 0 }}
            animate={{ scaleX: feitos / 3 }}
            transition={{ ...MOLA, delay: reduzir ? 0 : 0.2 }}
          />
        </div>
      </motion.div>

      <ol className="col-span-4 flex min-w-0 flex-col gap-4 lg:col-span-7 lg:row-start-2">
        {passos.map((p, i) => {
          const pronto = inicio[p.passo];
          const vez = p.passo === daVez;
          const marcar = (v: boolean) => agir({ tipo: "passo_inicio", passo: p.passo, pronto: v });
          return (
            <motion.li
              key={p.passo}
              {...entrada(i + 1, reduzir)}
              layout={!reduzir}
              className={cx("min-w-0", vez && "brilho cartao")}
            >
              <motion.div
                layout={!reduzir}
                className={cx("flex min-w-0 flex-col p-4 lg:p-6", !vez && "cartao")}
              >
                <div className="flex min-w-0 items-center gap-4">
                  <motion.span layout={!reduzir ? "position" : false} className="grid size-12 shrink-0 place-items-center">
                    {pronto ? (
                      <CheckDesenhado tamanho={40} />
                    ) : (
                      <Ladrilho tom={vez ? "acento" : "neutro"}>{i + 1}</Ladrilho>
                    )}
                  </motion.span>
                  <motion.div layout={!reduzir ? "position" : false} className="min-w-0 flex-1">
                    <p className={cx("truncate text-base font-semibold", pronto ? "text-suave" : "text-tinta")}>
                      {p.titulo}
                    </p>
                    <p className={cx("text-sm", pronto ? "truncate text-turquesa-700" : "text-suave")}>
                      {pronto ? p.pronto : p.linha}
                    </p>
                  </motion.div>
                  {pronto && (
                    <BotaoRedondo
                      tamanho="p"
                      cor="solto"
                      rotulo={`Desfazer: ${p.titulo} ainda não está pronto`}
                      onClick={() => marcar(false)}
                      className="text-suave hover:-rotate-45"
                    >
                      <Undo2 size={16} />
                    </BotaoRedondo>
                  )}
                </div>

                <AnimatePresence initial={false}>
                  {!pronto && (
                    <motion.div
                      key="acoes"
                      initial={reduzir ? { opacity: 0 } : { opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={reduzir ? { opacity: 0 } : { opacity: 0, height: 0 }}
                      transition={MOLA}
                      className="overflow-hidden"
                    >
                      <div className="flex min-w-0 flex-col gap-2 pt-4 sm:flex-row">
                        <Ir
                          href={p.href}
                          className={cx(
                            "group pressiona inline-flex h-12 min-w-0 shrink-0 items-center sm:flex-1 justify-center gap-2 rounded-full px-4 font-semibold",
                            vez ? "bg-naval text-white hover:bg-naval-700" : "bg-white text-naval ring-1 ring-linha ring-inset hover:bg-fundo",
                          )}
                        >
                          <span className="truncate">{p.acao}</span>
                          <ArrowRight size={16} className="shrink-0 transition-transform group-hover:translate-x-0.5" />
                        </Ir>
                        <Botao
                          variante={vez ? "contorno" : "fantasma"}
                          className="shrink-0"
                          onClick={() => marcar(true)}
                        >
                          Pronto
                        </Botao>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            </motion.li>
          );
        })}
      </ol>

      <motion.aside
        {...entrada(4, reduzir)}
        className="col-span-4 flex min-w-0 flex-col gap-4 rounded-[24px] border-2 border-dashed border-linha p-4 lg:col-span-5 lg:col-start-8 lg:row-span-2 lg:row-start-2 lg:self-start lg:p-6"
      >
        <ComDica dica="A Nákama coloca tudo no app e avisa quando estiver pronto." rotulo="Como funciona o envio">
          {(botao) => (
            <div className="flex min-w-0 items-start gap-4">
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-naval-50 text-naval">
                <FileUp size={24} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 items-center gap-1">
                  <h2 className="min-w-0 font-titulo text-xl font-bold text-naval">Tem uma lista pronta?</h2>
                  {botao}
                </div>
                <p className="text-sm text-suave">Planilha ou foto do caderno</p>
              </div>
            </div>
          )}
        </ComDica>

        <AnimatePresence initial={false}>
          {importacao && (
            <motion.p
              key={`${importacao.arquivo}-${importacao.data}`}
              initial={reduzir ? { opacity: 0 } : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.24 }}
              className="rounded-2xl bg-turquesa-50 px-4 py-3 text-sm text-turquesa-700 [overflow-wrap:anywhere]"
            >
              Recebido: <span className="font-semibold">{importacao.arquivo}</span> ·{" "}
              <span className="num">{diaMes(importacao.data)}</span>
            </motion.p>
          )}
        </AnimatePresence>

        <input
          ref={arquivo}
          type="file"
          accept=".xlsx,.xls,.csv,image/*,.pdf"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) agir({ tipo: "importar_arquivo", arquivo: f.name, data: hoje });
            e.target.value = "";
          }}
        />
        <Botao variante="contorno" onClick={() => arquivo.current?.click()}>
          <FileUp size={16} /> {importacao ? "Enviar outro arquivo" : "Enviar arquivo"}
        </Botao>
      </motion.aside>

      <motion.div {...entrada(5, reduzir)} className="col-span-4 lg:col-span-7 lg:col-start-1 lg:row-start-3">
        {faltam === 0 ? (
          <Ir
            href={destino}
            sentido="aba"
            className="group pressiona flex h-14 w-full items-center justify-center gap-2 rounded-full bg-naval px-6 font-semibold text-white hover:bg-naval-700"
          >
            Começar a usar
            <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
          </Ir>
        ) : (
          <Ir
            href={destino}
            sentido="aba"
            className="pressiona flex min-h-14 w-full flex-col items-center justify-center rounded-full bg-white px-6 py-2 text-naval ring-1 ring-linha ring-inset hover:bg-fundo"
          >
            <span className="font-semibold">Começar a usar</span>
            <span className="text-xs text-suave">
              {faltam === 1 ? "falta 1 passo" : `faltam ${faltam} passos`}
            </span>
          </Ir>
        )}
      </motion.div>
    </div>
  );
}
