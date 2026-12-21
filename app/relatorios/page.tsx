import { Tela } from "@/components/nav";
import { TelaRelatorios } from "@/components/telas/relatorios";

export const instant = false;

export default function Page() {
  return (
    <Tela>
      <TelaRelatorios />
    </Tela>
  );
}
