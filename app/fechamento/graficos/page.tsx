import { Tela } from "@/components/nav";
import { TelaGraficosMes } from "@/components/telas/graficos-mes";

export const instant = false;

// Lê ?mes= no navegador (o mês escolhido no Fechamento).
export default function Page() {
  return (
    <Tela>
      <TelaGraficosMes />
    </Tela>
  );
}
