// Aparelhos do próprio usuário (M1-08). O banco grava pelas funções
// registrar_aparelho, encerrar_aparelho e encerrar_outros_aparelhos.
import { supabase } from '@/lib/supabase';

import { nomeDoAparelho, plataforma } from './nomeDoAparelho';

export { sessaoDoToken } from './aparelho';

export interface Aparelho {
  id: string;
  nome: string;
  plataforma: string;
  ultimoAcesso: string | null;
  sessaoId: string | null;
}

function falhar(erro: unknown): never {
  throw erro;
}

/** Registra o aparelho da sessão atual; devolve true se ele foi encerrado em outro aparelho. */
export async function registrarAparelho(): Promise<{ id: string | null; encerrado: boolean }> {
  const { data, error } = await supabase().rpc('registrar_aparelho', { p_nome: nomeDoAparelho(), p_plataforma: plataforma() });
  if (error) falhar(error);
  const linha = (data as { dispositivo_id: string; encerrado: boolean }[] | null)?.[0];
  return { id: linha?.dispositivo_id ?? null, encerrado: Boolean(linha?.encerrado) };
}

export async function listarAparelhos(): Promise<Aparelho[]> {
  const { data, error } = await supabase()
    .from('dispositivo')
    .select('id, nome, plataforma, ultimo_acesso, sessao_id')
    .is('revogado_em', null)
    .order('ultimo_acesso', { ascending: false, nullsFirst: false });
  if (error) falhar(error);
  return (data ?? []).map((l) => ({
    id: l.id as string,
    nome: l.nome as string,
    plataforma: l.plataforma as string,
    ultimoAcesso: (l.ultimo_acesso as string | null) ?? null,
    sessaoId: (l.sessao_id as string | null) ?? null,
  }));
}

export async function encerrarAparelho(id: string): Promise<void> {
  const { error } = await supabase().rpc('encerrar_aparelho', { p_dispositivo: id });
  if (error) falhar(error);
}

export async function encerrarOutrosAparelhos(): Promise<number> {
  const { data, error } = await supabase().rpc('encerrar_outros_aparelhos');
  if (error) falhar(error);
  return (data as number) ?? 0;
}
