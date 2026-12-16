"use client";
// O protótipo guarda tudo no aparelho, então a interface só é montada no
// navegador. Durante o prerender o Suspense do layout mostra a abertura.
import { use, type ReactNode } from "react";
import { browser } from "react-dom";
import { LojaProvider } from "@/lib/dados/loja";
import { Moldura } from "./moldura";

export function AppNavegador({ children }: { children: ReactNode }) {
  use(browser("Os dados do protótipo ficam no localStorage do aparelho."));
  return (
    <LojaProvider>
      <Moldura>{children}</Moldura>
    </LojaProvider>
  );
}
