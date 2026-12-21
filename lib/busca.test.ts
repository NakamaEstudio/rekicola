import { describe, expect, it } from "vitest";
import { contem } from "./busca";

describe("busca", () => {
  it("ignora acento e maiúscula", () => {
    expect(contem("Marcenaria Kobus São José", "sao jose")).toBe(true);
    expect(contem("Sao Jose", "SÃO JOSÉ")).toBe(true);
  });
  it("aceita palavras fora de ordem e o espaço que não quebra", () => {
    expect(contem("Cola de contato 2,8\u00a0kg", "2,8 kg cola")).toBe(true);
    expect(contem("Cola PVA", "silicone")).toBe(false);
  });
  it("busca vazia mostra tudo", () => {
    expect(contem("qualquer", "  ")).toBe(true);
  });
});
