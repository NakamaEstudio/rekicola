import type { Metadata, Viewport } from "next";
import { Barlow, Public_Sans } from "next/font/google";
import { Suspense } from "react";
import { AppNavegador } from "@/components/app-navegador";
import { Abertura } from "@/components/abertura";
import "./globals.css";

const barlow = Barlow({
  variable: "--font-barlow",
  subsets: ["latin"],
  weight: ["600", "700"],
});

const publicSans = Public_Sans({
  variable: "--font-public-sans",
  subsets: ["latin"],
});

// O app é montado só no navegador (dados no aparelho), então a validação
// de navegação instantânea não tem o que conferir no servidor.
export const instant = false;

export const metadata: Metadata = {
  title: "Rekicola · Venda de rota",
  description: "Protótipo do app de campo da Rekicola",
};

export const viewport: Viewport = {
  themeColor: "#F3F4F6",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${barlow.variable} ${publicSans.variable} h-full antialiased`}>
      <body className="min-h-full">
        <Suspense fallback={<Abertura />}>
          <AppNavegador>{children}</AppNavegador>
        </Suspense>
      </body>
    </html>
  );
}
