import { TelaRelatorio } from "@/components/telas/relatorio";

export const instant = false;

// O relatório lê ?r=, ?p= e ?id= no navegador; trocar de cliente ou de
// produto anima a tela (Tela com chave), trocar de período não.
export default function Page() {
  return <TelaRelatorio />;
}
