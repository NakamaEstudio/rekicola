import { describe, expect, it } from "vitest";
import { aproximar, doMundo, enquadrar, mover, paraMundo } from "./mapa";

const v = { lat: -27.1, lng: -48.6, zoom: 13 };

describe("mapa", () => {
  it("ida e volta entre coordenada e pixel", () => {
    const p = paraMundo(v.lat, v.lng, v.zoom);
    const c = doMundo(p.x, p.y, v.zoom);
    expect(c.lat).toBeCloseTo(v.lat, 9);
    expect(c.lng).toBeCloseTo(v.lng, 9);
  });

  it("arrastar para a direita mostra o que está a oeste", () => {
    expect(mover(v, 100, 0).lng).toBeLessThan(v.lng);
    expect(mover(v, 0, 100).lat).toBeGreaterThan(v.lat);
  });

  it("zoom no centro não anda, e fora do centro mantém o ponto sob o dedo", () => {
    expect(aproximar(v, 1).lat).toBeCloseTo(v.lat, 9);
    const tela = (vista: typeof v, lat: number, lng: number) => {
      const [a, b] = [paraMundo(lat, lng, vista.zoom), paraMundo(vista.lat, vista.lng, vista.zoom)];
      return { x: a.x - b.x, y: a.y - b.y };
    };
    const c = paraMundo(v.lat, v.lng, v.zoom);
    const alvo = doMundo(c.x + 80, c.y - 50, v.zoom);
    const depois = tela(aproximar(v, 1.5, 80, -50), alvo.lat, alvo.lng);
    expect(depois.x).toBeCloseTo(80, 5);
    expect(depois.y).toBeCloseTo(-50, 5);
  });

  it("enquadrar deixa todos os pontos dentro da caixa", () => {
    const pontos = [{ lat: -27.07, lng: -48.65 }, { lat: -27.19, lng: -48.5 }, { lat: -27.1, lng: -48.6 }];
    const q = enquadrar(pontos, 340, 280);
    const c = paraMundo(q.lat, q.lng, q.zoom);
    for (const p of pontos) {
      const m = paraMundo(p.lat, p.lng, q.zoom);
      expect(Math.abs(m.x - c.x)).toBeLessThanOrEqual(130.01);
      expect(Math.abs(m.y - c.y)).toBeLessThanOrEqual(100.01);
    }
  });
});
