import { Tela } from "@/components/nav";
import { TelaPainel } from "@/components/telas/painel";

export const instant = false;

export default function Page() {
  return (
    <Tela>
      <TelaPainel />
    </Tela>
  );
}
