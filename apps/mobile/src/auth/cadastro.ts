// Regras do primeiro acesso de quem foi convidado: senha e CREF (M1-03).
// Sem React Native, para ser testado com vitest.

export interface VinculoSimples {
  organizacaoId: string;
  papel: string;
}

/** Academias em que o usuário é profissional (ou autônomo) e ainda não tem cadastro com CREF. */
export function academiasSemCref(vinculos: readonly VinculoSimples[], comCref: readonly string[]): string[] {
  const precisam = vinculos
    .filter((v) => v.papel === 'profissional' || v.papel === 'autonomo')
    .map((v) => v.organizacaoId)
    .filter((org) => !comCref.includes(org));
  return [...new Set(precisam)];
}

export const SENHA_MINIMA = 10;

export type ErroDeSenha = 'curta' | 'diferentes' | 'longa';

/** Senha da equipe: no mínimo 10 caracteres (o Supabase aceita até 72 bytes). */
export function conferirSenha(senha: string, repeticao: string): ErroDeSenha | null {
  if (senha.length < SENHA_MINIMA) return 'curta';
  if (new TextEncoder().encode(senha).length > 72) return 'longa';
  if (senha !== repeticao) return 'diferentes';
  return null;
}

export interface Cref {
  numero: string;
  regiao: string;
}

/**
 * Número e região do CREF como o profissional informa. Só limpa espaços e
 * confere o formato geral; a validade do registro é responsabilidade do
 * profissional e pode ser conferida no conselho.
 */
export function conferirCref(numero: string, regiao: string): { cref: Cref } | { erro: 'numero' | 'regiao' } {
  const n = numero.replace(/\s+/g, '');
  const r = regiao.trim().toUpperCase().replace(/\s+/g, '');
  if (!/^\d{1,10}$/.test(n)) return { erro: 'numero' };
  if (r.length < 2 || r.length > 20) return { erro: 'regiao' };
  return { cref: { numero: n, regiao: r } };
}
