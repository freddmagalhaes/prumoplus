import { describe, expect, it } from 'vitest';

import { academiasSemCref, conferirCref, conferirSenha } from './cadastro';

describe('academiasSemCref', () => {
  it('lista academias de profissional ou autônomo sem cadastro, sem repetir', () => {
    expect(
      academiasSemCref(
        [
          { organizacaoId: 'a', papel: 'profissional' },
          { organizacaoId: 'a', papel: 'profissional' },
          { organizacaoId: 'b', papel: 'autonomo' },
          { organizacaoId: 'c', papel: 'administrador' },
          { organizacaoId: 'd', papel: 'profissional' },
        ],
        ['d'],
      ),
    ).toEqual(['a', 'b']);
  });

  it('administrador e aluno não precisam de CREF', () => {
    expect(academiasSemCref([{ organizacaoId: 'a', papel: 'administrador' }, { organizacaoId: 'a', papel: 'aluno' }], [])).toEqual([]);
  });
});

describe('conferirSenha', () => {
  it('exige 10 caracteres e as duas iguais', () => {
    expect(conferirSenha('curta', 'curta')).toBe('curta');
    expect(conferirSenha('senha-boa-1', 'senha-boa-2')).toBe('diferentes');
    expect(conferirSenha('senha-boa-1', 'senha-boa-1')).toBeNull();
  });

  it('recusa mais de 72 bytes', () => {
    const longa = 'á'.repeat(40);
    expect(conferirSenha(longa, longa)).toBe('longa');
  });
});

describe('conferirCref', () => {
  it('limpa espaços e põe a região em maiúsculas', () => {
    expect(conferirCref(' 012 345 ', ' g/sp ')).toEqual({ cref: { numero: '012345', regiao: 'G/SP' } });
  });

  it('número só com dígitos e região com tamanho razoável', () => {
    expect(conferirCref('12a45', 'G/SP')).toEqual({ erro: 'numero' });
    expect(conferirCref('', 'G/SP')).toEqual({ erro: 'numero' });
    expect(conferirCref('12345', 'S')).toEqual({ erro: 'regiao' });
  });
});
