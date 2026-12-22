"use client";
// C3 Novo cliente (R37, R38): só o nome é obrigatório. Endereço por CEP,
// por "onde estou" ou digitado, e o ponto exato num pin no mapa. Termina em
// "Salvar" ou "Salvar e vender".
// A mesma folha edita o cadastro a partir da ficha (C2).
import { LocateFixed, MapPin, MapPinned } from "lucide-react";
import { useId, useRef, useState, type ReactNode } from "react";
import { novoId } from "@/lib/dados/estado";
import { rotasAtivas } from "@/lib/dados/consultas";
import { useLoja } from "@/lib/dados/loja";
import { textoRepeticao } from "@/lib/domain/rotas";
import type { Cliente } from "@/lib/dados/tipos";
import {
  cidadeMaisPerto,
  cidadePorCep,
  cidadePorNome,
  CIDADES,
  mascaraCep,
  mascaraWhatsApp,
  soDigitos,
} from "@/lib/domain/enderecos";
import { simples } from "@/lib/busca";
import { enderecoPorCep, enderecoPorPonto, pontoDoEndereco, type EnderecoAchado, type Ponto } from "@/lib/endereco-online";
import { FaixaRolavel } from "../ds";
import { AvatarCliente, CampoFoto } from "../imagens";
import { MapaPin } from "./mapa-pin";
import { Botao, Chip, cx, Folha, Rotulo } from "../ui";

type Modo = "cep" | "aqui" | "digitar";

/** De onde veio o ponto: o GPS e o pin mandam; o do endereço é aproximado. */
type Posicao = Ponto & { origem: "gps" | "pin" | "endereco" };

export function FolhaCliente({
  aberta,
  aoFechar,
  inicial,
  aoSalvar,
}: {
  aberta: boolean;
  aoFechar: () => void;
  /** Com cliente: edita. Sem: cadastra. */
  inicial?: Cliente;
  aoSalvar?: (id: string, vender: boolean) => void;
}) {
  return (
    <Folha aberta={aberta} aoFechar={aoFechar} titulo={inicial ? "Editar cliente" : "Novo cliente"}>
      {aberta && (
        <FormCliente
          key={inicial?.id ?? "novo"}
          inicial={inicial}
          aoCancelar={aoFechar}
          aoSalvar={(id, vender) => {
            aoFechar();
            aoSalvar?.(id, vender);
          }}
        />
      )}
    </Folha>
  );
}

