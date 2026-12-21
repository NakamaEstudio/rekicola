import { Tela } from "@/components/nav";
import { TelaFechamento } from "@/components/telas/fechamento";

export const instant = false;

export default function Page() {
  return (
    <Tela>
      <TelaFechamento />
    </Tela>
  );
}
