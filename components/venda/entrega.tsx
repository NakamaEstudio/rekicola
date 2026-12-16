"use client";
// A3 Comprovar entrega (R26): alguém recebeu (nome, documento, assinatura
// com o dedo) ou não tinha ninguém (fotos e onde deixou).
import { Camera, Check, DoorClosed, Eraser, UserCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Entrega } from "@/lib/dados/tipos";
import { Botao, cx } from "../ui";

function Campo({
  rotulo,
  valor,
  aoMudar,
  modo,
}: {
  rotulo: string;
  valor: string;
  aoMudar: (v: string) => void;
  modo?: "numeric" | "text";
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm text-suave">{rotulo}</span>
      <input
        value={valor}
        inputMode={modo}
        onChange={(e) => aoMudar(e.target.value)}
        className="h-12 w-full rounded-2xl bg-white px-4 text-base outline-none ring-1 ring-linha ring-inset focus:ring-2 focus:ring-turquesa"
      />
    </label>
  );
}

function Assinatura({ aoMudar }: { aoMudar: (dataUrl: string) => void }) {
  const tela = useRef<HTMLCanvasElement>(null);
  const desenhando = useRef(false);
  const [vazia, setVazia] = useState(true);

  useEffect(() => {
    const c = tela.current;
    if (!c) return;
    const escala = window.devicePixelRatio || 1;
    c.width = c.offsetWidth * escala;
    c.height = c.offsetHeight * escala;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.scale(escala, escala);
    ctx.lineWidth = 2.6;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#1B365D";
  }, []);

  function ponto(e: React.PointerEvent<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function limpar() {
    const c = tela.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    setVazia(true);
    aoMudar("");
  }

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm text-suave">Assinatura</span>
        {!vazia && (
          <button type="button" onClick={limpar} className="flex items-center gap-2 text-sm font-semibold text-naval">
            <Eraser size={16} /> Limpar
          </button>
        )}
      </div>
      <div className="relative">
        <canvas
          ref={tela}
          className="h-40 w-full touch-none rounded-2xl bg-white outline-2 -outline-offset-2 outline-linha outline-dashed"
          aria-label="Assine com o dedo"
          onPointerDown={(e) => {
            desenhando.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            const ctx = e.currentTarget.getContext("2d");
            const p = ponto(e);
            ctx?.beginPath();
            ctx?.moveTo(p.x, p.y);
          }}
          onPointerMove={(e) => {
            if (!desenhando.current) return;
            const ctx = e.currentTarget.getContext("2d");
            const p = ponto(e);
            ctx?.lineTo(p.x, p.y);
            ctx?.stroke();
            if (vazia) setVazia(false);
          }}
          onPointerUp={(e) => {
            desenhando.current = false;
            if (!vazia) aoMudar(e.currentTarget.toDataURL("image/png"));
          }}
        />
        {vazia && (
          <span className="pointer-events-none absolute inset-0 grid place-items-center text-sm text-suave">
            Assine aqui com o dedo
          </span>
        )}
      </div>
    </div>
  );
}

function Foto({ rotulo, tirada, aoTirar }: { rotulo: string; tirada: boolean; aoTirar: () => void }) {
  return (
    <label
      className={cx(
        "pressiona flex h-28 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl text-sm font-medium",
        tirada ? "bg-turquesa-50 text-turquesa-700" : "bg-white text-suave outline-2 -outline-offset-2 outline-linha outline-dashed",
      )}
    >
      {tirada ? <Check size={24} /> : <Camera size={24} />}
      {rotulo}
      <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={aoTirar} />
    </label>
  );
}

export function PassoEntrega({ aoFinalizar }: { aoFinalizar: (e: Entrega) => void }) {
  const [quem, setQuem] = useState<"recebeu" | "ninguem" | null>(null);
  const [nome, setNome] = useState("");
  const [documento, setDocumento] = useState("");
  const [assinatura, setAssinatura] = useState("");
  const [fotos, setFotos] = useState({ produto: false, fachada: false });
  const [onde, setOnde] = useState("");

  const pronto =
    quem === "recebeu"
      ? nome.trim().length > 1 && assinatura !== ""
      : quem === "ninguem" && (fotos.produto || fotos.fachada) && onde.trim().length > 1;

  function finalizar() {
    if (quem === "recebeu") aoFinalizar({ tipo: "recebeu", nome: nome.trim(), documento, assinatura });
    else aoFinalizar({ tipo: "ninguem", ondeDeixou: onde.trim() });
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-4">
        {(
          [
            { chave: "recebeu", rotulo: "Alguém recebeu", icone: UserCheck },
            { chave: "ninguem", rotulo: "Não tinha ninguém", icone: DoorClosed },
          ] as const
        ).map((o) => {
          const Icone = o.icone;
          return (
            <button
              key={o.chave}
              type="button"
              aria-pressed={quem === o.chave}
              onClick={() => setQuem(o.chave)}
              className={cx(
                "pressiona flex h-28 flex-col items-center justify-center gap-2 rounded-3xl text-base font-semibold",
                quem === o.chave ? "bg-naval-100 text-naval ring-2 ring-naval/24 ring-inset" : "cartao text-naval",
              )}
            >
              <Icone size={24} />
              {o.rotulo}
            </button>
          );
        })}
      </div>

      {quem === "recebeu" && (
        <div className="cartao flex flex-col gap-4 p-4 lg:p-6">
          <Campo rotulo="Nome de quem recebeu" valor={nome} aoMudar={setNome} />
          <Campo rotulo="CPF ou RG" valor={documento} aoMudar={setDocumento} modo="numeric" />
          <Assinatura aoMudar={setAssinatura} />
        </div>
      )}

      {quem === "ninguem" && (
        <div className="cartao flex flex-col gap-4 p-4 lg:p-6">
          <div className="grid grid-cols-2 gap-4">
            <Foto rotulo="Produto" tirada={fotos.produto} aoTirar={() => setFotos((f) => ({ ...f, produto: true }))} />
            <Foto rotulo="Fachada" tirada={fotos.fachada} aoTirar={() => setFotos((f) => ({ ...f, fachada: true }))} />
          </div>
          <Campo rotulo="Onde deixou" valor={onde} aoMudar={setOnde} />
        </div>
      )}

      <Botao tamanho="g" disabled={!pronto} onClick={finalizar} className="w-full">
        Finalizar venda
      </Botao>
    </div>
  );
}
