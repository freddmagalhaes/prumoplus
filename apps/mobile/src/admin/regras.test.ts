import { describe, expect, it } from 'vitest';

import { academiasAdministradas, validarUnidade } from './regras';

describe('academiasAdministradas', () => {
  it('lista as academias em que o usuário é administrador ou autônomo, sem repetir', () => {
    expect(
      academiasAdministradas([
        { organizacaoId: 'a', papel: 'administrador' },
        { organizacaoId: 'a', papel: 'profissional' },
        { organizacaoId: 'b', papel: 'autonomo' },
        { organizacaoId: 'c', papel: 'aluno' },
        { organizacaoId: 'a', papel: 'administrador' },
      ]),
    ).toEqual(['a', 'b']);
  });

  it('profissional e aluno não administram', () => {
    expect(academiasAdministradas([{ organizacaoId: 'a', papel: 'profissional' }])).toEqual([]);
  });
});

describe('validarUnidade', () => {
  const base = { nome: 'Unidade Centro', endereco: 'Rua A, 10', fusoHorario: 'America/Sao_Paulo' };

  it('aceita uma unidade completa e limpa espaços', () => {
    expect(validarUnidade({ ...base, nome: '  Unidade   Centro ', endereco: ' Rua A,  10 ' })).toEqual({
      valido: true,
      dados: { nome: 'Unidade Centro', endereco: 'Rua A, 10', fusoHorario: 'America/Sao_Paulo' },
    });
  });

  it('endereço vazio vira nulo', () => {
    expect(validarUnidade({ ...base, endereco: '   ' })).toMatchObject({ valido: true, dados: { endereco: null } });
  });

  it('nome é obrigatório', () => {
    expect(validarUnidade({ ...base, nome: '   ' })).toEqual({ valido: false, erros: { nome: 'obrigatorio' } });
  });

  it('nome e endereço têm limite de tamanho', () => {
    expect(validarUnidade({ ...base, nome: 'x'.repeat(121), endereco: 'y'.repeat(301) })).toEqual({
      valido: false,
      erros: { nome: 'longo', endereco: 'longo' },
    });
    expect(validarUnidade({ ...base, nome: 'x'.repeat(120) }).valido).toBe(true);
  });

  it('só aceita fusos horários do Brasil', () => {
    expect(validarUnidade({ ...base, fusoHorario: 'Europe/Lisbon' })).toEqual({
      valido: false,
      erros: { fusoHorario: 'invalido' },
    });
    expect(validarUnidade({ ...base, fusoHorario: 'America/Manaus' }).valido).toBe(true);
  });
});
