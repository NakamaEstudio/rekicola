import { Tela } from "@/components/nav";
import { TelaComecar } from "@/components/telas/comecar";

export const instant = false;

export default function Page() {
  return (
    <Tela>
      <TelaComecar />
    </Tela>
  );
}
