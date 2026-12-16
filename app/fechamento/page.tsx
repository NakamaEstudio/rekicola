import { Tela } from "@/components/nav";
import { ProximaEtapa } from "@/components/telas/proxima-etapa";

export const instant = false;

export default function Page() {
  return (
    <Tela>
    <ProximaEtapa
      titulo="Fechamento"
      itens={["Vendido, recebido e em aberto", "Por forma de pagamento", "O mês em gráficos", "Enviar ao contador"]}
    />
    </Tela>
  );
}
