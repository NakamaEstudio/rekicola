/**
 * De onde vêm os dados. "local" é a demonstração: dados de exemplo no
 * aparelho, sem servidor. O Supabase só liga com a variável explícita, então
 * o deploy de demonstração não precisa de nenhuma chave.
 */
export const DADOS: "local" | "supabase" =
  process.env.NEXT_PUBLIC_DADOS === "supabase" ? "supabase" : "local";
