import { Tela } from "@/components/nav";
import { TelaAtraso } from "@/components/telas/painel";

export const instant = false;

export default function Page() {
  return (
    <Tela>
      <TelaAtraso />
    </Tela>
  );
}
