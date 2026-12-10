// Regras da tela Equipe (M1-03), sem React Native, para vitest.

export interface LinhaDePapel {
  id: string;
  usuarioId: string;
  nome: string;
  email: string | null;
  papel: string;
  ativo: boolean;
  unidade: string | null;
}

export interface MembroDaEquipe {
  usuarioId: string;
  nome: string;
  email: string | null;
  papeis: string[];
  unidades: string[];
  ativo: boolean;
  cref: string | null;
  /** Profissional sem CREF ainda: convite aceito mas cadastro incompleto, ou convite pendente. */
  aguardandoCref: boolean;
}

const PAPEIS_DA_EQUIPE = ['administrador', 'profissional', 'autonomo'];

/** Junta as linhas de papel por pessoa, só papéis da equipe; ativos primeiro, depois por nome. */
export function agruparEquipe(linhas: readonly LinhaDePapel[], crefs: ReadonlyMap<string, string>): MembroDaEquipe[] {
  const porPessoa = new Map<string, MembroDaEquipe>();
  for (const linha of linhas) {
    if (!PAPEIS_DA_EQUIPE.includes(linha.papel)) continue;
    const membro =
      porPessoa.get(linha.usuarioId) ??
      ({
        usuarioId: linha.usuarioId,
        nome: linha.nome,
        email: linha.email,
        papeis: [],
        unidades: [],
        ativo: false,
        cref: crefs.get(linha.usuarioId) ?? null,
        aguardandoCref: false,
      } satisfies MembroDaEquipe);
    if (linha.ativo) {
      membro.ativo = true;
      if (!membro.papeis.includes(linha.papel)) membro.papeis.push(linha.papel);
      if (linha.unidade && !membro.unidades.includes(linha.unidade)) membro.unidades.push(linha.unidade);
    }
    porPessoa.set(linha.usuarioId, membro);
  }
  const membros = [...porPessoa.values()];
  for (const m of membros) {
    m.aguardandoCref = m.ativo && m.cref === null && (m.papeis.includes('profissional') || m.papeis.includes('autonomo'));
    m.unidades.sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }
  return membros.sort((a, b) => Number(b.ativo) - Number(a.ativo) || a.nome.localeCompare(b.nome, 'pt-BR'));
}

/** Mensagem (chave de texto) para cada erro devolvido pela função convidar-membro. */
export function chaveDoErroDeConvite(erro: string | undefined, detalhes?: readonly string[]): string {
  if (erro === 'pedido_invalido') {
    if (detalhes?.includes('email_invalido')) return 'conviteEmailInvalido';
    if (detalhes?.includes('nome_obrigatorio') || detalhes?.includes('nome_longo')) return 'conviteNome';
    if (detalhes?.includes('unidade_invalida')) return 'conviteUnidade';
    return 'conviteInvalido';
  }
  if (erro === 'segundo_fator' || erro === 'sessao_invalida' || erro === 'sem_sessao') return 'conviteSessao';
  if (erro === 'nao_administra' || erro === 'papel_recusado') return 'conviteSemPermissao';
  if (erro === 'muitos_envios') return 'conviteMuitosEnvios';
  if (erro === 'ja_aceitou') return 'conviteJaAceito';
  if (erro === 'sem_convite') return 'conviteSemConvite';
  return 'conviteFalha';
}
