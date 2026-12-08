// Decide em que ponto do acesso o usuário está, a partir da sessão do Supabase Auth.
// Regra do entregável 6 (Autenticação e sessões) e da história M1-06:
// administrador, profissional e autônomo só passam com o segundo fator (TOTP);
// aluno e responsável entram sem ele, mas, se ativaram o TOTP, confirmam o código.
// Sem dependências de React Native, para ser testado com vitest.

export const PAPEIS_DA_EQUIPE = ['administrador', 'profissional', 'autonomo'] as const;

export type NivelDeAcesso = 'aal1' | 'aal2';

export type Etapa =
  | 'carregando'
  | 'entrar'
  | 'configurar-segundo-fator'
  | 'confirmar-segundo-fator'
  | 'liberado';

export interface EstadoDoAcesso {
  carregando: boolean;
  temSessao: boolean;
  /** Papéis ativos do usuário, lidos de public.papel_usuario. */
  papeis: readonly string[];
  /** Nível da sessão atual (currentLevel do Supabase). */
  nivelAtual: NivelDeAcesso | null;
  /** Nível que a conta alcança (nextLevel): aal2 quando já existe TOTP verificado. */
  nivelPossivel: NivelDeAcesso | null;
}

export function precisaSegundoFator(papeis: readonly string[]): boolean {
  return papeis.some((papel) => (PAPEIS_DA_EQUIPE as readonly string[]).includes(papel));
}

export function etapaDoAcesso(estado: EstadoDoAcesso): Etapa {
  if (estado.carregando) return 'carregando';
  if (!estado.temSessao) return 'entrar';
  if (estado.nivelAtual === 'aal2') return 'liberado';

  const temTotpVerificado = estado.nivelPossivel === 'aal2';
  if (temTotpVerificado) return 'confirmar-segundo-fator';
  if (precisaSegundoFator(estado.papeis)) return 'configurar-segundo-fator';
  return 'liberado';
}

/** Tela de destino de cada etapa, usada para redirecionar rotas protegidas. */
export function rotaDaEtapa(etapa: Etapa): string {
  switch (etapa) {
    case 'carregando':
    case 'liberado':
      return '/';
    case 'entrar':
      return '/entrar';
    case 'configurar-segundo-fator':
      return '/segundo-fator/configurar';
    case 'confirmar-segundo-fator':
      return '/segundo-fator/codigo';
  }
}

/** O código TOTP tem 6 dígitos; aceita espaços colados do aplicativo autenticador. */
export function limparCodigoTotp(texto: string): string {
  return texto.replace(/\D/g, '').slice(0, 6);
}

export function codigoTotpCompleto(texto: string): boolean {
  return /^\d{6}$/.test(texto);
}
