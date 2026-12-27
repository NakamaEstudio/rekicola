"use client";
// A1.1 Fechar o dia (R09, R10, R11): custos do dia e lucro líquido,
// terminando numa tela de conquista.
import { useNaoSalvo } from "../sair";
import { CaminhoSimbolo, SIMBOLO_VIEWBOX } from "../marca";
import { Ir, mudarEtapa, Tela } from "../nav";
import { motion, useReducedMotion } from "motion/react";
import { ArrowLeft, Lock, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { rotaDoDia, vendasAtivas } from "@/lib/dados/consultas";
import { useLoja } from "@/lib/dados/loja";
import { dataLonga } from "@/lib/domain/datas";
import { DESGASTE_CARRO, fecharDia } from "@/lib/domain/rota";
import { lerValor, moeda, moedaCurta } from "@/lib/formato";
import { AvatarRenato } from "../marca";
import { Botao, CampoValor, ComDica, cx, entrada, NumeroVivo, Rotulo } from "../ui";

export function TelaFechar() {
  const { estado, agir, hoje } = useLoja();
  const dia = estado.dia;
  const rota = rotaDoDia(estado);
  const [gasolina, setGasolina] = useState(
    dia.custos.gasolina ? String(dia.custos.gasolina) : "",
  );
  const [almoco, setAlmoco] = useState(
    dia.custos.almoco ? String(dia.custos.almoco) : "",
  );
  const [outros, setOutros] = useState(
    dia.custos.outros ? String(dia.custos.outros) : "",
  );
  const [outrosDesc, setOutrosDesc] = useState(
    dia.custos.outrosDescricao ?? "",
  );

  // 3.2: custo digitado e ainda não guardado no fechamento
  useNaoSalvo(
    !dia.fechado &&
      (lerValor(gasolina) !== (dia.custos.gasolina ?? 0) ||
        lerValor(almoco) !== (dia.custos.almoco ?? 0) ||
        lerValor(outros) !== (dia.custos.outros ?? 0) ||
        outrosDesc.trim() !== (dia.custos.outrosDescricao ?? "")),
  );
  const vendas = vendasAtivas(estado).filter((v) => v.data === hoje);
  const custos = {
    gasolina: lerValor(gasolina),
    almoco: lerValor(almoco),
    outros: lerValor(outros),
    outrosDescricao: outrosDesc.trim() || undefined,
  };
  const r = fecharDia(
    dia.visitas.map((v) => {
      const doCliente = vendas.filter((x) => x.clienteId === v.clienteId);
      return {
        resultado: v.resultado,
        vendido: doCliente.reduce((s, x) => s + x.total, 0),
        lucro: doCliente.reduce((s, x) => s + x.lucro, 0),
      };
    }),
    custos,
  );

  const reduzir = useReducedMotion();
  if (dia.fechado)
    return (
      <Tela chave="fechado">
        <Conquista
          r={r}
          aoReabrir={() =>
            mudarEtapa("volta", () => agir({ tipo: "reabrir_dia" }))
          }
        />
      </Tela>
    );

  return (
    <Tela chave="aberto">
      <div className="grade pt-6 pb-12 md:pt-8">
        <div className="col-span-4 flex flex-col gap-6 lg:col-span-8 lg:col-start-3">
          <motion.div
            {...entrada(0, reduzir)}
            className="flex items-center gap-4"
          >
            <Ir
              sentido="volta"
              href="/rota"
              aria-label="Voltar para a rota"
              className="group pressiona grid size-12 shrink-0 place-items-center rounded-full bg-white shadow-cartao"
            >
              <ArrowLeft
                size={24}
                className="transition-transform group-hover:-translate-x-0.5"
              />
            </Ir>
            <div className="min-w-0">
              <h1 className="truncate font-titulo text-3xl font-bold text-naval">Fechar o dia</h1>
              <p className="truncate text-sm text-suave">
                {dataLonga(hoje)} · {rota?.nome}
              </p>
            </div>
          </motion.div>

          <motion.div
            {...entrada(1, reduzir)}
            className="cartao grid grid-cols-3 divide-x divide-linha p-4 lg:p-6 text-center"
          >
            <div>
              <Rotulo>Visitados</Rotulo>
              <p className="num text-2xl text-naval">
                {r.visitados}
                <span className="text-base text-suave">/{r.total}</span>
              </p>
            </div>
            <div>
              <Rotulo>Compraram</Rotulo>
              <p className="num text-2xl text-naval">{r.compraram}</p>
            </div>
            <div>
              <Rotulo>Vendido</Rotulo>
              <NumeroVivo
                valor={r.vendido}
                formatar={moedaCurta}
                className="num block text-2xl text-naval"
              />
            </div>
          </motion.div>

          {r.faltam > 0 && (
            <p className="flex items-center gap-2 rounded-2xl bg-white px-4 py-4 text-sm font-semibold text-tinta ring-1 ring-atrasado/40 ring-inset">
              <TriangleAlert size={24} className="shrink-0 text-atrasado" />
              {r.faltam === 1 ? "Falta 1 cliente" : `Faltam ${r.faltam} clientes`} para fechar a rota
            </p>
          )}

          <motion.div
            {...entrada(2, reduzir)}
            className="cartao flex flex-col gap-4 p-4 lg:p-6"
          >
            <Rotulo>Custos do dia</Rotulo>
            <div className="grid grid-cols-2 gap-4">
              <CampoValor
                rotulo="Gasolina"
                valor={gasolina}
                aoMudar={setGasolina}
              />
              <CampoValor rotulo="Almoço" valor={almoco} aoMudar={setAlmoco} />
            </div>
            <ComDica dica="Valor fixo por dia de rota, já entra nos custos." rotulo="Sobre o desgaste do carro">
              {(botao) => (
                <div className="flex items-center justify-between rounded-2xl bg-white ring-1 ring-linha ring-inset px-4 py-4">
                  <span className="flex items-center gap-2 text-sm text-suave">
                    <Lock size={16} /> Desgaste do carro {botao}
                  </span>
                  <span className="num text-lg text-tinta">
                    {moeda(DESGASTE_CARRO)}
                  </span>
                </div>
              )}
            </ComDica>
            <div className="grid grid-cols-[1fr_1.4fr] gap-4">
              <CampoValor rotulo="Outros" valor={outros} aoMudar={setOutros} />
              <label className="block">
                <span className="mb-2 block text-sm text-suave">O quê</span>
                <input
                  value={outrosDesc}
                  onChange={(e) => setOutrosDesc(e.target.value)}
                  placeholder="Pedágio"
                  className="h-12 w-full rounded-2xl bg-white px-4 text-base outline-none ring-1 ring-linha ring-inset focus:ring-2 focus:ring-turquesa"
                />
              </label>
            </div>
          </motion.div>

          <motion.div
            {...entrada(3, reduzir)}
            className="cartao flex flex-col gap-2 p-4 lg:p-6"
          >
            <Linha rotulo="Lucro das vendas" valor={r.lucroVendas} />
            <Linha rotulo="Custos" valor={-r.totalCustos} />
            <div className="mt-2 flex items-end justify-between pt-4 shadow-[inset_0_1px_0_#E5E8EC]">
              <span className="font-semibold text-naval">Lucro líquido</span>
              <NumeroVivo
                valor={r.lucroLiquido}
                formatar={moeda}
                className={cx(
                  "num text-3xl",
                  r.lucroLiquido < 0 ? "text-atrasado" : "text-turquesa-700",
                )}
              />
            </div>
          </motion.div>

          <Botao
            tamanho="g"
            onClick={() =>
              mudarEtapa("avanca", () => agir({ tipo: "fechar_dia", custos }))
            }
          >
            Fechar o dia
          </Botao>
        </div>
      </div>
    </Tela>
  );
}

function Linha({ rotulo, valor }: { rotulo: string; valor: number }) {
  return (
    <div className="flex justify-between text-base">
      <span className="text-suave">{rotulo}</span>
      <span className="num text-tinta">{moeda(valor)}</span>
    </div>
  );
}

function Conquista({
  r,
  aoReabrir,
}: {
  r: ReturnType<typeof fecharDia>;
  aoReabrir: () => void;
}) {
  const reduzir = useReducedMotion();
  const numeros = [
    { rotulo: "Vendido", valor: r.vendido, cor: "text-naval" },
    { rotulo: "Custos", valor: r.totalCustos, cor: "text-suave" },
    {
      rotulo: "Lucro líquido",
      valor: r.lucroLiquido,
      cor: r.lucroLiquido < 0 ? "text-atrasado" : "text-turquesa-700",
    },
  ];
  return (
    <div className="grade pt-12 pb-12">
      <div className="col-span-4 flex flex-col items-center gap-6 text-center lg:col-span-6 lg:col-start-4">
        <div className="relative grid place-items-center">
          {!reduzir && <Estouro />}
          <motion.div
            initial={reduzir ? false : { scale: 0.4, opacity: 0, rotate: -12 }}
            animate={{ scale: 1, opacity: 1, rotate: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 16 }}
          >
            <AvatarRenato tamanho={88} />
          </motion.div>
        </div>
        <div>
          <h1 className="font-titulo text-3xl font-bold text-naval">
            Dia fechado
          </h1>
          <p className="text-suave">
            {r.visitados} visitas · {r.compraram}{" "}
            {r.compraram === 1 ? "venda" : "vendas"}
          </p>
        </div>
        <ul className="flex w-full flex-col gap-4">
          {numeros.map((n, i) => (
            <motion.li
              key={n.rotulo}
              initial={reduzir ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                delay: 0.3 + i * 0.16,
                duration: 0.4,
                ease: [0.2, 0.8, 0.2, 1],
              }}
              className={cx(
                "cartao flex items-center justify-between px-6",
                i === 2 ? "py-6" : "py-4",
              )}
            >
              <span className="text-suave">{n.rotulo}</span>
              <NumeroVivo
                valor={n.valor}
                formatar={moeda}
                duracao={0.9}
                className={cx("num", i === 2 ? "text-4xl" : "text-2xl", n.cor)}
              />
            </motion.li>
          ))}
        </ul>
        <div className="grid w-full grid-cols-2 gap-2">
          <Botao variante="contorno" onClick={aoReabrir}>
            Reabrir
          </Botao>
          <Ir
            sentido="volta"
            href="/rota"
            className="pressiona flex h-12 items-center justify-center rounded-full bg-naval text-base font-semibold text-white"
          >
            Ver a rota
          </Ir>
        </div>
      </div>
    </div>
  );
}

/** Setas da marca saindo do avatar quando o dia fecha. */
function Estouro() {
  const pecas = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2;
    return {
      x: Math.cos(a) * 96,
      y: Math.sin(a) * 96,
      giro: (a * 180) / Math.PI,
      cor: i % 2 ? "#1B365D" : "#00BCAA",
    };
  });
  return (
    <div
      className="pointer-events-none absolute inset-0 grid place-items-center"
      aria-hidden
    >
      {pecas.map((p, i) => (
        <motion.svg
          key={i}
          width="12"
          height="20"
          viewBox={SIMBOLO_VIEWBOX}
          className="absolute"
          initial={{ x: 0, y: 0, opacity: 0, scale: 0.4, rotate: p.giro }}
          animate={{
            x: p.x,
            y: p.y,
            opacity: [0, 1, 0],
            scale: 1,
            rotate: p.giro,
          }}
          transition={{ duration: 1.1, delay: 0.15, ease: [0.2, 0.8, 0.2, 1] }}
        >
          <CaminhoSimbolo direita fill={p.cor} />
        </motion.svg>
      ))}
    </div>
  );
}
