import { Tela } from "@/components/nav";
import { TelaClientes } from "@/components/telas/clientes";

export const instant = false;

export default function Page() {
  return (
    <Tela>
      <TelaClientes />
    </Tela>
  );
}
