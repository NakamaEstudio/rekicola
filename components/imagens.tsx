"use client";
// Imagens de cliente e produto. Cliente sem foto ganha um avatar
// ilustrado do tipo de negócio (marcenaria, móveis, estofados…), tirado do
// nome, com uma cor fixa por cliente. Produto sem foto mostra o código,
// como no caderno. Foto tirada no app é reduzida para caber no aparelho;
// no Supabase vai para o Storage.
import {
  Armchair,
  Bolt,
  Camera,
  CircleDot,
  Droplet,
  Layers,
  Package,
  Pipette,
  Ribbon,
  SprayCan,
  CookingPot,
  Hammer,
  ImagePlus,
  Paintbrush,
  Ruler,
  Sofa,
  Store,
  Trash2,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { createElement, useRef, useState, type ReactNode } from "react";
import type { Cliente, Produto } from "@/lib/dados/tipos";
import { cx } from "./ui";

/** Tipo de negócio pelo nome; a ordem importa ("Arte em Madeira Móveis" é ateliê). */
const TIPOS: [RegExp, LucideIcon][] = [
  [/estofad/i, Armchair],
  [/cozinha/i, CookingPot],
  [/planejad|sob medida/i, Ruler],
  [/ateli|arte/i, Paintbrush],
  [/oficina/i, Wrench],
  [/marcenar|carpintar/i, Hammer],
  [/m[óo]ve(l|is)/i, Sofa],
];

/** Fundos claros com o traço na mesma cor, perto da marca. */
const CORES = [
  { fundo: "#dde5f0", traco: "#1d3557" },
  { fundo: "#d3f0ea", traco: "#0f6e64" },
  { fundo: "#fbe9d4", traco: "#a3500f" },
  { fundo: "#e9e3f5", traco: "#56408f" },
  { fundo: "#e3eedc", traco: "#3d6a29" },
  { fundo: "#f6e0e3", traco: "#9b2f45" },
];

function corDe(id: string) {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return CORES[h % CORES.length];
}

export function iconeDoNegocio(nome: string): LucideIcon {
  return TIPOS.find(([re]) => re.test(nome))?.[1] ?? Store;
}

export function AvatarCliente({
  cliente,
  tamanho = 48,
  className,
}: {
  cliente: Pick<Cliente, "id" | "nome" | "foto">;
  tamanho?: number;
  className?: string;
}) {
  const estilo = { width: tamanho, height: tamanho };
  if (cliente.foto) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- foto do aparelho
      <img
        src={cliente.foto}
        alt=""
        style={estilo}
        className={cx("block shrink-0 rounded-2xl object-cover ring-1 ring-linha ring-inset", className)}
      />
    );
  }
  const cor = corDe(cliente.id);
  return (
    <span
      aria-hidden
      style={{ ...estilo, background: cor.fundo, color: cor.traco }}
      className={cx("grid shrink-0 place-items-center rounded-2xl", className)}
    >
      {createElement(iconeDoNegocio(cliente.nome), { size: Math.round(tamanho * 0.46), strokeWidth: 1.75 })}
    </span>
  );
}

/** Ícone por categoria do estoque (R44). Categoria nova cai na caixa. */
const ICONE_CATEGORIA: Record<string, LucideIcon> = {
  Colas: Droplet,
  "Fitas de borda": Ribbon,
  Silicones: Pipette,
  Fitas: CircleDot,
  Ferragens: Bolt,
  Abrasivos: Layers,
  Ferramentas: Wrench,
  Limpeza: SprayCan,
};

