// Clientes: inativação automática e "chamar de volta" (R39, R40, R41).
import { type DataISO, diasEntre, somarMeses } from "./datas";

export const MESES_PARA_INATIVAR = 5; // R40 (ainda em aberto: confirmar)
export const DIAS_CHAMAR_DE_VOLTA = 45; // R39, R41
export const DIAS_AVISO_INATIVACAO = 30;

export type SituacaoCliente = {
  diasSemComprar?: number;
  chamarDeVolta: boolean;
  inativo: boolean;
  /** Dias até virar inativo, quando faltam 30 ou menos. */
  inativaEm?: number;
};

/**
 * R40: sem compra há 5 meses e sem fiado = inativo automático,
 * com aviso antes ("inativa em 22 dias").
 */
export function situacaoCliente(
  ultimaCompra: DataISO | undefined,
  saldoFiado: number,
  hoje: DataISO,
): SituacaoCliente {
  if (!ultimaCompra) return { chamarDeVolta: false, inativo: false };
  const diasSemComprar = diasEntre(ultimaCompra, hoje);
  const chamarDeVolta = diasSemComprar > DIAS_CHAMAR_DE_VOLTA;
  if (saldoFiado > 0) return { diasSemComprar, chamarDeVolta, inativo: false };

  const limite = somarMeses(ultimaCompra, MESES_PARA_INATIVAR);
  const faltam = diasEntre(hoje, limite);
  return {
    diasSemComprar,
    chamarDeVolta,
    inativo: faltam <= 0,
    inativaEm: faltam > 0 && faltam <= DIAS_AVISO_INATIVACAO ? faltam : undefined,
  };
}
