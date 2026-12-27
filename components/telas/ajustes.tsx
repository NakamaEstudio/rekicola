"use client";
// I3 Ajustes: as regras que já estão combinadas (vencimento do fiado e as
// contas da venda), quem usa o app, os dados da empresa e o atalho para os
// primeiros cadastros. "Sair" pede confirmação na própria tela.
import { useNaoSalvo } from "../sair";
import {
  ArrowRight,
  ChevronRight,
  ListChecks,
  LogOut,
  MessageCircle,
  Pencil,
  UserPlus,
  X,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useId, useState, type ReactNode } from "react";
import { novoId } from "@/lib/dados/estado";
import { useLoja } from "@/lib/dados/loja";
import type { Configuracao, Papel } from "@/lib/dados/tipos";
import { diaMes, somarDias, vencimentoPadrao } from "@/lib/domain/datas";
import { mascaraDocumento, mascaraWhatsApp, soDigitos } from "@/lib/domain/enderecos";
import { MARGEM_PADRAO } from "@/lib/domain/preco";
import { DESGASTE_CARRO } from "@/lib/domain/rota";
import { lerValor, linkWhatsApp, moeda, oi, pct, pctExato } from "@/lib/formato";
import { CabecalhoPagina, Ladrilho } from "../ds";
import { MENU, usePerfil } from "../moldura";
import { Ir } from "../nav";
import {
  Botao,
  BotaoRedondo,
  CheckDesenhado,
  Chip,
  ComDica,
  cx,
  Detalhes,
  entrada,
  Folha,
  RodapeFolha,
  Rotulo,
  saida,
  Selo,
} from "../ui";

/** Como cada papel aparece aqui (o NOME_PAPEL do menu usa o nome do Renato). */
const PAPEL: Record<Papel, string> = {
  dono: "Dono",
  admin: "Administração",
  contadora: "Contadora",
};

/** A primeira tela de cada perfil, pelo endereço do menu. */
const TELA: Record<string, string> = {
  "/rota": "Rota do dia",
  "/painel": "Painel do mês",
  "/nf": "Conferir NF",
  "/fiado": "Fiado",
  "/fechamento": "Fechamento",
};

function abreEm(papel: Papel) {
  const item = MENU[papel][0];
  return TELA[item.href] ?? item.rotulo;
}

const MOLA = { type: "spring" as const, stiffness: 420, damping: 36 };

export function TelaAjustes() {
  const { estado } = useLoja();
  const reduzir = useReducedMotion();
  const prontos = Object.values(estado.config.inicio).filter(Boolean).length;
  // A chave nova a cada abertura zera o formulário sem efeito; o conteúdo
  // fica montado na saída para a folha não descer vazia.
  const [convite, setConvite] = useState({ aberta: false, chave: 0 });
  const fecharConvite = () => setConvite((v) => ({ ...v, aberta: false }));

  return (
    <div className="grade gap-y-6 pt-6 pb-12 md:pt-8">
      <motion.div {...entrada(0, reduzir)} className="tudo">
        <CabecalhoPagina titulo="Ajustes" />
      </motion.div>

      <div className="col-span-4 flex min-w-0 flex-col gap-6 lg:col-span-6">
        <motion.div {...entrada(1, reduzir)}>
          <CartaoVencimento />
        </motion.div>
        <motion.div {...entrada(2, reduzir)}>
          <CartaoContas />
        </motion.div>
      </div>

      <div className="col-span-4 flex min-w-0 flex-col gap-6 lg:col-span-6">
        <motion.div {...entrada(3, reduzir)}>
          <CartaoPessoas aoConvidar={() => setConvite((v) => ({ aberta: true, chave: v.chave + 1 }))} />
        </motion.div>
        <motion.div {...entrada(4, reduzir)}>
          <CartaoEmpresa />
        </motion.div>
        <motion.div {...entrada(5, reduzir)}>
          <Ir
            href="/comecar"
            className="group cartao pressiona flex min-w-0 items-center gap-4 p-4 lg:p-6"
          >
            <Ladrilho tom={prontos === 3 ? "acento" : "neutro"}>
              <ListChecks size={24} />
            </Ladrilho>
            <div className="min-w-0 flex-1">
              <p className="truncate text-base font-semibold text-tinta">Primeiros cadastros</p>
              <p className="truncate text-sm text-suave">
                {prontos} de 3 prontos
              </p>
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-turquesa-50">
                <motion.div
                  className="h-full origin-left rounded-full bg-turquesa"
                  initial={reduzir ? false : { scaleX: 0 }}
                  animate={{ scaleX: prontos / 3 }}
                  transition={{ ...MOLA, delay: reduzir ? 0 : 0.3 }}
                />
              </div>
            </div>
            <ChevronRight size={24} className="shrink-0 text-suave transition-transform group-hover:translate-x-0.5" />
          </Ir>
        </motion.div>
        <motion.div {...entrada(6, reduzir)}>
          <Sair />
        </motion.div>
      </div>

      {/* Fora das caixas animadas: transform no pai prenderia a folha */}
      <Folha aberta={convite.aberta} aoFechar={fecharConvite} titulo="Convidar pessoa">
        <FormConvite key={convite.chave} aoFechar={fecharConvite} />
      </Folha>
    </div>
  );
}

