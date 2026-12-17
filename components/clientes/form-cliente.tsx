"use client";
// C3 Novo cliente (R37, R38): só o nome é obrigatório. Endereço por CEP,
// por "onde estou" ou digitado. Termina em "Salvar" ou "Salvar e vender".
// A mesma folha edita o cadastro a partir da ficha (C2).
import { LocateFixed, MapPin } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { novoId } from "@/lib/dados/estado";
import { useLoja } from "@/lib/dados/loja";
import type { Cliente } from "@/lib/dados/tipos";
import {
  cidadeMaisPerto,
  cidadePorCep,
  cidadePorNome,
  CIDADES,
  mascaraCep,
  mascaraDocumento,
  mascaraWhatsApp,
  soDigitos,
  tipoDocumento,
} from "@/lib/domain/enderecos";
import { FaixaRolavel } from "../ds";
import { AvatarCliente, CampoFoto } from "../imagens";
import { Botao, Chip, cx, Folha, Rotulo } from "../ui";

type Modo = "cep" | "aqui" | "digitar";

/** Posição simulada quando o aparelho não deixa usar o GPS (só no protótipo). */
const POSICAO_SIMULADA = { lat: -27.1075, lng: -48.6012, bairro: "Meia Praia" };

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
  aoSalvar,
}: {
  inicial?: Cliente;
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
  const [posicao, setPosicao] = useState<{ lat: number; lng: number; simulada: boolean } | null>(null);
  const [buscandoPosicao, setBuscandoPosicao] = useState(false);
  const [tentou, setTentou] = useState(false);

  const cepCidade = cidadePorCep(cep);
  const cepCompleto = soDigitos(cep).length === 8;

  /** Cidade nova sugere a região da rota, até o Renato escolher uma. */
  function mudarCidade(nova: string) {
    setCidade(nova);
    if (rotaEscolhida) return;
    const rota = estado.rotas.find((r) => r.cidades.some((c) => c.toLowerCase() === nova.trim().toLowerCase()));
    setRotaId(rota?.id);
  }

  function aoDigitarCep(texto: string) {
    const m = mascaraCep(texto);
    setCep(m);
    const c = cidadePorCep(m);
    if (c) {
      mudarCidade(c.nome);
      setUf(c.uf);
    }
  }

  function ondeEstou() {
    const aplicar = (lat: number, lng: number, simulada: boolean) => {
      const c = cidadeMaisPerto(lat, lng);
      setPosicao({ lat, lng, simulada });
      mudarCidade(c.nome);
      setUf(c.uf);
      if (simulada && !bairro) setBairro(POSICAO_SIMULADA.bairro);
      setBuscandoPosicao(false);
    };
    setBuscandoPosicao(true);
    if (!("geolocation" in navigator)) {
      aplicar(POSICAO_SIMULADA.lat, POSICAO_SIMULADA.lng, true);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => aplicar(p.coords.latitude, p.coords.longitude, false),
      () => aplicar(POSICAO_SIMULADA.lat, POSICAO_SIMULADA.lng, true),
      { timeout: 5000, maximumAge: 60_000 },
    );
  }

  const whatsDigitos = soDigitos(whats);
  const erros = {
    nome: nome.trim().length < 2 ? "Escreva o nome ou a razão social" : null,
    whats: whatsDigitos.length > 0 && whatsDigitos.length < 10 ? "Faltam números (DDD + número)" : null,
    doc: doc && !tipoDocumento(doc) ? "CPF tem 11 números; CNPJ, 14" : null,
  };
  const ok = !erros.nome && !erros.whats && !erros.doc;

  function salvar(vender: boolean) {
    setTentou(true);
    if (!ok) return;
    const centro = cidadePorNome(cidade) ?? cidadePorNome(estado.rotas.find((r) => r.id === rotaId)?.cidades[0] ?? "");
    const lat = posicao?.lat ?? (inicial && inicial.cidade === cidade ? inicial.lat : centro?.lat ?? CIDADES[0].lat);
    const lng = posicao?.lng ?? (inicial && inicial.cidade === cidade ? inicial.lng : centro?.lng ?? CIDADES[0].lng);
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
          rotulo="Foto (opcional)"
          valor={foto}
          aoMudar={setFoto}
          previa={<AvatarCliente cliente={{ id, nome, foto }} tamanho={64} />}
          dica="Fachada ou quem atende. Sem foto, fica o desenho."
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
          rotulo={tipoDocumento(doc) ?? "CPF ou CNPJ"}
          valor={doc}
          aoMudar={(t) => setDoc(mascaraDocumento(t))}
          dica="Só números"
          modo="numeric"
          erro={erros.doc}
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
          {estado.rotas.map((r) => (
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
        {rotaId && (
          <p className="text-sm text-suave">
            {estado.rotas.find((r) => r.id === rotaId)?.repeticao} · {estado.rotas.find((r) => r.id === rotaId)?.cidades.join(", ")}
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
              <p className={cx("flex items-center gap-2 text-sm", cepCidade ? "text-turquesa-700" : "text-suave")}>
                <MapPin size={16} className="shrink-0" />
                {cepCidade
                  ? `${cepCidade.nome} · ${cepCidade.uf}. Complete a rua e o número.`
                  : "CEP fora das cidades da rota. Digite a cidade abaixo."}
              </p>
            )}
          </div>
        )}

        {modo === "aqui" && (
          <div className="flex flex-col gap-2">
            <Botao variante="contorno" onClick={ondeEstou} disabled={buscandoPosicao}>
              <LocateFixed size={16} className={buscandoPosicao ? "animate-spin" : undefined} />
              {buscandoPosicao ? "Procurando…" : posicao ? "Usar a posição de novo" : "Usar minha posição"}
            </Botao>
            {posicao && (
              <p className="flex items-center gap-2 text-sm text-turquesa-700">
                <MapPin size={16} className="shrink-0" />
                Perto de {cidade} · {uf}
                {posicao.simulada && <span className="text-suave">(posição simulada)</span>}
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
      </div>

      <div className="flex flex-col gap-4">
        <Campo rotulo="Quem paga" valor={pagamentoCom} aoMudar={setPagamentoCom} dica="Se não for quem atende" />
        <Campo rotulo="Observação" valor={obs} aoMudar={setObs} dica="Ex.: só recebe à tarde" multilinha />
      </div>

      <div className="sticky -bottom-6 -mx-6 -mb-6 flex flex-col gap-2 bg-white px-6 pt-4 pb-[max(16px,env(safe-area-inset-bottom))] shadow-[inset_0_1px_0_#E5E8EC]">
        {tentou && !ok && <p className="text-center text-sm text-atrasado">Confira os campos em vermelho.</p>}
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
