// Regras da área de administração da academia (M1-02), sem React Native,
// para serem testadas com vitest. O banco confere de novo (RLS e restrições).

import type { VinculoDePapel } from '@/auth/ProvedorDeAcesso';

/** Papéis que administram uma academia: o administrador e o autônomo (M1-04). */
export const PAPEIS_QUE_ADMINISTRAM = ['administrador', 'autonomo'] as const;

export function academiasAdministradas(vinculos: readonly VinculoDePapel[]): string[] {
  const ids = vinculos
    .filter((v) => (PAPEIS_QUE_ADMINISTRAM as readonly string[]).includes(v.papel))
    .map((v) => v.organizacaoId);
  return [...new Set(ids)];
}

/** Fusos horários do Brasil (IANA), usados na agenda de cada unidade. */
export const FUSOS_DO_BRASIL = [
  { valor: 'America/Sao_Paulo', rotulo: 'Brasília (SP, RJ, MG, Sul, GO, DF…)' },
  { valor: 'America/Bahia', rotulo: 'Bahia' },
  { valor: 'America/Fortaleza', rotulo: 'Ceará, Piauí, Maranhão, Rio Grande do Norte, Paraíba' },
  { valor: 'America/Recife', rotulo: 'Pernambuco' },
  { valor: 'America/Maceio', rotulo: 'Alagoas e Sergipe' },
  { valor: 'America/Belem', rotulo: 'Pará (leste) e Amapá' },
  { valor: 'America/Santarem', rotulo: 'Pará (oeste)' },
  { valor: 'America/Araguaina', rotulo: 'Tocantins' },
  { valor: 'America/Noronha', rotulo: 'Fernando de Noronha' },
  { valor: 'America/Cuiaba', rotulo: 'Mato Grosso' },
  { valor: 'America/Campo_Grande', rotulo: 'Mato Grosso do Sul' },
  { valor: 'America/Manaus', rotulo: 'Amazonas (maior parte)' },
  { valor: 'America/Porto_Velho', rotulo: 'Rondônia' },
  { valor: 'America/Boa_Vista', rotulo: 'Roraima' },
  { valor: 'America/Rio_Branco', rotulo: 'Acre' },
  { valor: 'America/Eirunepe', rotulo: 'Amazonas (oeste)' },
] as const;

export const LIMITE_NOME_UNIDADE = 120;
export const LIMITE_ENDERECO = 300;

export interface DadosDaUnidade {
  nome: string;
  endereco: string | null;
  fusoHorario: string;
}

export type ErrosDaUnidade = Partial<Record<keyof DadosDaUnidade, 'obrigatorio' | 'longo' | 'invalido'>>;

export type ResultadoDaValidacao =
  | { valido: true; dados: DadosDaUnidade }
  | { valido: false; erros: ErrosDaUnidade };

/** Limpa espaços e confere os campos da unidade antes de gravar. */
export function validarUnidade(entrada: { nome: string; endereco: string; fusoHorario: string }): ResultadoDaValidacao {
  const nome = entrada.nome.trim().replace(/\s+/g, ' ');
  const endereco = entrada.endereco.trim().replace(/\s+/g, ' ');
  const erros: ErrosDaUnidade = {};

  if (!nome) erros.nome = 'obrigatorio';
  else if (nome.length > LIMITE_NOME_UNIDADE) erros.nome = 'longo';
  if (endereco.length > LIMITE_ENDERECO) erros.endereco = 'longo';
  if (!FUSOS_DO_BRASIL.some((fuso) => fuso.valor === entrada.fusoHorario)) erros.fusoHorario = 'invalido';

  if (Object.keys(erros).length > 0) return { valido: false, erros };
  return { valido: true, dados: { nome, endereco: endereco || null, fusoHorario: entrada.fusoHorario } };
}
