// Regras de liberação do acesso do aluno (M1-09) e de reenvio de link de acesso,
// sem APIs do Deno nem do Node, para rodar na função do servidor e nos testes do app (vitest).

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface PedidoDeLiberacao {
  alunoId: string;
  /** Só reenviar o link de acesso a um aluno já liberado que ainda não entrou. */
  reenviar: boolean;
}

export type ResultadoDaLiberacao =
  | { valido: true; pedido: PedidoDeLiberacao }
  | { valido: false; erros: 'aluno_invalido'[] };

export function validarPedidoDeLiberacao(entrada: unknown): ResultadoDaLiberacao {
  const e = (typeof entrada === 'object' && entrada !== null ? entrada : {}) as Record<string, unknown>;
  const alunoId = typeof e.alunoId === 'string' ? e.alunoId : '';
  if (!UUID.test(alunoId)) return { valido: false, erros: ['aluno_invalido'] };
  return { valido: true, pedido: { alunoId, reenviar: e.reenviar === true } };
}

/** Conta do Supabase Auth, só com o que importa para o reenvio. */
export interface ContaDoAuth {
  email_confirmed_at?: string | null;
  user_metadata?: Record<string, unknown> | null;
}

/**
 * O que enviar a quem foi convidado:
 * - convite: conta ainda não confirmada (o Supabase reenvia o convite);
 * - link: o convite foi aberto, mas a senha nunca foi criada (link de acesso que
 *   leva o app direto para "Crie sua senha");
 * - ja_aceitou: a pessoa já criou a senha e entra com ela.
 */
export function decidirReenvio(conta: ContaDoAuth | null | undefined): 'sem_conta' | 'convite' | 'link' | 'ja_aceitou' {
  if (!conta) return 'sem_conta';
  if (!conta.email_confirmed_at) return 'convite';
  if (conta.user_metadata?.senha_definida === false) return 'link';
  return 'ja_aceitou';
}

/** Idade em anos completos na data de referência (datas ISO aaaa-mm-dd). */
export function idadeEmAnos(nascimento: string, hoje: string): number {
  const [an, mn, dn] = nascimento.split('-').map(Number);
  const [ah, mh, dh] = hoje.split('-').map(Number);
  let idade = ah - an;
  if (mh < mn || (mh === mn && dh < dn)) idade -= 1;
  return idade;
}
