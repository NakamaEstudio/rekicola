import { Tela } from "@/components/nav";
import { ProximaEtapa } from "@/components/telas/proxima-etapa";

export const instant = false;

export default function Page() {
  return (
    <Tela>
    <ProximaEtapa
      titulo="Painel do mês"
      itens={["Vendas, recebido e em aberto", "Lucro líquido do mês", "Quem precisa de atenção", "Entrada de estoque"]}
    />
    </Tela>
  );
}
