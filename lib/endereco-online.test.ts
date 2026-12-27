import { afterEach, describe, expect, it, vi } from "vitest";
import { enderecoPorCep, enderecoPorPonto } from "./endereco-online";

function responder(corpo: unknown) {
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => corpo })));
}

afterEach(() => vi.unstubAllGlobals());

describe("endereço pela internet", () => {
  it("CEP geral da cidade: sem rua no ViaCEP, vem cidade e UF da tabela", async () => {
    responder({ erro: "true" });
    expect(await enderecoPorCep("88160-000")).toEqual({ cidade: "Biguaçu", uf: "SC" });
  });
  it("CEP que nem a tabela conhece não existe", async () => {
    responder({ erro: "true" });
    expect(await enderecoPorCep("01000-999")).toBe("inexistente");
  });
  it("CEP com rua vem do ViaCEP", async () => {
    responder({ logradouro: "Rua 262", bairro: "Centro", localidade: "Itapema", uf: "SC" });
    expect(await enderecoPorCep("88220-000")).toEqual({ rua: "Rua 262", bairro: "Centro", cidade: "Itapema", uf: "SC" });
  });
  it("sem sinal não inventa: null", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new Error("offline"))));
    expect(await enderecoPorCep("88160-000")).toBeNull();
    expect(await enderecoPorPonto({ lat: -27.09, lng: -48.61 })).toBeNull();
  });
  it("ponto do pin traz rua, número, bairro, cidade, UF e CEP", async () => {
    responder({
      features: [
        {
          properties: {
            osm_key: "shop", name: "Marcenaria", street: "Rua 262", housenumber: "88", district: "Centro",
            city: "Itapema", state: "Santa Catarina", postcode: "88220-000", countrycode: "BR",
          },
          geometry: { coordinates: [-48.61, -27.09] },
        },
      ],
    });
    expect(await enderecoPorPonto({ lat: -27.09, lng: -48.61 })).toEqual({
      cep: "88220-000", rua: "Rua 262", numero: "88", bairro: "Centro", cidade: "Itapema", uf: "SC",
    });
  });
  it("ponto sem cidade no mapa cai na cidade da rota que estiver perto", async () => {
    responder({ features: [{ properties: { osm_key: "highway", name: "Estrada Geral" }, geometry: { coordinates: [-48.61, -27.09] } }] });
    expect(await enderecoPorPonto({ lat: -27.09, lng: -48.61 })).toMatchObject({ rua: "Estrada Geral", cidade: "Itapema", uf: "SC" });
  });
});
