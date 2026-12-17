import { TelaFichaCliente } from "@/components/telas/ficha-cliente";

export const instant = false;

// A ficha lê ?id= no navegador e anima a troca de cliente (Tela com chave).
export default function Page() {
  return <TelaFichaCliente />;
}
