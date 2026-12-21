// Imprime só um documento (pedido, comprovante), sem a tela em volta. O
// original mora dentro de uma folha com rolagem e transform, que cortaria a
// impressão; por isso uma cópia vai para o fim do body e o CSS de impressão
// (globals.css) esconde o resto.
const ID = "so-impressao";

export function imprimir(elemento: HTMLElement | null) {
  if (!elemento) return;
  document.getElementById(ID)?.remove();
  const caixa = document.createElement("div");
  caixa.id = ID;
  caixa.append(elemento.cloneNode(true));
  document.body.append(caixa);
  window.addEventListener("afterprint", () => caixa.remove(), { once: true });
  window.print();
}
