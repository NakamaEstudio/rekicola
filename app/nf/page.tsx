import { Tela } from "@/components/nav";
import { ProximaEtapa } from "@/components/telas/proxima-etapa";

export const instant = false;

export default function Page() {
  return (
    <Tela>
    <ProximaEtapa
      titulo="Conferir NF"
      itens={["Notas e cupons a emitir", "Marcar como emitida", "Recado do Renato em cada venda"]}
    />
    </Tela>
  );
}
