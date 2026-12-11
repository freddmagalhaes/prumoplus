// Leitura e gravação dos alunos no Supabase (online).
// As regras de acesso (RLS) do banco decidem quem vê e altera cada aluno:
// quem administra a academia e o profissional que atende o aluno.
import { FunctionsHttpError } from '@supabase/supabase-js';

import { supabase } from '@/lib/supabase';

import { chaveDoErroDeLiberacao, type DadosDoAluno, type SexoDasEquacoes } from './regras';

export interface Aluno {
  id: string;
  nome: string;
  nomeSocial: string | null;
  nascimento: string;
  sexo: SexoDasEquacoes | null;
  identidadeGenero: string | null;
  telefone: string | null;
  email: string | null;
  unidade: string | null;
  profissional: string | null;
  /** Tem profissional responsável (o nome só aparece para quem pode ler). */
  temResponsavel: boolean;
  acessoAberto: boolean;
  jaFoiLiberado: boolean;
  responsavel: { nome: string; parentesco: string } | null;
}

export interface Profissional {
  id: string;
  usuarioId: string;
  nome: string;
}

const COLUNAS = `id, nome, nome_social, data_nascimento, sexo_equacoes, identidade_genero, telefone, email,
  vinculo (situacao, profissional_id, unidade:unidade_id (nome), profissional:profissional_id (usuario:usuario_id (nome))),
  acesso_do_aluno (revogado_em),
  responsavel_legal (nome, parentesco)`;

interface Linha {
  id: string;
  nome: string;
  nome_social: string | null;
  data_nascimento: string;
  sexo_equacoes: SexoDasEquacoes | null;
  identidade_genero: string | null;
  telefone: string | null;
  email: string | null;
  vinculo: { situacao: string; profissional_id: string | null; unidade: { nome: string } | null; profissional: { usuario: { nome: string } | null } | null }[];
  acesso_do_aluno: { revogado_em: string | null }[];
  responsavel_legal: { nome: string; parentesco: string }[];
}

function paraAluno(l: Linha): Aluno {
  const vinculo = (l.vinculo ?? []).find((v) => v.situacao === 'ativo') ?? null;
  const acessos = l.acesso_do_aluno ?? [];
  return {
    id: l.id,
    nome: l.nome,
    nomeSocial: l.nome_social,
    nascimento: l.data_nascimento,
    sexo: l.sexo_equacoes,
    identidadeGenero: l.identidade_genero,
    telefone: l.telefone,
    email: l.email,
    unidade: vinculo?.unidade?.nome ?? null,
    profissional: vinculo?.profissional?.usuario?.nome ?? null,
    temResponsavel: Boolean(vinculo?.profissional_id),
    acessoAberto: acessos.some((a) => a.revogado_em === null),
    jaFoiLiberado: acessos.length > 0,
    responsavel: l.responsavel_legal?.[0] ?? null,
  };
}

function falhar(erro: unknown): never {
  throw erro;
}

export async function listarAlunos(organizacaoId: string): Promise<Aluno[]> {
  const { data, error } = await supabase().from('aluno').select(COLUNAS).eq('organizacao_id', organizacaoId).order('nome');
  if (error) falhar(error);
  return ((data ?? []) as unknown as Linha[]).map(paraAluno);
}

export async function lerAluno(id: string): Promise<Aluno | null> {
  const { data, error } = await supabase().from('aluno').select(COLUNAS).eq('id', id).maybeSingle();
  if (error) falhar(error);
  return data ? paraAluno(data as unknown as Linha) : null;
}

/** Profissionais com acesso ativo na academia (quem não administra vê só o próprio). */
export async function listarProfissionais(organizacaoId: string): Promise<Profissional[]> {
  const [cadastros, papeis] = await Promise.all([
    supabase().from('profissional').select('id, usuario_id, usuario:usuario_id (nome)').eq('organizacao_id', organizacaoId),
    supabase()
      .from('papel_usuario')
      .select('usuario_id')
      .eq('organizacao_id', organizacaoId)
      .eq('ativo', true)
      .in('papel', ['profissional', 'autonomo']),
  ]);
  if (cadastros.error) falhar(cadastros.error);
  if (papeis.error) falhar(papeis.error);
  const ativos = new Set((papeis.data ?? []).map((p) => p.usuario_id as string));
  type L = { id: string; usuario_id: string; usuario: { nome: string } | null };
  return ((cadastros.data ?? []) as unknown as L[])
    .filter((p) => ativos.has(p.usuario_id))
    .map((p) => ({ id: p.id, usuarioId: p.usuario_id, nome: p.usuario?.nome ?? '—' }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

/** Cadastra o aluno, o vínculo e, se menor, o responsável legal, numa só transação. */
export async function cadastrarAluno(organizacaoId: string, d: DadosDoAluno): Promise<string> {
  const { data, error } = await supabase().rpc('cadastrar_aluno', {
    p_organizacao: organizacaoId,
    p_unidade: d.unidadeId,
    p_nome: d.nome,
    p_data_nascimento: d.nascimento,
    p_sexo_equacoes: d.sexo,
    p_telefone: d.telefone,
    p_email: d.email,
    p_nome_social: d.nomeSocial,
    p_identidade_genero: d.identidadeGenero,
    p_profissional: d.profissionalId,
    p_responsavel_nome: d.responsavelNome,
    p_responsavel_parentesco: d.responsavelParentesco,
  });
  if (error) falhar(error);
  return data as string;
}

export class ErroDeLiberacao extends Error {
  constructor(readonly chave: string) {
    super(chave);
  }
}

/** Libera o acesso ao app (ou reenvia o convite ainda não aberto). */
export async function liberarAcesso(alunoId: string, reenviar = false): Promise<{ convidado: boolean }> {
  const { data, error } = await supabase().functions.invoke('liberar-aluno', { body: { alunoId, reenviar } });
  if (error) {
    let corpo: { erro?: string } = {};
    if (error instanceof FunctionsHttpError) corpo = await error.context.json().catch(() => ({}));
    throw new ErroDeLiberacao(chaveDoErroDeLiberacao(corpo.erro));
  }
  return { convidado: Boolean((data as { convidado?: boolean } | null)?.convidado) };
}

/** Bloqueia o acesso do aluno ao app, sem apagar dados. */
export async function revogarAcesso(alunoId: string): Promise<void> {
  const { error } = await supabase().rpc('revogar_acesso_do_aluno', { p_aluno: alunoId });
  if (error) falhar(error);
}
