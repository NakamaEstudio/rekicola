import { Tela } from "@/components/nav";
import { TelaVenda } from "@/components/telas/venda";

export const instant = false;

export default function Page() {
  return (
    <Tela>
      <TelaVenda />
    </Tela>
  );
}
