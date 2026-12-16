import { Tela } from "@/components/nav";
import { TelaRota } from "@/components/telas/rota";

export const instant = false;

export default function Page() {
  return (
    <Tela>
      <TelaRota />
    </Tela>
  );
}
