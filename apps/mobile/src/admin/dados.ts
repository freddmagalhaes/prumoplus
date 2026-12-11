// Leitura e gravação dos dados da academia no Supabase (online).
// As regras de acesso (RLS) do banco decidem o que cada um vê e altera.
import { FunctionsHttpError } from '@supabase/supabase-js';

import { supabase } from '@/lib/supabase';

import { chaveDoErroDeConvite, type LinhaDePapel } from './equipe';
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

// ---------- Equipe (M1-03) ----------

export async function listarPapeisDaEquipe(organizacaoId: string): Promise<{ linhas: LinhaDePapel[]; crefs: Map<string, string> }> {
  const [papeis, profissionais] = await Promise.all([
    supabase()
      .from('papel_usuario')
      .select('id, usuario_id, papel, ativo, usuario:usuario_id (nome, email), unidade:unidade_id (nome)')
      .eq('organizacao_id', organizacaoId)
      .in('papel', ['administrador', 'profissional', 'autonomo']),
    supabase().from('profissional').select('usuario_id, cref_numero, cref_regiao').eq('organizacao_id', organizacaoId),
  ]);
  if (papeis.error) falhar(papeis.error);
  if (profissionais.error) falhar(profissionais.error);
  type Linha = {
    id: string;
    usuario_id: string;
    papel: string;
    ativo: boolean;
    usuario: { nome: string; email: string | null } | null;
    unidade: { nome: string } | null;
  };
  const linhas = ((papeis.data ?? []) as unknown as Linha[]).map((l) => ({
    id: l.id,
    usuarioId: l.usuario_id,
    nome: l.usuario?.nome ?? '—',
    email: l.usuario?.email ?? null,
    papel: l.papel,
    ativo: l.ativo,
    unidade: l.unidade?.nome ?? null,
  }));
  const crefs = new Map(
    (profissionais.data ?? []).map((p) => [p.usuario_id as string, `${p.cref_numero}-${p.cref_regiao}`]),
  );
  return { linhas, crefs };
}

export class ErroDeConvite extends Error {
  constructor(readonly chave: string) {
    super(chave);
  }
}

export async function convidarMembro(pedido: {
  organizacaoId: string;
  email: string;
  nome: string;
  papel: 'profissional' | 'administrador';
  unidades: string[];
}): Promise<{ convidado: boolean }> {
  return chamarConvite(pedido);
}

/** Reenvia o e-mail de um convite ainda não aceito (não cria papéis). */
export async function reenviarConvite(organizacaoId: string, email: string): Promise<void> {
  await chamarConvite({ organizacaoId, email, apenasReenviar: true });
}

async function chamarConvite(pedido: Record<string, unknown>): Promise<{ convidado: boolean }> {
  const { data, error } = await supabase().functions.invoke('convidar-membro', { body: pedido });
  if (error) {
    let corpo: { erro?: string; detalhes?: string[] } = {};
    if (error instanceof FunctionsHttpError) {
      corpo = await error.context.json().catch(() => ({}));
    }
    throw new ErroDeConvite(chaveDoErroDeConvite(corpo.erro, corpo.detalhes));
  }
  return { convidado: Boolean((data as { convidado?: boolean } | null)?.convidado) };
}

/** Ativa ou desativa os papéis de equipe de uma pessoa nesta academia. */
export async function alterarAtividadeDoMembro(organizacaoId: string, usuarioId: string, ativo: boolean): Promise<void> {
  const { data, error } = await supabase()
    .from('papel_usuario')
    .update({ ativo, atualizado_em: new Date().toISOString() })
    .eq('organizacao_id', organizacaoId)
    .eq('usuario_id', usuarioId)
    .in('papel', ['administrador', 'profissional', 'autonomo'])
    .select('id');
  if (error) falhar(error);
  if (!data || data.length === 0) falhar({ code: '42501' });
}

// ---------- Marca nos laudos (M1-02) ----------

export interface Marca {
  logoPath: string | null;
  cor: string | null;
}

export async function lerMarca(organizacaoId: string): Promise<Marca> {
  const { data, error } = await supabase().from('organizacao').select('logo_path, cor_laudo').eq('id', organizacaoId).maybeSingle();
  if (error) falhar(error);
  return { logoPath: (data?.logo_path as string | null) ?? null, cor: (data?.cor_laudo as string | null) ?? null };
}

async function alterarOrganizacao(organizacaoId: string, campos: Record<string, unknown>): Promise<void> {
  const { data, error } = await supabase()
    .from('organizacao')
    .update({ ...campos, atualizado_em: new Date().toISOString() })
    .eq('id', organizacaoId)
    .select('id');
  if (error) falhar(error);
  if (!data || data.length === 0) falhar({ code: '42501' });
}

/** Envia um arquivo novo (nunca sobrescreve) e passa a usá-lo nos próximos laudos. */
export async function enviarLogo(organizacaoId: string, caminho: string, bytes: Uint8Array, mime: string): Promise<void> {
  const { error } = await supabase().storage.from('marca').upload(caminho, bytes, { contentType: mime, upsert: false });
  if (error) falhar(error);
  await alterarOrganizacao(organizacaoId, { logo_path: caminho });
}

/** Os próximos laudos saem sem logo; o arquivo antigo fica para os laudos já publicados. */
export async function removerLogo(organizacaoId: string): Promise<void> {
  await alterarOrganizacao(organizacaoId, { logo_path: null });
}

export async function salvarCor(organizacaoId: string, cor: string | null): Promise<void> {
  await alterarOrganizacao(organizacaoId, { cor_laudo: cor });
}

/** Endereço temporário (10 minutos) para mostrar o logo. */
export async function enderecoDoLogo(caminho: string): Promise<string> {
  const { data, error } = await supabase().storage.from('marca').createSignedUrl(caminho, 600);
  if (error) falhar(error);
  return data.signedUrl;
}
