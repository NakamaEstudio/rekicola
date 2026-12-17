import { Tela } from "@/components/nav";
import { TelaRadar } from "@/components/telas/radar";

export const instant = false;

export default function Page() {
  return (
    <Tela>
      <TelaRadar />
    </Tela>
  );
}
