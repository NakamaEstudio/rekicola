"use client";
// Pin do cliente: fica parado no meio e é o mapa que anda embaixo dele. No
// celular é mais fácil do que acertar o pin com o dedo em cima.
import { MapPin } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Ponto } from "@/lib/endereco-online";
import type { Vista } from "@/lib/domain/mapa";
import { Mapa } from "../mapa";

export function MapaPin({ ponto, aoMudar }: { ponto: Ponto; aoMudar: (p: Ponto) => void }) {
  const [zoom, setZoom] = useState(16);
  const vista: Vista = { lat: ponto.lat, lng: ponto.lng, zoom };
  // Vários movimentos podem chegar antes de a tela redesenhar: parte sempre do último
  const ultima = useRef(vista);
  useEffect(() => {
    ultima.current = vista;
  });
  return (
    <div className="flex flex-col gap-2">
      <div className="relative">
        <Mapa
          vista={vista}
          aoMudar={(m) => {
            const antes = ultima.current;
            const nova = typeof m === "function" ? m(antes) : m;
            ultima.current = nova;
            setZoom(nova.zoom);
            // Zoom nos botões não tira o pin do lugar: só conta quando o mapa anda
            if (Math.abs(nova.lat - antes.lat) > 1e-9 || Math.abs(nova.lng - antes.lng) > 1e-9)
              aoMudar({ lat: nova.lat, lng: nova.lng });
          }}
          rotulo="Mapa para marcar o local do cliente"
          className="h-72 rounded-2xl ring-1 ring-linha"
        />
        <MapPin
          size={40}
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-full fill-naval text-white drop-shadow-md"
        />
      </div>
      <p className="text-sm text-suave">Arraste o mapa até o pin ficar em cima do cliente.</p>
    </div>
  );
}