/** Caixa branca com título e, na mesma linha, uma ação pequena. A dica abre no "i" ao lado do título. */
function Cartao({
  titulo,
  detalhe,
  dica,
  acao,
  children,
}: {
  titulo: string;
  detalhe?: ReactNode;
  dica?: ReactNode;
  acao?: ReactNode;
  children: ReactNode;
}) {
  const cabecalho = (botao?: ReactNode) => (
    <header className="flex min-h-12 min-w-0 items-center gap-4">
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-1">
          <h2 className="min-w-0 truncate font-titulo text-xl font-bold text-naval">{titulo}</h2>
          {botao}
        </div>
        {detalhe && <p className="truncate text-sm text-suave">{detalhe}</p>}
      </div>
      {acao && <div className="flex shrink-0 items-center gap-2">{acao}</div>}
    </header>
  );
  return (
    <section className="cartao flex min-w-0 flex-col gap-4 p-4 lg:gap-6 lg:p-6">
      {dica ? (
        <ComDica dica={dica} rotulo={`Sobre ${titulo.toLowerCase()}`}>
          {(botao) => cabecalho(botao)}
        </ComDica>
      ) : (
        cabecalho()
      )}
      {children}
    </section>
  );
}

// ——— 1. Vencimento do fiado (regra fechada, só leitura) ———

function CartaoVencimento() {
  const { hoje } = useLoja();
  const exemplos = [somarDias(hoje, -45), hoje];
  return (
    <Cartao
      titulo="Vencimento do fiado"
      dica="Vale para todo fiado. Na hora de vender dá para mudar o prazo daquela venda."
    >
      <div className="flex min-w-0 items-end gap-4">
        <p className="num shrink-0 text-5xl leading-none text-naval">Dia 5</p>
        <p className="min-w-0 pb-1 text-sm text-suave">do mês seguinte à compra</p>
      </div>

      <Detalhes rotulo="Ver exemplos">
        <div className="flex flex-col gap-4">
          <ul className="flex flex-col gap-2">
            {exemplos.map((d) => (
              <li key={d} className="flex min-w-0 items-center gap-2 rounded-2xl bg-fundo px-4 py-3 text-sm">
                <span className="min-w-0 flex-1 truncate text-tinta">
                  {d === hoje ? "Venda de hoje" : "Venda"} <span className="num">{diaMes(d)}</span>
                </span>
                <ArrowRight size={16} className="shrink-0 text-suave" />
                <span className="shrink-0 text-tinta">
                  vence <span className="num text-naval">{diaMes(vencimentoPadrao(d))}</span>
                </span>
              </li>
            ))}
          </ul>

          <dl className="flex flex-col gap-3">
            <div className="flex min-w-0 items-start gap-3">
              <dt className="shrink-0">
                <Selo tom="aberto">Em aberto</Selo>
              </dt>
              <dd className="min-w-0 text-sm text-tinta">até o dia 5</dd>
            </div>
            <div className="flex min-w-0 items-start gap-3">
              <dt className="shrink-0">
                <Selo tom="atrasado">Atrasado</Selo>
              </dt>
              <dd className="min-w-0 text-sm text-tinta">passou do dia 5 sem pagar</dd>
            </div>
          </dl>
        </div>
      </Detalhes>
    </Cartao>
  );
}