function FormCliente({
  inicial,
  aoCancelar,
  aoSalvar,
}: {
  inicial?: Cliente;
  aoCancelar: () => void;
  aoSalvar: (id: string, vender: boolean) => void;
}) {
  const { estado, agir, hoje } = useLoja();
  // O id nasce já no formulário para a prévia do avatar ser a definitiva
  const [id] = useState(() => inicial?.id ?? novoId("c"));
  const [foto, setFoto] = useState<string | undefined>(inicial?.foto);
  const [nome, setNome] = useState(inicial?.nome ?? "");
  const [contato, setContato] = useState(inicial?.contato ?? "");
  const [whats, setWhats] = useState(mascaraWhatsApp(inicial?.whatsapp ?? ""));
  const [doc, setDoc] = useState(inicial?.documento ?? "");
  const rotas = rotasAtivas(estado);
  const [rotaId, setRotaId] = useState<string | undefined>(inicial?.rotaId);
  const [rotaEscolhida, setRotaEscolhida] = useState(Boolean(inicial?.rotaId));
  const [modo, setModo] = useState<Modo>("cep");
  const [cep, setCep] = useState(inicial?.endereco?.cep ?? "");
  const [rua, setRua] = useState(inicial?.endereco?.rua ?? "");
  const [numero, setNumero] = useState(inicial?.endereco?.numero ?? "");
  const [complemento, setComplemento] = useState(inicial?.endereco?.complemento ?? "");
  const [referencia, setReferencia] = useState(inicial?.endereco?.referencia ?? "");
  const [bairro, setBairro] = useState(inicial?.bairro ?? "");
  const [cidade, setCidade] = useState(inicial?.cidade ?? "");
  const [uf, setUf] = useState(inicial?.endereco?.uf ?? "SC");
  const [obs, setObs] = useState(inicial?.obs ?? "");
  const [pagamentoCom, setPagamentoCom] = useState(inicial?.pagamentoCom ?? "");
  const [posicao, setPosicao] = useState<Posicao | null>(null);
  const [mapaAberto, setMapaAberto] = useState(false);
  const [abrindoMapa, setAbrindoMapa] = useState(false);
  const [gps, setGps] = useState<"parado" | "buscando" | "achou" | "falhou">("parado");
  const [avisoCep, setAvisoCep] = useState<"buscando" | "inexistente" | "sem_internet" | null>(null);
  // Só a resposta do último CEP digitado vale
  const cepAtual = useRef(cep);
  const [tentou, setTentou] = useState(false);

  const cepCompleto = soDigitos(cep).length === 8;
  const rota = rotas.find((r) => r.id === rotaId);
  const temRota = rotas.some((r) => r.cidades.some((c) => simples(c) === simples(cidade)));

  /** Cidade nova sugere a região da rota, até o Renato escolher uma. */
  function mudarCidade(nova: string) {
    setCidade(nova);
    // O ponto calculado pelo endereço antigo não serve para outra cidade
    setPosicao((p) => (p?.origem === "endereco" ? null : p));
    if (rotaEscolhida) return;
    const rota = rotas.find((r) => r.cidades.some((c) => simples(c) === simples(nova)));
    setRotaId(rota?.id);
  }

  /** Preenche com o que a consulta achou; o que não veio fica como estava. */
  function preencher(e: EnderecoAchado) {
    if (e.cidade) mudarCidade(e.cidade);
    if (e.uf) setUf(e.uf);
    if (e.rua) setRua(e.rua);
    if (e.bairro) setBairro(e.bairro);
  }

  async function aoDigitarCep(texto: string) {
    const m = mascaraCep(texto);
    setCep(m);
    cepAtual.current = m;
    setAvisoCep(null);
    if (soDigitos(m).length !== 8) return;
    // A tabela das cidades da rota responde na hora; o ViaCEP completa
    const c = cidadePorCep(m);
    if (c) preencher({ cidade: c.nome, uf: c.uf });
    setAvisoCep("buscando");
    const achado = await enderecoPorCep(m);
    if (cepAtual.current !== m) return;
    if (!achado || achado === "inexistente") {
      setAvisoCep(achado ?? "sem_internet");
      return;
    }
    setAvisoCep(null);
    // CEP de outra cidade: a rua, o bairro e a posição do GPS de antes não valem
    const outraCidade = Boolean(cidade && achado.cidade && simples(achado.cidade) !== simples(cidade));
    preencher(achado);
    if (outraCidade) {
      if (!achado.rua) setRua("");
      if (!achado.bairro) setBairro("");
      setPosicao((p) => (p?.origem === "pin" ? p : null));
    }
    if (!achado.cidade || !achado.uf) return;
    const ponto = await pontoDoEndereco({ rua: achado.rua, cidade: achado.cidade, uf: achado.uf });
    if (ponto && cepAtual.current === m)
      setPosicao((p) => (p && p.origem !== "endereco" ? p : { ...ponto, origem: "endereco" }));
  }

  function ondeEstou() {
    if (!("geolocation" in navigator)) {
      setGps("falhou");
      return;
    }
    setGps("buscando");
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        const ponto = { lat: coords.latitude, lng: coords.longitude };
        cepAtual.current = ""; // consulta de CEP ainda no ar não passa por cima
        setAvisoCep(null);
        const e = await enderecoPorPonto(ponto);
        if (e) {
          preencher(e);
          if (e.cep) setCep(mascaraCep(e.cep));
        } else {
          // Sem internet: pelo menos a cidade, se for uma das conhecidas
          const c = cidadeMaisPerto(ponto.lat, ponto.lng);
          if (Math.hypot(c.lat - ponto.lat, c.lng - ponto.lng) < 0.15) preencher({ cidade: c.nome, uf: c.uf });
        }
        setPosicao({ ...ponto, origem: "gps" });
        setGps("achou");
      },
      () => setGps("falhou"),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
    );
  }

  /** O ponto salvo do cliente, se a cidade não mudou; senão, o centro da cidade. */
  function pontoConhecido(): Ponto | undefined {
    if (posicao) return posicao;
    if (inicial && inicial.cidade === cidade) return inicial;
    return cidadePorNome(cidade) ?? cidadePorNome(rotas.find((r) => r.id === rotaId)?.cidades[0] ?? "");
  }

  async function abrirMapa() {
    // Começa o mais perto possível: procura o endereço digitado
    if (!posicao && !(inicial && inicial.cidade === cidade) && cidade.trim()) {
      setAbrindoMapa(true);
      const ponto = await pontoDoEndereco({ rua: rua.trim() || undefined, cidade: cidade.trim(), uf });
      setAbrindoMapa(false);
      if (ponto) setPosicao({ ...ponto, origem: "endereco" });
    }
    setMapaAberto(true);
  }

  const whatsDigitos = soDigitos(whats);
  const erros = {
    nome: nome.trim().length < 2 ? "Falta o nome" : null,
    whats: whatsDigitos.length > 0 && whatsDigitos.length < 10 ? "Falta o DDD ou o número" : null,
  };
  const ok = !erros.nome && !erros.whats;

  function salvar(vender: boolean) {
    setTentou(true);
    if (!ok) return;
    const { lat, lng } = pontoConhecido() ?? CIDADES[0];
    const limpo = (t: string) => t.trim() || undefined;
    const c: Cliente = {
      ...(inicial ?? { id, ativo: true, desde: hoje }),
      foto,
      nome: nome.trim(),
      contato: contato.trim(),
      whatsapp: whatsDigitos,
      documento: limpo(doc),
      rotaId,
      bairro: bairro.trim(),
      cidade: cidade.trim(),
      lat,
      lng,
      obs: limpo(obs),
      pagamentoCom: limpo(pagamentoCom),
      endereco: {
        cep: limpo(cep),
        rua: limpo(rua),
        numero: limpo(numero),
        complemento: limpo(complemento),
        referencia: limpo(referencia),
        uf: limpo(uf),
      },
    };
    agir(inicial ? { tipo: "editar_cliente", cliente: c } : { tipo: "novo_cliente", cliente: c });
    aoSalvar(c.id, vender);
  }

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        salvar(false);
      }}
    >
      <div className="flex flex-col gap-4">
        <Campo
          rotulo="Nome ou razão social"
          obrigatorio
          valor={nome}
          aoMudar={setNome}
          dica="Marcenaria do Zé"
          erro={tentou ? erros.nome : null}
          autoFocus={!inicial}
        />
        <CampoFoto
          rotulo="Foto"
          valor={foto}
          aoMudar={setFoto}
          previa={<AvatarCliente cliente={{ id, nome, foto }} tamanho={64} />}
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Campo rotulo="Quem atende" valor={contato} aoMudar={setContato} dica="Nome do contato" />
          <Campo
            rotulo="WhatsApp"
            valor={whats}
            aoMudar={(t) => setWhats(mascaraWhatsApp(t))}
            dica="(47) 99999-0000"
            modo="tel"
            erro={erros.whats}
          />
        </div>
        <Campo
          rotulo={<b className="font-semibold text-tinta">CNPJ</b>}
          valor={doc}
          aoMudar={setDoc}
        />
      </div>

      <div className="flex flex-col gap-2">
        <Rotulo>Região da rota</Rotulo>
        <FaixaRolavel className="md:flex-wrap xl:flex-wrap">
          <Chip
            ativo={!rotaId}
            onClick={() => {
              setRotaId(undefined);
              setRotaEscolhida(true);
            }}
          >
            Sem rota
          </Chip>
          {rotas.map((r) => (
            <Chip
              key={r.id}
              ativo={rotaId === r.id}
              onClick={() => {
                setRotaId(r.id);
                setRotaEscolhida(true);
              }}
            >
              <span aria-hidden className="size-2 rounded-full" style={{ background: r.cor }} />
              {r.nome}
            </Chip>
          ))}
        </FaixaRolavel>
        {rota && (
          <p className="text-sm text-suave first-letter:uppercase">
            {textoRepeticao(rota.repeticao)} · {rota.cidades.join(", ")}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Rotulo>Endereço</Rotulo>
          <div className="grid grid-cols-3 gap-1 rounded-full bg-fundo p-1" role="tablist" aria-label="Como preencher o endereço">
            {(
              [
                ["cep", "Por CEP"],
                ["aqui", "Onde estou"],
                ["digitar", "Digitar"],
              ] as const
            ).map(([v, t]) => (
              <button
                key={v}
                type="button"
                role="tab"
                aria-selected={modo === v}
                onClick={() => setModo(v)}
                className={cx(
                  "pressiona h-10 rounded-full text-sm font-semibold transition-colors",
                  modo === v ? "bg-white text-naval shadow-cartao" : "text-suave hover:text-naval",
                )}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {modo === "cep" && (
          <div className="flex flex-col gap-2">
            <Campo rotulo="CEP" valor={cep} aoMudar={aoDigitarCep} dica="88220-000" modo="numeric" />
            {cepCompleto && (
              <p
                aria-live="polite"
                className={cx(
                  "flex items-center gap-2 text-sm",
                  avisoCep === "inexistente" ? "text-atrasado" : avisoCep ? "text-suave" : "text-turquesa-700",
                )}
              >
                <MapPin size={16} className="shrink-0" />
                {avisoCep === "buscando"
                  ? "Procurando o endereço…"
                  : avisoCep === "inexistente"
                    ? "Esse CEP não existe"
                    : avisoCep === "sem_internet"
                      ? "Sem resposta agora. Preencha à mão."
                      : `${cidade} · ${uf}${temRota ? "" : " · fora das rotas"}`}
              </p>
            )}
          </div>
        )}

        {modo === "aqui" && (
          <div className="flex flex-col gap-2">
            <Botao variante="contorno" onClick={ondeEstou} disabled={gps === "buscando"}>
              <LocateFixed size={16} className={gps === "buscando" ? "animate-spin" : undefined} />
              {gps === "buscando" ? "Procurando…" : gps === "achou" ? "Buscar de novo" : "Usar minha posição"}
            </Botao>
            {gps === "achou" && (
              <p className="flex items-center gap-2 text-sm text-turquesa-700">
                <MapPin size={16} className="shrink-0" />
                {cidade ? `${[rua, cidade].filter(Boolean).join(", ")} · ${uf}. Falta o número.` : "Ponto marcado. Complete o endereço."}
              </p>
            )}
            {gps === "falhou" && (
              <p className="text-sm text-atrasado">
                Não consegui sua posição. Libere a localização no navegador ou marque no mapa aqui embaixo.
              </p>
            )}
          </div>
        )}

        <div className="grid grid-cols-3 gap-4">
          <Campo className="col-span-2" rotulo="Rua" valor={rua} aoMudar={setRua} dica="Rua, avenida" />
          <Campo rotulo="Número" valor={numero} aoMudar={setNumero} dica="123" />
          <Campo className="col-span-3 sm:col-span-2" rotulo="Bairro" valor={bairro} aoMudar={setBairro} dica="Centro" />
          <Campo className="col-span-3 sm:col-span-1" rotulo="Complemento" valor={complemento} aoMudar={setComplemento} dica="Sala, galpão" />
          <Campo
            className="col-span-2"
            rotulo="Cidade"
            valor={cidade}
            aoMudar={mudarCidade}
            dica="Itapema"
            lista={CIDADES.map((c) => c.nome)}
          />
          <Campo rotulo="UF" valor={uf} aoMudar={(t) => setUf(t.toUpperCase().slice(0, 2))} dica="SC" />
          <Campo className="col-span-3" rotulo="Ponto de referência" valor={referencia} aoMudar={setReferencia} dica="Galpão azul ao lado do posto" />
        </div>

        {mapaAberto ? (
          <MapaPin
            ponto={pontoConhecido() ?? CIDADES[0]}
            aoMudar={(p) => setPosicao({ ...p, origem: "pin" })}
          />
        ) : (
          <Botao variante="contorno" onClick={abrirMapa} disabled={abrindoMapa}>
            <MapPinned size={16} /> {abrindoMapa ? "Abrindo…" : "Marcar no mapa"}
          </Botao>
        )}
      </div>

      <div className="flex flex-col gap-4">
        <Campo rotulo="Quem paga" valor={pagamentoCom} aoMudar={setPagamentoCom} dica="Se não for quem atende" />
        <Campo rotulo="Observação" valor={obs} aoMudar={setObs} dica="Só recebe à tarde" multilinha />
      </div>

      <div className="sticky -bottom-6 -mx-6 -mb-6 flex flex-col gap-2 bg-white px-6 pt-4 pb-[max(16px,env(safe-area-inset-bottom))] shadow-[inset_0_1px_0_#E5E8EC]">
        {tentou && !ok && <p className="text-center text-sm text-atrasado">Confira os campos em vermelho</p>}
        <div className="flex gap-2">
          {inicial ? (
            <Botao type="submit" tamanho="g" className="flex-1">
              Salvar
            </Botao>
          ) : (
            <>
              <Botao type="submit" variante="contorno" tamanho="g" className="shrink-0">
                Salvar
              </Botao>
              <Botao tamanho="g" className="min-w-0 flex-1 whitespace-nowrap" onClick={() => salvar(true)}>
                Salvar e vender
              </Botao>
            </>
          )}
        </div>
        <Botao variante="fantasma" onClick={aoCancelar}>
          Cancelar
        </Botao>
      </div>
    </form>
  );
}

function Campo({
  rotulo,
  valor,
  aoMudar,
  dica,
  erro,
  obrigatorio,
  modo,
  multilinha,
  lista,
  autoFocus,
  className,
}: {
  rotulo: ReactNode;
  valor: string;
  aoMudar: (v: string) => void;
  dica?: string;
  erro?: string | null;
  obrigatorio?: boolean;
  modo?: "tel" | "numeric" | "text";
  multilinha?: boolean;
  /** Sugestões do navegador (datalist). */
  lista?: string[];
  autoFocus?: boolean;
  className?: string;
}) {
  const id = useId();
  const classes = cx(
    "w-full min-w-0 rounded-2xl bg-white px-4 text-base text-tinta outline-none ring-1 ring-inset placeholder:text-suave/70 focus:ring-2",
    erro ? "ring-atrasado focus:ring-atrasado" : "ring-linha focus:ring-turquesa",
    multilinha ? "min-h-24 py-3" : "h-12",
  );
  return (
    <div className={cx("flex min-w-0 flex-col gap-2", className)}>
      <label htmlFor={id} className="truncate text-sm text-suave">
        {rotulo}
        {obrigatorio && <span className="text-atrasado"> *</span>}
      </label>
      {multilinha ? (
        <textarea id={id} value={valor} onChange={(e) => aoMudar(e.target.value)} placeholder={dica} className={classes} />
      ) : (
        <input
          id={id}
          value={valor}
          onChange={(e) => aoMudar(e.target.value)}
          placeholder={dica}
          inputMode={modo}
          type={modo === "tel" ? "tel" : "text"}
          list={lista ? `${id}-lista` : undefined}
          autoFocus={autoFocus}
          aria-invalid={Boolean(erro)}
          className={classes}
        />
      )}
      {lista && (
        <datalist id={`${id}-lista`}>
          {lista.map((o) => (
            <option key={o} value={o} />
          ))}
        </datalist>
      )}
      {erro && <p className="text-sm text-atrasado">{erro}</p>}
    </div>
  );
}
