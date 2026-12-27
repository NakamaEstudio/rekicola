// Consultas de endereço pela internet, direto do navegador e sem chave:
// - ViaCEP: CEP → rua, bairro, cidade e UF (não dá coordenada);
// - Photon (dados do OpenStreetMap): posição → endereço, e endereço → posição.
// Sem sinal, ou se o serviço falhar, devolvem null e a tela segue com o que
// foi digitado. Só o endereço ou a posição sai do aparelho, nunca o cliente.
import { cidadePerto, cidadePorCep, soDigitos } from "./domain/enderecos";

export type EnderecoAchado = {
  cep?: string;
  rua?: string;
  numero?: string;
  bairro?: string;
  cidade?: string;
  uf?: string;
};
export type Ponto = { lat: number; lng: number };

async function buscar<T>(url: string): Promise<T | null> {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  }
}

/**
 * null = não deu para consultar; "inexistente" = o CEP não existe.
 * CEP geral da cidade (88160-000) não tem rua no ViaCEP: a tabela das
 * cidades da rota responde com cidade e UF.
 */
export async function enderecoPorCep(cep: string): Promise<EnderecoAchado | "inexistente" | null> {
  type Resposta = { erro?: unknown; logradouro?: string; bairro?: string; localidade?: string; uf?: string };
  const r = await buscar<Resposta>(`https://viacep.com.br/ws/${soDigitos(cep)}/json/`);
  if (!r) return null;
  if (r.erro) {
    const c = cidadePorCep(cep);
    return c ? { cidade: c.nome, uf: c.uf } : "inexistente";
  }
  return {
    rua: r.logradouro || undefined,
    bairro: r.bairro || undefined,
    cidade: r.localidade || undefined,
    uf: r.uf || undefined,
  };
}

type Photon = {
  features: {
    properties: {
      osm_key?: string;
      name?: string;
      street?: string;
      housenumber?: string;
      locality?: string;
      district?: string;
      city?: string;
      state?: string;
      postcode?: string;
      countrycode?: string;
    };
    geometry: { coordinates: [number, number] };
  }[];
};

export async function enderecoPorPonto({ lat, lng }: Ponto): Promise<EnderecoAchado | null> {
  const r = await buscar<Photon>(`https://photon.komoot.io/reverse?lat=${lat}&lon=${lng}&limit=1`);
  const p = r?.features[0]?.properties;
  if (!p) return null;
  // Ponto fora de área urbana vem sem cidade: vale a da rota que estiver perto
  const perto = p.city ? undefined : cidadePerto(lat, lng);
  return {
    cep: p.postcode,
    rua: p.street ?? (p.osm_key === "highway" ? p.name : undefined),
    numero: p.housenumber,
    bairro: p.district ?? p.locality,
    cidade: p.city ?? perto?.nome,
    uf: (p.state ? UF[p.state] : undefined) ?? perto?.uf,
  };
}

/** Tenta a rua; se não achar, o centro da cidade. */
export async function pontoDoEndereco(e: { rua?: string; cidade: string; uf: string }): Promise<Ponto | null> {
  for (const partes of e.rua ? [[e.rua, e.cidade, e.uf], [e.cidade, e.uf]] : [[e.cidade, e.uf]]) {
    const q = encodeURIComponent([...partes, "Brasil"].join(", "));
    const f = (await buscar<Photon>(`https://photon.komoot.io/api/?q=${q}&limit=1`))?.features[0];
    if (f?.properties.countrycode === "BR") {
      const [lng, lat] = f.geometry.coordinates;
      return { lat, lng };
    }
  }
  return null;
}

const UF: Record<string, string> = {
  Acre: "AC", Alagoas: "AL", Amapá: "AP", Amazonas: "AM", Bahia: "BA", Ceará: "CE", "Distrito Federal": "DF",
  "Espírito Santo": "ES", Goiás: "GO", Maranhão: "MA", "Mato Grosso": "MT", "Mato Grosso do Sul": "MS",
  "Minas Gerais": "MG", Pará: "PA", Paraíba: "PB", Paraná: "PR", Pernambuco: "PE", Piauí: "PI",
  "Rio de Janeiro": "RJ", "Rio Grande do Norte": "RN", "Rio Grande do Sul": "RS", Rondônia: "RO", Roraima: "RR",
  "Santa Catarina": "SC", "São Paulo": "SP", Sergipe: "SE", Tocantins: "TO",
};
