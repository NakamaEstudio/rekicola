"use client";
// Mapa em tela cheia para marcar o cliente: o pin fica no meio e o mapa anda
// embaixo dele (arrastar o próprio pin também vale). Nada muda no cadastro
// até "Usar este local", que busca o endereço do ponto. "Cancelar" só fecha.
import { MapPin } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { enderecoPorPonto, type EnderecoAchado, type Ponto } from "@/lib/endereco-online";
import { mover, type Vista } from "@/lib/domain/mapa";
import { Mapa } from "../mapa";
import { Botao } from "../ui";

/** endereco null = não deu para buscar (sem sinal): valem só as coordenadas. */
export type LocalEscolhido = { ponto: Ponto; endereco: EnderecoAchado | null };

export function MapaPin({
  inicio,
  zoom = 17,
  aviso,
  aoCancelar,
  aoUsar,
}: {
  inicio: Ponto;
  zoom?: number;
  /** Uma linha acima dos botões (ex.: abriu sem a localização do aparelho). */
  aviso?: string;
  aoCancelar: () => void;
  aoUsar: (local: LocalEscolhido) => void;
}) {
  const [vista, setVista] = useState<Vista>({ lat: inicio.lat, lng: inicio.lng, zoom });
  const [buscando, setBuscando] = useState(false);
  // Pin sendo arrastado: quantos pixels saiu do meio
  const [puxado, setPuxado] = useState<{ x: number; y: number } | null>(null);
  const pega = useRef<{ x: number; y: number } | null>(null);
  // A faixa de sinal continua à vista: a altura dela vem da moldura
  const [ancora, setAncora] = useState<HTMLElement | null>(null);
  // Cancelou ou fechou no meio da busca: a resposta atrasada não vale
  const aberto = useRef(true);
  useEffect(() => {
    aberto.current = true;
    return () => {
      aberto.current = false;
    };
  }, []);

  // O Esc fecha só o mapa, não a folha de baixo
  const cancelar = useEffectEvent(aoCancelar);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      cancelar();
    };
    window.addEventListener("keydown", tecla, true);
    return () => window.removeEventListener("keydown", tecla, true);
  }, []);

  async function usar() {
    const ponto = { lat: vista.lat, lng: vista.lng };
    setBuscando(true);
    const endereco = await enderecoPorPonto(ponto);
    if (aberto.current) aoUsar({ ponto, endereco });
  }

  const soltar = () => {
    pega.current = null;
    // O mapa vem para baixo do pin, que volta ao meio
    if (puxado) setVista((v) => mover(v, -puxado.x, -puxado.y));
    setPuxado(null);
  };

  return (
    <>
      <span ref={setAncora} hidden />
      {ancora &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Marcar o local do cliente no mapa"
            className="fixed inset-x-0 bottom-0 z-[55] flex flex-col bg-white"
            style={{ top: getComputedStyle(ancora).getPropertyValue("--faixa") || 0 }}
          >
            <div className="flex flex-col gap-1 px-6 py-4">
              <h2 className="font-titulo text-xl font-bold text-naval">Onde fica o cliente?</h2>
              <p className="text-sm text-suave">Arraste o mapa ou o pin até a porta do cliente.</p>
            </div>
            <div className="relative flex min-h-0 flex-1 flex-col">
              <Mapa vista={vista} aoMudar={setVista} rotulo="Mapa para marcar o local do cliente" className="flex-1" />
              <div
                aria-hidden
                className="absolute top-1/2 left-1/2 cursor-grab touch-none active:cursor-grabbing"
                style={{
                  transform: `translate(calc(-50% + ${puxado?.x ?? 0}px), calc(-100% + ${puxado?.y ?? 0}px))`,
                }}
                onPointerDown={(e) => {
                  if (buscando) return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  pega.current = { x: e.clientX, y: e.clientY };
                }}
                onPointerMove={(e) => {
                  if (pega.current) setPuxado({ x: e.clientX - pega.current.x, y: e.clientY - pega.current.y });
                }}
                onPointerUp={soltar}
                onPointerCancel={soltar}
              >
                <MapPin size={48} className="fill-naval text-white drop-shadow-md" />
              </div>
            </div>
            <div className="flex flex-col gap-2 px-6 pt-4 pb-[max(16px,env(safe-area-inset-bottom))] shadow-[inset_0_1px_0_#E5E8EC]">
              {aviso && <p className="text-center text-sm text-suave">{aviso}</p>}
              <Botao tamanho="g" onClick={usar} disabled={buscando} aria-busy={buscando} data-mexe>
                {buscando ? "Buscando o endereço…" : "Usar este local"}
              </Botao>
              <Botao variante="fantasma" onClick={aoCancelar}>
                Cancelar
              </Botao>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