export function FotoProduto({
  produto,
  tamanho = 48,
  className,
}: {
  produto: Pick<Produto, "sku" | "foto" | "nome"> & { categoria?: string };
  tamanho?: number;
  className?: string;
}) {
  const [falhou, setFalhou] = useState<string | null>(null);
  const estilo = { width: tamanho, height: tamanho };
  const comFoto = produto.foto && falhou !== produto.foto;
  return (
    <span className={cx("relative block shrink-0", className)} style={estilo}>
      {comFoto ? (
        // eslint-disable-next-line @next/next/no-img-element -- foto do aparelho ou do banco de imagens
        <img
          src={produto.foto}
          alt=""
          loading="lazy"
          onError={() => setFalhou(produto.foto ?? null)}
          className="size-full rounded-2xl bg-white object-cover ring-1 ring-linha ring-inset"
        />
      ) : (
        <span className="grid size-full place-items-center rounded-2xl bg-naval-50 text-naval ring-1 ring-linha ring-inset">
          {createElement(ICONE_CATEGORIA[produto.categoria ?? ""] ?? Package, {
            size: Math.round(tamanho * 0.44),
            strokeWidth: 1.75,
          })}
        </span>
      )}
      <span className="num absolute -right-1 -bottom-1 grid h-5 min-w-5 place-items-center rounded-full bg-naval px-1 text-[10px] leading-none text-white ring-2 ring-white">
        {produto.sku}
      </span>
    </span>
  );
}

/** Reduz a foto para no máximo `lado` px e devolve um JPEG em data URL. */
async function reduzir(arquivo: File, lado = 480): Promise<string> {
  const bitmap = await createImageBitmap(arquivo);
  const escala = Math.min(1, lado / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * escala);
  const h = Math.round(bitmap.height * escala);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.75);
}

/** Campo de foto: tirar com a câmera, escolher da galeria ou tirar a foto. */
export function CampoFoto({
  valor,
  aoMudar,
  previa,
  rotulo,
  dica,
}: {
  valor?: string;
  aoMudar: (v: string | undefined) => void;
  /** O que aparece no lugar da foto (avatar ou código). */
  previa: ReactNode;
  rotulo: string;
  dica?: string;
}) {
  const camera = useRef<HTMLInputElement>(null);
  const galeria = useRef<HTMLInputElement>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [lendo, setLendo] = useState(false);

  async function escolher(lista: FileList | null) {
    const arquivo = lista?.[0];
    if (!arquivo) return;
    setErro(null);
    setLendo(true);
    try {
      aoMudar(await reduzir(arquivo));
    } catch {
      setErro("Não deu para abrir essa imagem. Tente outra.");
    } finally {
      setLendo(false);
      if (camera.current) camera.current.value = "";
      if (galeria.current) galeria.current.value = "";
    }
  }

  const botao =
    "pressiona inline-flex h-10 items-center gap-2 rounded-full bg-white px-4 text-sm font-semibold text-naval ring-1 ring-inset ring-linha hover:bg-fundo disabled:opacity-40";

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-suave">{rotulo}</p>
      <div className="flex items-center gap-4">
        <div className={cx("shrink-0", lendo && "animate-pulse")}>{previa}</div>
        <div className="flex min-w-0 flex-wrap gap-2">
          <button type="button" className={botao} onClick={() => camera.current?.click()} disabled={lendo}>
            <Camera size={16} /> Tirar foto
          </button>
          <button type="button" className={botao} onClick={() => galeria.current?.click()} disabled={lendo}>
            <ImagePlus size={16} /> Galeria
          </button>
          {valor && (
            <button
              type="button"
              aria-label="Tirar a foto"
              title="Tirar a foto"
              className="pressiona grid size-10 place-items-center rounded-full text-suave hover:bg-fundo hover:text-atrasado"
              onClick={() => aoMudar(undefined)}
            >
              <Trash2 size={16} />
            </button>
          )}
        </div>
      </div>
      {dica && !erro && <p className="text-xs text-suave">{dica}</p>}
      {erro && <p className="text-sm text-atrasado">{erro}</p>}
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={(e) => escolher(e.target.files)} />
      <input ref={galeria} type="file" accept="image/*" hidden onChange={(e) => escolher(e.target.files)} />
    </div>
  );
}
