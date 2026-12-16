import { Tela } from "@/components/nav";
import { TelaFiado } from "@/components/telas/fiado";

export const instant = false;

export default function Page() {
  return (
    <Tela>
      <TelaFiado />
    </Tela>
  );
}
