// Conta do mapa (Web Mercator, a mesma dos quadrados do OpenStreetMap).
// Posição "no mundo" em pixels para um zoom; o zoom pode ser quebrado.
export type Vista = { lat: number; lng: number; zoom: number };

export const QUADRO = 256;
export const ZOOM_MIN = 4;
export const ZOOM_MAX = 18;

export const limitarZoom = (z: number) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z));

export function paraMundo(lat: number, lng: number, zoom: number) {
  const lado = QUADRO * 2 ** zoom;
  const s = Math.sin((lat * Math.PI) / 180);
  return {
    x: ((lng + 180) / 360) * lado,
    y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * lado,
  };
}

export function doMundo(x: number, y: number, zoom: number) {
  const lado = QUADRO * 2 ** zoom;
  return {
    lat: (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / lado))) * 180) / Math.PI,
    lng: (x / lado) * 360 - 180,
  };
}

/** Arrasta a vista: dx e dy são quantos pixels o dedo andou. */
export function mover(v: Vista, dx: number, dy: number): Vista {
  const c = paraMundo(v.lat, v.lng, v.zoom);
  return { ...v, ...doMundo(c.x - dx, c.y - dy, v.zoom) };
}

/** Muda o zoom sem tirar do lugar o ponto a (dx, dy) pixels do centro. */
export function aproximar(v: Vista, delta: number, dx = 0, dy = 0): Vista {
  const zoom = limitarZoom(v.zoom + delta);
  const k = 2 ** (zoom - v.zoom);
  return { ...mover({ ...v, zoom }, dx * (1 - k), dy * (1 - k)) };
}

/** A vista que mostra todos os pontos, com folga nas bordas. */
export function enquadrar(pontos: { lat: number; lng: number }[], largura: number, altura: number, folga = 40): Vista {
  const m = pontos.map((p) => paraMundo(p.lat, p.lng, 0));
  const xs = m.map((p) => p.x);
  const ys = m.map((p) => p.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const util = (total: number) => Math.max(40, total - folga * 2);
  const escala = Math.min(util(largura) / Math.max(x1 - x0, 1e-9), util(altura) / Math.max(y1 - y0, 1e-9));
  return { ...doMundo((x0 + x1) / 2, (y0 + y1) / 2, 0), zoom: Math.min(15, limitarZoom(Math.log2(escala))) };
}
