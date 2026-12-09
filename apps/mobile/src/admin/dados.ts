// Leitura e gravação dos dados da academia no Supabase (online).
// As regras de acesso (RLS) do banco decidem o que cada um vê e altera.
import { supabase } from '@/lib/supabase';

import type { DadosDaUnidade } from './regras';

export interface Academia {
  id: string;
  nome: string;
  tipo: 'academia' | 'autonomo';
}

export interface Unidade {
  id: string;
  nome: string;
  endereco: string | null;
  fusoHorario: string;
}

export interface ResumoDaAcademia {
  unidades: number;
  profissionais: number;
  alunos: number;
  pedidosLgpdAbertos: number;
}

function falhar(erro: unknown): never {
  throw erro;
}

export async function lerAcademia(id: string): Promise<Academia | null> {
  const { data, error } = await supabase().from('organizacao').select('id, nome, tipo').eq('id', id).maybeSingle();
  if (error) falhar(error);
  return data as Academia | null;
}

async function contar(tabela: string, organizacaoId: string, filtro?: (consulta: any) => any): Promise<number> {
  let consulta = supabase()
    .from(tabela)
    .select('id', { count: 'exact', head: true })
    .eq('organizacao_id', organizacaoId);
  if (filtro) consulta = filtro(consulta);
  const { count, error } = await consulta;
  if (error) falhar(error);
  return count ?? 0;
}

// Só contagens: nenhum dado individual de aluno chega ao painel.
export async function lerResumo(organizacaoId: string): Promise<ResumoDaAcademia> {
  const [unidades, profissionais, alunos, pedidosLgpdAbertos] = await Promise.all([
    contar('unidade', organizacaoId),
    contar('profissional', organizacaoId),
    contar('aluno', organizacaoId),
    contar('solicitacao_titular', organizacaoId, (c) => c.in('situacao', ['aberta', 'em_andamento'])),
  ]);
  return { unidades, profissionais, alunos, pedidosLgpdAbertos };
}

const COLUNAS_UNIDADE = 'id, nome, endereco, fuso_horario';

function paraUnidade(linha: { id: string; nome: string; endereco: string | null; fuso_horario: string }): Unidade {
  return { id: linha.id, nome: linha.nome, endereco: linha.endereco, fusoHorario: linha.fuso_horario };
}

export async function listarUnidades(organizacaoId: string): Promise<Unidade[]> {
  const { data, error } = await supabase()
    .from('unidade')
    .select(COLUNAS_UNIDADE)
    .eq('organizacao_id', organizacaoId)
    .order('nome');
  if (error) falhar(error);
  return (data ?? []).map(paraUnidade);
}

export async function lerUnidade(id: string): Promise<Unidade | null> {
  const { data, error } = await supabase().from('unidade').select(COLUNAS_UNIDADE).eq('id', id).maybeSingle();
  if (error) falhar(error);
  return data ? paraUnidade(data) : null;
}

export async function criarUnidade(organizacaoId: string, dados: DadosDaUnidade): Promise<void> {
  const { error } = await supabase().from('unidade').insert({
    organizacao_id: organizacaoId,
    nome: dados.nome,
    endereco: dados.endereco,
    fuso_horario: dados.fusoHorario,
  });
  if (error) falhar(error);
}

export async function editarUnidade(id: string, dados: DadosDaUnidade): Promise<void> {
  const { data, error } = await supabase()
    .from('unidade')
    .update({ nome: dados.nome, endereco: dados.endereco, fuso_horario: dados.fusoHorario, atualizado_em: new Date().toISOString() })
    .eq('id', id)
    .select('id');
  if (error) falhar(error);
  // Sem linha alterada: a regra de acesso recusou (ou a unidade não existe mais).
  if (!data || data.length === 0) falhar({ code: '42501' });
}
