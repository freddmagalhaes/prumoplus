// Como cada alteração feita no aparelho vira uma gravação no Supabase.
// Sem React Native, para ser testado com vitest.

/** Tabelas que o aparelho pode alterar. Qualquer outra é recusada. */
export const TABELAS_GRAVAVEIS = ['sincronizacao_teste'] as const;

export type TabelaGravavel = (typeof TABELAS_GRAVAVEIS)[number];

export interface OperacaoLocal {
  op: 'PUT' | 'PATCH' | 'DELETE' | string;
  table: string;
  id: string;
  opData?: Record<string, unknown>;
}

export type Gravacao =
  | { tipo: 'gravar'; tabela: TabelaGravavel; linha: Record<string, unknown> }
  | { tipo: 'alterar'; tabela: TabelaGravavel; id: string; campos: Record<string, unknown> }
  | { tipo: 'apagar'; tabela: TabelaGravavel; id: string };

export class OperacaoNaoPermitida extends Error {}

export function gravacaoDaOperacao(operacao: OperacaoLocal): Gravacao {
  const tabela = operacao.table as TabelaGravavel;
  if (!(TABELAS_GRAVAVEIS as readonly string[]).includes(tabela)) {
    throw new OperacaoNaoPermitida(`tabela não gravável pelo aparelho: ${operacao.table}`);
  }
  switch (operacao.op) {
    case 'PUT':
      return { tipo: 'gravar', tabela, linha: { ...operacao.opData, id: operacao.id } };
    case 'PATCH':
      return { tipo: 'alterar', tabela, id: operacao.id, campos: { ...operacao.opData } };
    case 'DELETE':
      return { tipo: 'apagar', tabela, id: operacao.id };
    default:
      throw new OperacaoNaoPermitida(`operação desconhecida: ${operacao.op}`);
  }
}

/**
 * Erros do Postgres que não se resolvem tentando de novo: dado inválido
 * (classe 22), restrição violada (classe 23) e falta de permissão (42501).
 * Repetir travaria a fila de envio para sempre; a alteração vai para
 * envio_recusado e a fila segue. Erros de rede e do servidor são tentados de novo.
 */
export function erroDefinitivo(erro: unknown): boolean {
  if (erro instanceof OperacaoNaoPermitida) return true;
  const codigo =
    typeof erro === 'object' && erro !== null && 'code' in erro && typeof erro.code === 'string'
      ? erro.code
      : '';
  return /^22...$/.test(codigo) || /^23...$/.test(codigo) || codigo === '42501';
}
