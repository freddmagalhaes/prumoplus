// Regras do convite de membro da equipe (M1-03), sem APIs do Deno nem do
// Node, para rodar na função do servidor e nos testes do app (vitest).

export const PAPEIS_CONVIDAVEIS = ['profissional', 'administrador'] as const;
export type PapelConvidavel = (typeof PAPEIS_CONVIDAVEIS)[number];

export interface PedidoDeConvite {
  organizacaoId: string;
  email: string;
  nome: string;
  papel: PapelConvidavel;
  unidades: string[];
  /** Só reenviar o e-mail de um convite ainda não aceito; não cria papéis. */
  apenasReenviar: boolean;
}

export type ErroDoConvite =
  | 'organizacao_invalida'
  | 'email_invalido'
  | 'nome_obrigatorio'
  | 'nome_longo'
  | 'papel_invalido'
  | 'unidade_invalida'
  | 'unidades_demais';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const LIMITE_NOME = 120;
export const LIMITE_UNIDADES = 50;

export type ResultadoDoPedido =
  | { valido: true; pedido: PedidoDeConvite }
  | { valido: false; erros: ErroDoConvite[] };

/** Confere e normaliza o pedido vindo do app; nada é confiado sem esta checagem. */
export function validarPedido(entrada: unknown): ResultadoDoPedido {
  const e = (typeof entrada === 'object' && entrada !== null ? entrada : {}) as Record<string, unknown>;
  const erros: ErroDoConvite[] = [];

  const organizacaoId = typeof e.organizacaoId === 'string' ? e.organizacaoId : '';
  if (!UUID.test(organizacaoId)) erros.push('organizacao_invalida');

  const email = typeof e.email === 'string' ? e.email.trim().toLowerCase() : '';
  if (!EMAIL.test(email) || email.length > 254) erros.push('email_invalido');

  const apenasReenviar = e.apenasReenviar === true;

  // No reenvio, nome e papel já existem: só o e-mail e a academia importam.
  const nome = typeof e.nome === 'string' ? e.nome.trim().replace(/\s+/g, ' ') : '';
  if (!apenasReenviar && !nome) erros.push('nome_obrigatorio');
  else if (nome.length > LIMITE_NOME) erros.push('nome_longo');

  const papel = (apenasReenviar && e.papel === undefined ? 'profissional' : e.papel) as PapelConvidavel;
  if (!(PAPEIS_CONVIDAVEIS as readonly unknown[]).includes(papel)) erros.push('papel_invalido');

  const bruto = Array.isArray(e.unidades) ? e.unidades : [];
  if (bruto.some((u) => typeof u !== 'string' || !UUID.test(u))) erros.push('unidade_invalida');
  const unidades = [...new Set(bruto.filter((u): u is string => typeof u === 'string'))];
  if (unidades.length > LIMITE_UNIDADES) erros.push('unidades_demais');

  if (erros.length > 0) return { valido: false, erros };
  return { valido: true, pedido: { organizacaoId, email, nome, papel, unidades, apenasReenviar } };
}

/**
 * Linhas de papel a criar: uma por unidade escolhida, ou uma sem unidade
 * (vale para a academia toda) quando nenhuma foi escolhida.
 */
export function papeisDoConvite(
  pedido: PedidoDeConvite,
  usuarioId: string,
): { organizacao_id: string; usuario_id: string; papel: PapelConvidavel; unidade_id: string | null }[] {
  const unidades = pedido.unidades.length > 0 ? pedido.unidades : [null];
  return unidades.map((unidade) => ({
    organizacao_id: pedido.organizacaoId,
    usuario_id: usuarioId,
    papel: pedido.papel,
    unidade_id: unidade,
  }));
}
