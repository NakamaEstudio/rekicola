// Next 16: o antigo middleware.ts agora se chama proxy.ts.
import { NextResponse, type NextRequest } from "next/server";
import { DADOS } from "@/lib/config";
import { updateSession } from "@/utils/supabase/middleware";

export async function proxy(request: NextRequest) {
  // Na demonstração não há sessão para renovar (nem chaves do Supabase)
  if (DADOS === "local") return NextResponse.next({ request });
  return updateSession(request);
}

export const config = {
  // Tudo, menos arquivos estáticos e imagens.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
