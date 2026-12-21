// Dados de exemplo do modo de demonstração (lib/config.ts). Só a loja local e
// os testes importam daqui: a lógica (estado.ts) e as telas não conhecem o seed.
import { VERSAO, type Estado } from "./estado";
import * as seed from "./seed";

export { HOJE } from "./seed";

export function estadoInicial(): Estado {
  return structuredClone({
    versao: VERSAO,
    fotosDeExemplo: true,
    logado: false,
    perfilId: "p-renato",
    perfis: seed.perfis,
    clientes: seed.clientes,
    rotas: seed.rotas,
    produtos: seed.produtos,
    categorias: seed.categorias,
    fornecedores: seed.fornecedores,
    vendas: seed.vendas,
    pagamentos: seed.pagamentos,
    observacoes: seed.observacoes,
    movimentos: seed.movimentos,
    emissoes: seed.emissoes,
    diasFechados: seed.diasFechados,
    config: seed.configuracao,
    dia: seed.diaDeHoje,
    online: true,
    pendentes: 0,
  });
}

/** Aparelho com dados salvos antes de fotos e perfis fazerem parte do estado. */
export function completar(e: Estado): Estado {
  const comPerfis = e.perfis ? e : { ...e, perfis: structuredClone(seed.perfis) };
  if (comPerfis.fotosDeExemplo) return comPerfis;
  return {
    ...comPerfis,
    fotosDeExemplo: true,
    produtos: comPerfis.produtos.map((p) => (p.foto ? p : { ...p, foto: seed.fotoDeExemplo(p.id) })),
  };
}
