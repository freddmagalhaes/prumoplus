// Escolha de tema do usuário: claro, escuro ou igual ao aparelho.
// Sem React Native, para ser testado com vitest.

export type EscolhaDeTema = 'sistema' | 'claro' | 'escuro';
export type Esquema = 'light' | 'dark';

export const ESCOLHA_PADRAO: EscolhaDeTema = 'sistema';

export function escolhaValida(valor: unknown): EscolhaDeTema {
  return valor === 'claro' || valor === 'escuro' || valor === 'sistema' ? valor : ESCOLHA_PADRAO;
}

/** Esquema que a tela usa. Sem informação do aparelho, o claro. */
export function esquemaEfetivo(escolha: EscolhaDeTema, doAparelho: string | null | undefined): Esquema {
  if (escolha === 'claro') return 'light';
  if (escolha === 'escuro') return 'dark';
  return doAparelho === 'dark' ? 'dark' : 'light';
}