// ——— 2. Contas da venda (de onde vêm os números) ———

function CartaoContas() {
  const { estado, agir } = useLoja();
  const { taxa, imposto } = estado.config;
  // null = lendo; textos = editando a taxa e o imposto
  const [textos, setTextos] = useState<{ taxa: string; imposto: string } | null>(null);
  const ler = (t?: string) => (t?.trim() ? lerValor(t) / 100 : NaN);
  const erroDe = (v: number) => (!(v >= 0 && v < 1) ? "De 0 a 99,99" : null);
  const nova = { taxa: ler(textos?.taxa), imposto: ler(textos?.imposto) };
  const erro = { taxa: erroDe(nova.taxa), imposto: erroDe(nova.imposto) };
  const limpo = (v: number) => pctExato(v).replace("%", "");
  useNaoSalvo(textos !== null && (textos.taxa !== limpo(taxa) || textos.imposto !== limpo(imposto)));

  const contas = [
    { rotulo: "Taxa do cartão e boleto", valor: pctExato(taxa), linha: "somada ao total" },
    { rotulo: "Imposto da nota", valor: pctExato(imposto), linha: "com NF ou cupom" },
    { rotulo: "Margem padrão", valor: pct(MARGEM_PADRAO), linha: "sobre o custo" },
    { rotulo: "Desgaste do carro", valor: moeda(DESGASTE_CARRO).replace(",00", ""), linha: "por dia de rota" },
  ];
  return (
    <Cartao
      titulo="Contas da venda"
      dica="Cliente paga: produtos − desconto, mais o imposto da nota, mais a taxa. Lucro: produtos − desconto − custo. Mudar a taxa ou o imposto vale para as próximas vendas. No dinheiro, o desconto vai até imposto + taxa."
      acao={
        textos === null && (
          <Botao variante="fantasma" tamanho="p" onClick={() => setTextos({ taxa: limpo(taxa), imposto: limpo(imposto) })}>
            <Pencil size={16} /> Editar
          </Botao>
        )
      }
    >
      {textos !== null && (
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (erro.taxa || erro.imposto) return;
            agir({
              tipo: "salvar_config",
              config: { taxa: Math.round(nova.taxa * 10000) / 10000, imposto: Math.round(nova.imposto * 10000) / 10000 },
            });
            setTextos(null);
          }}
        >
          <Campo
            rotulo="Taxa do cartão e boleto (%)"
            valor={textos.taxa}
            aoMudar={(t) => setTextos({ ...textos, taxa: t.replace(/[^\d,.]/g, "") })}
            dica="10"
            modo="decimal"
            erro={textos.taxa ? erro.taxa : null}
            autoFocus
          />
          <Campo
            rotulo="Imposto da nota (%)"
            valor={textos.imposto}
            aoMudar={(t) => setTextos({ ...textos, imposto: t.replace(/[^\d,.]/g, "") })}
            dica="10"
            modo="decimal"
            erro={textos.imposto ? erro.imposto : null}
          />
          <div className="flex gap-2">
            <Botao variante="contorno" className="flex-1" onClick={() => setTextos(null)}>
              Cancelar
            </Botao>
            <Botao type="submit" className="flex-1" disabled={Boolean(erro.taxa || erro.imposto)}>
              Salvar
            </Botao>
          </div>
        </form>
      )}
      <dl className="grid grid-cols-2 gap-2">
        {contas.map((c) => (
          <div key={c.rotulo} className="min-w-0 rounded-2xl bg-fundo p-4">
            <dt className="text-xs text-suave">{c.rotulo}</dt>
            <dd className="num truncate text-2xl text-naval">{c.valor}</dd>
            <dd className="truncate text-xs text-suave">{c.linha}</dd>
          </div>
        ))}
      </dl>
    </Cartao>
  );
}

