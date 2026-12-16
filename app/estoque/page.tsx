import { Tela } from "@/components/nav";
import { TelaEstoque } from "@/components/telas/estoque";

export const instant = false;

export default function Page() {
  return (
    <Tela>
      <TelaEstoque />
    </Tela>
  );
}
