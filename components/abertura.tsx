// Tela de abertura: aparece enquanto o app carrega no navegador.
import { Logo, Simbolo } from "./marca";

export function Abertura() {
  return (
    <div className="grid min-h-dvh place-items-center bg-fundo">
      <div className="flex flex-col items-center gap-6">
        <Logo tag altura={32} />
        <div className="flex gap-2" aria-hidden>
          {[0, 1, 2].map((i) => (
            <span key={i} className="animate-pulse" style={{ animationDelay: `${i * 160}ms` }}>
              <Simbolo altura={16} direita />
            </span>
          ))}
        </div>
        <p className="sr-only">Carregando</p>
      </div>
    </div>
  );
}
