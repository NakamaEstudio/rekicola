import { Tela } from "@/components/nav";
import { TelaAjustes } from "@/components/telas/ajustes";

export const instant = false;

export default function Page() {
  return (
    <Tela>
      <TelaAjustes />
    </Tela>
  );
}
