import { Tela } from "@/components/nav";
import { TelaEntrar } from "@/components/telas/entrar";

export const instant = false;

export default function Page() {
  return (
    <Tela>
      <TelaEntrar />
    </Tela>
  );
}
