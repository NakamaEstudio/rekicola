"use client";
// Mapa que arrasta e dá zoom (dedo, pinça, mouse, botões), com o fundo do
// OpenStreetMap. Serve ao mapa da rota e ao pin do cadastro de cliente. Sem
// sinal o fundo fica liso e os pinos continuam no lugar.
import { Minus, Plus } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { aproximar, mover, paraMundo, QUADRO, type Vista } from "@/lib/domain/mapa";
import { cx } from "./ui";

export type Tamanho = { w: number; h: number };
/** Latitude e longitude → pixel dentro da caixa do mapa. */
export type Projetar = (lat: number, lng: number) => { x: number; y: number };

export function Mapa({
  vista,
  aoMudar,
  aoMedir,
  rotulo,
  className,
  children,
  controles,
  foco,
}: {
  vista: Vista;
  aoMudar: Dispatch<SetStateAction<Vista>>;
  /** Avisa o tamanho em pixels (para enquadrar os pontos). */
  aoMedir?: (t: Tamanho) => void;
  rotulo: string;
  className?: string;
  children?: (projetar: Projetar, tamanho: Tamanho) => ReactNode;
  /** Onde o + centraliza; sem ele, aproxima o meio do mapa. */
  foco?: { lat: number; lng: number };
  /** Botões extras embaixo do + e do −. */
  controles?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const dedos = useRef(new Map<number, { x: number; y: number }>());
  const [t, setT] = useState<Tamanho>({ w: 0, h: 0 });

  const medir = useEffectEvent((novo: Tamanho) => {
    setT(novo);
    if (novo.w) aoMedir?.(novo);
  });
  const zoomEm = useEffectEvent((delta: number, dx: number, dy: number) => aoMudar((v) => aproximar(v, delta, dx, dy)));

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => medir({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    // Pinça do trackpad chega como roda com Ctrl. A roda sozinha rola a página.
    const roda = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomEm(-e.deltaY * 0.01, e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2);
    };
    el.addEventListener("wheel", roda, { passive: false });
    return () => {
      ro.disconnect();
      el.removeEventListener("wheel", roda);
    };
  }, []);

  const centro = paraMundo(vista.lat, vista.lng, vista.zoom);
  const projetar: Projetar = (lat, lng) => {
    const p = paraMundo(lat, lng, vista.zoom);
    return { x: p.x - centro.x + t.w / 2, y: p.y - centro.y + t.h / 2 };
  };

  const soltar = (e: React.PointerEvent) => dedos.current.delete(e.pointerId);

  return (
    <div className={cx("relative overflow-hidden bg-[#ECEEF1]", className)}>
      <div
        ref={ref}
        role="application"
        aria-label={rotulo}
        tabIndex={0}
        className="absolute inset-0 cursor-grab touch-none select-none active:cursor-grabbing"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          dedos.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }}
        onPointerMove={(e) => {
          const ds = dedos.current;
          const antes = ds.get(e.pointerId);
          if (!antes) return;
          const agora = { x: e.clientX, y: e.clientY };
          const outro = [...ds].find(([id]) => id !== e.pointerId)?.[1];
          ds.set(e.pointerId, agora);
          if (!outro) {
            aoMudar((v) => mover(v, agora.x - antes.x, agora.y - antes.y));
            return;
          }
          const dist = (p: { x: number; y: number }) => Math.max(1, Math.hypot(p.x - outro.x, p.y - outro.y));
          const r = e.currentTarget.getBoundingClientRect();
          const meio = { x: (agora.x + outro.x) / 2 - r.left - r.width / 2, y: (agora.y + outro.y) / 2 - r.top - r.height / 2 };
          const delta = Math.log2(dist(agora) / dist(antes));
          aoMudar((v) => aproximar(mover(v, (agora.x - antes.x) / 2, (agora.y - antes.y) / 2), delta, meio.x, meio.y));
        }}
        onPointerUp={soltar}
        onPointerCancel={soltar}
        onDoubleClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const [dx, dy] = [e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2];
          aoMudar((v) => aproximar(v, 1, dx, dy));
        }}
        onKeyDown={(e) => {
          const passo: Record<string, (v: Vista) => Vista> = {
            ArrowLeft: (v) => mover(v, 40, 0),
            ArrowRight: (v) => mover(v, -40, 0),
            ArrowUp: (v) => mover(v, 0, 40),
            ArrowDown: (v) => mover(v, 0, -40),
            "+": (v) => aproximar(v, 1),
            "-": (v) => aproximar(v, -1),
          };
          if (!passo[e.key]) return;
          e.preventDefault();
          aoMudar(passo[e.key]);
        }}
      >
        {t.w > 0 && <Fundo vista={vista} t={t} />}
        {t.w > 0 && children?.(projetar, t)}
      </div>

      <div className="absolute top-2 right-2 flex flex-col gap-2">
        <BotaoMapa
          rotulo="Aproximar"
          onClick={() => aoMudar((v) => ({ ...aproximar(v, 1), ...(foco && { lat: foco.lat, lng: foco.lng }) }))}
        >
          <Plus size={16} />
        </BotaoMapa>
        <BotaoMapa rotulo="Afastar" onClick={() => aoMudar((v) => aproximar(v, -1))}>
          <Minus size={16} />
        </BotaoMapa>
        {controles}
      </div>
      <a
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noreferrer"
        className="absolute right-0 bottom-0 rounded-tl-lg bg-white/80 px-2 text-xs text-suave"
      >
        © OpenStreetMap
      </a>
    </div>
  );
}

export function BotaoMapa({ rotulo, onClick, children }: { rotulo: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={rotulo}
      title={rotulo}
      onClick={onClick}
      className="pressiona grid size-10 place-items-center rounded-full bg-white text-naval shadow-cartao"
    >
      {children}
    </button>
  );
}

function Fundo({ vista, t }: { vista: Vista; t: Tamanho }) {
  const z = Math.round(vista.zoom);
  const lado = QUADRO * 2 ** (vista.zoom - z);
  const c = paraMundo(vista.lat, vista.lng, vista.zoom);
  const [x0, y0] = [c.x - t.w / 2, c.y - t.h / 2];
  const quadros: { x: number; y: number }[] = [];
  for (let y = Math.max(0, Math.floor(y0 / lado)); y <= Math.min(2 ** z - 1, Math.floor((y0 + t.h) / lado)); y++)
    for (let x = Math.floor(x0 / lado); x <= Math.floor((x0 + t.w) / lado); x++) quadros.push({ x, y });
  return quadros.map((q) => (
    // eslint-disable-next-line @next/next/no-img-element -- quadrado do mapa, já no tamanho certo
    <img
      key={`${z}/${q.x}/${q.y}`}
      src={`https://tile.openstreetmap.org/${z}/${q.x}/${q.y}.png`}
      alt=""
      draggable={false}
      onError={(e) => (e.currentTarget.style.visibility = "hidden")}
      className="pointer-events-none absolute max-w-none saturate-50"
      style={{ left: q.x * lado - x0, top: q.y * lado - y0, width: lado + 0.5, height: lado + 0.5 }}
    />
  ));
}