// ——— 3. Quem usa o app ———

function CartaoPessoas({ aoConvidar }: { aoConvidar: () => void }) {
  const { estado, agir } = useLoja();
  const eu = usePerfil();
  const { perfis } = useLoja().estado;
  const reduzir = useReducedMotion();
  const convites = estado.config.convites;

  return (
    <Cartao
      titulo="Quem usa o app"
      detalhe={`${perfis.length} pessoas${convites.length ? ` · ${convites.length} convite${convites.length > 1 ? "s" : ""}` : ""}`}
    >
      <ul className="flex flex-col gap-2">
        {perfis.map((p) => (
          <li key={p.id} className="flex min-w-0 items-center gap-4 rounded-2xl p-2">
            <Ladrilho tom={p.id === eu.id ? "acento" : "neutro"}>{p.nome.slice(0, 1)}</Ladrilho>
            <div className="min-w-0 flex-1">
              <div className="flex min-w-0 flex-wrap items-center gap-x-2">
                <p className="min-w-0 text-base font-semibold text-tinta">
                  {p.nome}
                  {p.id === eu.id && <span className="font-normal text-suave"> · você</span>}
                </p>
                <Selo tom={p.papel === "dono" ? "naval" : "neutro"} className="shrink-0">
                  {PAPEL[p.papel]}
                </Selo>
              </div>
            </div>
          </li>
        ))}
        <AnimatePresence initial={false}>
          {convites.map((c) => (
            <motion.li
              key={c.id}
              layout={!reduzir}
              initial={reduzir ? false : { opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={reduzir ? { opacity: 0 } : { ...saida, height: 0 }}
              transition={MOLA}
              className="overflow-hidden"
            >
              <div className="flex min-w-0 items-center gap-2 rounded-2xl p-2 sm:gap-4">
                {/* No celular o ícone sai para o selo e o papel caberem */}
                <span className="hidden size-12 shrink-0 place-items-center rounded-2xl border border-dashed border-linha text-suave sm:grid">
                  <UserPlus size={24} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-base font-semibold text-tinta">{c.nome}</p>
                  <div className="flex min-w-0 items-center gap-2">
                    <Selo tom="neutro" className="shrink-0">
                      Convite
                    </Selo>
                    <span className="min-w-0 truncate text-sm text-suave">{PAPEL[c.papel]}</span>
                  </div>
                </div>
                <BotaoRedondo
                  tamanho="p"
                  rotulo={`Avisar ${c.nome} no WhatsApp`}
                  href={linkWhatsApp(c.whatsapp, mensagemConvite(c.nome, c.papel, estado.config.empresa.nome))}
                >
                  <MessageCircle size={16} />
                </BotaoRedondo>
                <BotaoRedondo
                  tamanho="p"
                  cor="solto"
                  rotulo={`Tirar o convite de ${c.nome}`}
                  onClick={() => agir({ tipo: "tirar_convite", id: c.id })}
                  className="text-suave hover:text-atrasado"
                >
                  <X size={16} />
                </BotaoRedondo>
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>

      {/* Convida quem é dono ou da administração */}
      {eu.papel !== "contadora" && (
        <Botao variante="contorno" onClick={aoConvidar}>
          <UserPlus size={16} /> Convidar pessoa
        </Botao>
      )}
    </Cartao>
  );
}

function mensagemConvite(nome: string, papel: Papel, empresa: string) {
  const primeiro = nome.trim().split(/\s+/)[0] ?? "";
  return `${oi(primeiro)} Te chamei para usar o app da ${empresa || "Rekicola"} (${PAPEL[papel]}). É só abrir e entrar com este número de WhatsApp.`;
}

function FormConvite({ aoFechar }: { aoFechar: () => void }) {
  const { estado, agir, hoje } = useLoja();
  const reduzir = useReducedMotion();
  const [nome, setNome] = useState("");
  const [whats, setWhats] = useState("");
  const [papel, setPapel] = useState<Papel>("admin");
  const [tentou, setTentou] = useState(false);
  const [enviado, setEnviado] = useState<{ nome: string; whatsapp: string; papel: Papel } | null>(null);

  const digitos = soDigitos(whats);
  useNaoSalvo(!enviado && (nome.trim() !== "" || digitos !== ""));
  const erros = {
    nome: nome.trim().length < 2 ? "Escreva o nome" : null,
    whats: digitos.length < 10 ? "DDD + número" : null,
  };
  const ok = !erros.nome && !erros.whats;

  function convidar() {
    setTentou(true);
    if (!ok) return;
    const convite = { id: novoId("cv"), nome: nome.trim(), whatsapp: digitos, papel, data: hoje };
    agir({ tipo: "convidar", convite });
    setEnviado(convite);
  }

  const troca = reduzir
    ? {}
    : { initial: { opacity: 0, y: 16 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -8 }, transition: { duration: 0.24 } };

  return (
    <AnimatePresence mode="wait" initial={false}>
      {enviado ? (
        <motion.div key="feito" {...troca} className="flex flex-col gap-6 pt-4">
          <div className="flex min-w-0 flex-col items-center gap-4 text-center">
            <CheckDesenhado tamanho={64} />
            <div className="min-w-0">
              <p className="font-titulo text-xl font-bold text-naval">Convite anotado</p>
              <p className="text-sm text-suave [overflow-wrap:anywhere]">
                {enviado.nome} · {PAPEL[enviado.papel]}
              </p>
            </div>
          </div>
          <RodapeFolha>
            <a
              href={linkWhatsApp(enviado.whatsapp, mensagemConvite(enviado.nome, enviado.papel, estado.config.empresa.nome))}
              target="_blank"
              rel="noreferrer"
              onClick={aoFechar}
              className="pressiona inline-flex h-14 items-center justify-center gap-2 rounded-full bg-naval px-6 font-semibold text-white hover:bg-naval-700"
            >
              <MessageCircle size={16} /> Avisar no WhatsApp
            </a>
            <Botao variante="fantasma" onClick={aoFechar}>
              Avisar depois
            </Botao>
          </RodapeFolha>
        </motion.div>
      ) : (
        <motion.form
          key="form"
          {...troca}
          className="flex flex-col gap-6"
          onSubmit={(e) => {
            e.preventDefault();
            convidar();
          }}
        >
          <div className="flex flex-col gap-4">
            <Campo rotulo="Nome" valor={nome} aoMudar={setNome} erro={tentou ? erros.nome : null} />
            <Campo
              rotulo="WhatsApp"
              valor={whats}
              aoMudar={(t) => setWhats(mascaraWhatsApp(t))}
              dica="(47) 99999-0000"
              modo="tel"
              erro={tentou ? erros.whats : null}
            />
          </div>
          <ComDica dica={`Abre em ${abreEm(papel)}.`} rotulo="Onde o app abre" className="flex flex-col gap-2">
            {(botao) => (
              <>
                <div className="flex items-center gap-1">
                  <Rotulo>Entra como</Rotulo>
                  {botao}
                </div>
                <div className="flex flex-wrap gap-2">
                  {(["admin", "contadora", "dono"] as const).map((p) => (
                    <Chip key={p} ativo={papel === p} onClick={() => setPapel(p)}>
                      {PAPEL[p]}
                    </Chip>
                  ))}
                </div>
              </>
            )}
          </ComDica>
          <RodapeFolha>
            {tentou && !ok && <p className="text-center text-sm text-atrasado">Confira os campos em vermelho.</p>}
            <Botao type="submit" tamanho="g">
              Convidar
            </Botao>
          </RodapeFolha>
        </motion.form>
      )}
    </AnimatePresence>
  );
}

// ——— 4. Empresa (edita na própria caixa) ———

type Rascunho = { cnpj: string; whats: string; contador: string; contadorWhats: string };

function CartaoEmpresa() {
  const { estado, agir } = useLoja();
  const reduzir = useReducedMotion();
  const { empresa, contador } = estado.config;
  const [rascunho, setRascunho] = useState<Rascunho | null>(null);
  const [tentou, setTentou] = useState(false);
  const [salvo, setSalvo] = useState(false);

  function editar() {
    setSalvo(false);
    setTentou(false);
    setRascunho({
      cnpj: empresa.cnpj,
      whats: mascaraWhatsApp(empresa.whatsapp),
      contador: contador.nome,
      contadorWhats: mascaraWhatsApp(contador.whatsapp),
    });
  }

  const r = rascunho;
  useNaoSalvo(
    r !== null &&
      (r.cnpj !== empresa.cnpj ||
        soDigitos(r.whats) !== soDigitos(empresa.whatsapp) ||
        r.contador !== contador.nome ||
        soDigitos(r.contadorWhats) !== soDigitos(contador.whatsapp)),
  );
  const erros = r
    ? {
        cnpj: r.cnpj && soDigitos(r.cnpj).length !== 14 ? "CNPJ tem 14 números" : null,
        whats: r.whats && soDigitos(r.whats).length < 10 ? "DDD + número" : null,
        contadorWhats: r.contadorWhats && soDigitos(r.contadorWhats).length < 10 ? "DDD + número" : null,
      }
    : null;
  const ok = !erros || (!erros.cnpj && !erros.whats && !erros.contadorWhats);

  function salvar() {
    if (!r) return;
    setTentou(true);
    if (!ok) return;
    const config: Pick<Configuracao, "empresa" | "contador"> = {
      empresa: { ...empresa, cnpj: r.cnpj.trim(), whatsapp: soDigitos(r.whats) },
      contador: { nome: r.contador.trim(), whatsapp: soDigitos(r.contadorWhats) },
    };
    agir({ tipo: "salvar_config", config });
    setRascunho(null);
    setSalvo(true);
  }

  const troca = reduzir
    ? {}
    : { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -8 }, transition: { duration: 0.2 } };
  // Ler ↔ editar: uma caixa fecha enquanto a outra abre, e a altura acompanha
  const altura = reduzir
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0, height: 0 } }
    : {
        initial: { opacity: 0, height: 0 },
        animate: { opacity: 1, height: "auto" },
        exit: { opacity: 0, height: 0 },
        transition: MOLA,
      };

  return (
    <Cartao
      titulo="Empresa"
      detalhe={empresa.nome}
      acao={
        <AnimatePresence mode="wait" initial={false}>
          {r ? null : salvo ? (
            <motion.span key="salvo" {...troca} className="flex items-center gap-2">
              <Selo tom="ok">Salvo</Selo>
              <Botao variante="fantasma" tamanho="p" onClick={editar}>
                <Pencil size={16} /> Editar
              </Botao>
            </motion.span>
          ) : (
            <motion.span key="editar" {...troca}>
              <Botao variante="fantasma" tamanho="p" onClick={editar}>
                <Pencil size={16} /> Editar
              </Botao>
            </motion.span>
          )}
        </AnimatePresence>
      }
    >
      <div className="min-w-0">
        <AnimatePresence initial={false}>
          {r ? (
            <motion.form
              key="editando"
              {...altura}
              className="-m-1 flex flex-col gap-4 overflow-hidden p-1"
              onSubmit={(e) => {
                e.preventDefault();
                salvar();
              }}
            >
              <Campo
                rotulo="CNPJ"
                valor={r.cnpj}
                aoMudar={(t) => setRascunho({ ...r, cnpj: mascaraDocumento(t) })}
                dica="00.000.000/0000-00"
                modo="numeric"
                erro={tentou ? erros?.cnpj : null}
                autoFocus
              />
              <Campo
                rotulo="WhatsApp da empresa"
                valor={r.whats}
                aoMudar={(t) => setRascunho({ ...r, whats: mascaraWhatsApp(t) })}
                dica="(47) 99999-0000"
                modo="tel"
                erro={tentou ? erros?.whats : null}
              />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Campo
                  rotulo="Contador(a)"
                  valor={r.contador}
                  aoMudar={(t) => setRascunho({ ...r, contador: t })}
                  dica="Nome"
                />
                <Campo
                  rotulo="WhatsApp do contador(a)"
                  valor={r.contadorWhats}
                  aoMudar={(t) => setRascunho({ ...r, contadorWhats: mascaraWhatsApp(t) })}
                  dica="(47) 99999-0000"
                  modo="tel"
                  erro={tentou ? erros?.contadorWhats : null}
                />
              </div>
              <div className="flex gap-2 pt-2">
                <Botao variante="contorno" className="flex-1" onClick={() => setRascunho(null)}>
                  Cancelar
                </Botao>
                <Botao type="submit" className="flex-1">
                  Salvar
                </Botao>
              </div>
            </motion.form>
          ) : (
            <motion.dl key="lendo" {...altura} className="flex flex-col overflow-hidden">
              <Dado rotulo="CNPJ">{empresa.cnpj || "—"}</Dado>
              <Dado rotulo="WhatsApp da empresa">{empresa.whatsapp ? mascaraWhatsApp(empresa.whatsapp) : "—"}</Dado>
              <Dado rotulo="Contador(a)">
                {contador.nome || "—"}
                {contador.whatsapp && <span className="text-suave"> · {mascaraWhatsApp(contador.whatsapp)}</span>}
              </Dado>
            </motion.dl>
          )}
        </AnimatePresence>
      </div>
    </Cartao>
  );
}

function Dado({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="min-w-0 py-3 shadow-[inset_0_-1px_0_var(--color-linha)] first:pt-0 last:pb-0 last:shadow-none">
      <dt className="truncate text-xs text-suave">{rotulo}</dt>
      <dd className="truncate text-sm text-tinta">{children}</dd>
    </div>
  );
}

// ——— 6. Sair deste celular ———

function Sair() {
  const { agir } = useLoja();
  const reduzir = useReducedMotion();
  const [confirmar, setConfirmar] = useState(false);
  const troca = reduzir
    ? {}
    : { initial: { opacity: 0, scale: 0.98 }, animate: { opacity: 1, scale: 1 }, exit: { opacity: 0, scale: 0.98 }, transition: { duration: 0.2 } };

  return (
    <AnimatePresence mode="wait" initial={false}>
      {confirmar ? (
        <motion.div key="confirmar" {...troca} className="cartao flex flex-col gap-4 p-4 lg:p-6">
          <p className="text-sm text-tinta">Os dados ficam salvos neste celular.</p>
          <div className="flex gap-2">
            <Botao variante="contorno" className="flex-1" onClick={() => setConfirmar(false)}>
              Cancelar
            </Botao>
            <Botao variante="perigo" className="flex-1" onClick={() => agir({ tipo: "sair" })}>
              <LogOut size={16} /> Sair
            </Botao>
          </div>
        </motion.div>
      ) : (
        <motion.div key="botao" {...troca}>
          <Botao
            variante="fantasma"
            className="w-full text-atrasado hover:bg-atrasado-50"
            onClick={() => setConfirmar(true)}
          >
            <LogOut size={16} /> Sair deste celular
          </Botao>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ——— Campo de texto (mesmo desenho do cadastro de cliente) ———

function Campo({
  rotulo,
  valor,
  aoMudar,
  dica,
  erro,
  modo,
  autoFocus,
  className,
}: {
  rotulo: string;
  valor: string;
  aoMudar: (v: string) => void;
  dica?: string;
  erro?: string | null;
  modo?: "tel" | "numeric" | "decimal" | "text";
  autoFocus?: boolean;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={cx("flex min-w-0 flex-col gap-2", className)}>
      <label htmlFor={id} className="truncate text-sm text-suave">
        {rotulo}
      </label>
      <input
        id={id}
        value={valor}
        onChange={(e) => aoMudar(e.target.value)}
        placeholder={dica}
        inputMode={modo}
        type={modo === "tel" ? "tel" : "text"}
        autoFocus={autoFocus}
        aria-invalid={Boolean(erro)}
        className={cx(
          "h-12 w-full min-w-0 rounded-2xl bg-white px-4 text-base text-tinta ring-1 outline-none ring-inset placeholder:text-suave/70 focus:ring-2",
          erro ? "ring-atrasado focus:ring-atrasado" : "ring-linha focus:ring-turquesa",
        )}
      />
      {erro && <p className="text-sm text-atrasado">{erro}</p>}
    </div>
  );
}
