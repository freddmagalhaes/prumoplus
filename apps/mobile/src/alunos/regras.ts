// Regras do cadastro do aluno (M3-01) e da liberação do acesso (M1-09).
// Sem dependências de React Native, para ser testado com vitest.

export const LIMITE_NOME = 140;
export const IDADE_MINIMA = 6; // decisão P39: o app não atende menores de 6 anos
export const MAIORIDADE = 18; // LGPD, art. 14: menor só com responsável legal

export type SexoDasEquacoes = 'F' | 'M';

export interface FormularioDoAluno {
  nome: string;
  nomeSocial: string;
  /** Data como digitada: dd/mm/aaaa. */
  nascimento: string;
  sexo: SexoDasEquacoes | '';
  identidadeGenero: string;
  telefone: string;
  email: string;
  unidadeId: string;
  profissionalId: string;
  responsavelNome: string;
  responsavelParentesco: string;
}

export const FORMULARIO_VAZIO: FormularioDoAluno = {
  nome: '',
  nomeSocial: '',
  nascimento: '',
  sexo: '',
  identidadeGenero: '',
  telefone: '',
  email: '',
  unidadeId: '',
  profissionalId: '',
  responsavelNome: '',
  responsavelParentesco: '',
};

export type ErroDoCadastro =
  | 'nomeObrigatorio'
  | 'nomeLongo'
  | 'nascimentoInvalido'
  | 'menorDeSeis'
  | 'sexoObrigatorio'
  | 'contatoObrigatorio'
  | 'emailInvalido'
  | 'telefoneInvalido'
  | 'unidadeObrigatoria'
  | 'profissionalObrigatorio'
  | 'responsavelObrigatorio';

/** Dados prontos para a função cadastrar_aluno do banco. */
export interface DadosDoAluno {
  nome: string;
  nomeSocial: string | null;
  nascimento: string; // aaaa-mm-dd
  sexo: SexoDasEquacoes;
  identidadeGenero: string | null;
  telefone: string | null;
  email: string | null;
  unidadeId: string;
  profissionalId: string | null;
  responsavelNome: string | null;
  responsavelParentesco: string | null;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function limpar(texto: string): string {
  return texto.trim().replace(/\s+/g, ' ');
}

/** Põe as barras enquanto a data é digitada: "20051990" → "20/05/1990". */
export function formatarDataDigitada(texto: string): string {
  const d = texto.replace(/\D/g, '').slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
}

/** dd/mm/aaaa → aaaa-mm-dd, só para datas que existem no calendário. */
export function lerData(texto: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto.trim());
  if (!m) return null;
  const [dia, mes, ano] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  if (data.getUTCFullYear() !== ano || data.getUTCMonth() !== mes - 1 || data.getUTCDate() !== dia) return null;
  return `${m[3]}-${m[2]}-${m[1]}`;
}

/** aaaa-mm-dd → dd/mm/aaaa. */
export function mostrarData(iso: string): string {
  const [ano, mes, dia] = iso.slice(0, 10).split('-');
  return `${dia}/${mes}/${ano}`;
}

/** Idade em anos completos na data de referência (ISO aaaa-mm-dd). */
export function idade(nascimento: string, hoje: string): number {
  const [an, mn, dn] = nascimento.split('-').map(Number);
  const [ah, mh, dh] = hoje.split('-').map(Number);
  let anos = ah - an;
  if (mh < mn || (mh === mn && dh < dn)) anos -= 1;
  return anos;
}

/** Telefone só com dígitos (e o + do código do país); 10 a 13 dígitos. */
export function lerTelefone(texto: string): string | null {
  const t = texto.trim();
  if (!t) return null;
  const digitos = t.replace(/\D/g, '');
  if (digitos.length < 10 || digitos.length > 13) return null;
  return t.startsWith('+') ? `+${digitos}` : digitos;
}

/** O formulário pede o responsável legal quando a data indica menor de 18 anos. */
export function eMenor(nascimentoDigitado: string, hoje: string): boolean {
  const iso = lerData(nascimentoDigitado);
  return iso !== null && idade(iso, hoje) < MAIORIDADE;
}

export function validarCadastro(
  f: FormularioDoAluno,
  hoje: string,
  opcoes: { escolheProfissional: boolean },
): { valido: true; dados: DadosDoAluno } | { valido: false; erros: ErroDoCadastro[] } {
  const erros: ErroDoCadastro[] = [];

  const nome = limpar(f.nome);
  if (!nome) erros.push('nomeObrigatorio');
  else if (nome.length > LIMITE_NOME) erros.push('nomeLongo');
  const nomeSocial = limpar(f.nomeSocial);
  if (nomeSocial.length > LIMITE_NOME) erros.push('nomeLongo');

  const lida = lerData(f.nascimento);
  const nascimento = lida && lida >= '1900-01-02' && lida <= hoje ? lida : null;
  if (!nascimento) erros.push('nascimentoInvalido');
  else if (idade(nascimento, hoje) < IDADE_MINIMA) erros.push('menorDeSeis');

  if (f.sexo !== 'F' && f.sexo !== 'M') erros.push('sexoObrigatorio');

  const email = f.email.trim().toLowerCase();
  const telefone = lerTelefone(f.telefone);
  if (!email && !f.telefone.trim()) erros.push('contatoObrigatorio');
  if (email && (!EMAIL.test(email) || email.length > 254)) erros.push('emailInvalido');
  if (f.telefone.trim() && !telefone) erros.push('telefoneInvalido');

  if (!f.unidadeId) erros.push('unidadeObrigatoria');
  if (opcoes.escolheProfissional && !f.profissionalId) erros.push('profissionalObrigatorio');

  const menor = nascimento !== null && idade(nascimento, hoje) < MAIORIDADE;
  const responsavelNome = limpar(f.responsavelNome);
  const responsavelParentesco = limpar(f.responsavelParentesco);
  if (menor && (!responsavelNome || !responsavelParentesco)) erros.push('responsavelObrigatorio');

  if (erros.length > 0) return { valido: false, erros: [...new Set(erros)] };
  return {
    valido: true,
    dados: {
      nome,
      nomeSocial: nomeSocial || null,
      nascimento: nascimento!,
      sexo: f.sexo as SexoDasEquacoes,
      identidadeGenero: limpar(f.identidadeGenero) || null,
      telefone,
      email: email || null,
      unidadeId: f.unidadeId,
      profissionalId: opcoes.escolheProfissional ? f.profissionalId : null,
      responsavelNome: menor ? responsavelNome : null,
      responsavelParentesco: menor ? responsavelParentesco : null,
    },
  };
}

/** Nome mostrado nas telas: o nome social, quando houver (M3-01). */
export function nomeDeExibicao(aluno: { nome: string; nomeSocial: string | null }): string {
  return aluno.nomeSocial || aluno.nome;
}

export type SituacaoDoAcesso = 'liberado' | 'revogado' | 'naoLiberado' | 'menor' | 'semEmail';

/** Em que pé está o acesso do aluno ao app e se dá para liberar agora. */
export function situacaoDoAcesso(
  aluno: { nascimento: string; email: string | null; acessoAberto: boolean; jaFoiLiberado: boolean },
  hoje: string,
): SituacaoDoAcesso {
  if (aluno.acessoAberto) return 'liberado';
  if (idade(aluno.nascimento, hoje) < MAIORIDADE) return 'menor';
  if (!aluno.email) return 'semEmail';
  return aluno.jaFoiLiberado ? 'revogado' : 'naoLiberado';
}

/** Data de hoje (aaaa-mm-dd) no fuso do aparelho. */
export function hojeLocal(agora: Date = new Date()): string {
  const ano = agora.getFullYear();
  const mes = String(agora.getMonth() + 1).padStart(2, '0');
  const dia = String(agora.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

/** Academias em que a pessoa é da equipe (administra ou atende alunos). */
export function academiasDaEquipe(
  vinculos: readonly { organizacaoId: string; papel: string }[],
): { organizacaoId: string; administra: boolean }[] {
  const porAcademia = new Map<string, boolean>();
  for (const v of vinculos) {
    if (!['administrador', 'autonomo', 'profissional'].includes(v.papel)) continue;
    const administra = v.papel === 'administrador' || v.papel === 'autonomo';
    porAcademia.set(v.organizacaoId, (porAcademia.get(v.organizacaoId) ?? false) || administra);
  }
  return [...porAcademia].map(([organizacaoId, administra]) => ({ organizacaoId, administra }));
}

/** Chave do texto de erro para cada resposta da função liberar-aluno. */
export function chaveDoErroDeLiberacao(erro: string | undefined): string {
  switch (erro) {
    case 'sem_email':
      return 'liberarSemEmail';
    case 'menor_de_idade':
      return 'liberarMenor';
    case 'conta_de_outro_aluno':
      return 'liberarContaDeOutro';
    case 'sem_permissao':
    case 'sem_aluno':
      return 'liberarSemPermissao';
    case 'segundo_fator':
      return 'liberarSegundoFator';
    case 'ja_aceitou':
      return 'liberarJaAtivou';
    case 'muitos_envios':
      return 'liberarMuitosEnvios';
    default:
      return 'liberarFalha';
  }
}
