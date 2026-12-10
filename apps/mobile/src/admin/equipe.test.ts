import { describe, expect, it } from 'vitest';

import { agruparEquipe, chaveDoErroDeConvite, type LinhaDePapel } from './equipe';

const linha = (parcial: Partial<LinhaDePapel>): LinhaDePapel => ({
  id: Math.random().toString(),
  usuarioId: 'u1',
  nome: 'Ana',
  email: 'ana@x.co',
  papel: 'profissional',
  ativo: true,
  unidade: null,
  ...parcial,
});

describe('agruparEquipe', () => {
  it('junta papéis e unidades da mesma pessoa', () => {
    const [ana] = agruparEquipe(
      [
        linha({ unidade: 'Centro' }),
        linha({ unidade: 'Bairro' }),
        linha({ papel: 'administrador' }),
      ],
      new Map([['u1', '123/G-SP']]),
    );
    expect(ana).toMatchObject({ papeis: ['profissional', 'administrador'], unidades: ['Bairro', 'Centro'], cref: '123/G-SP', ativo: true, aguardandoCref: false });
  });

  it('deixa alunos de fora e marca profissional sem CREF', () => {
    const membros = agruparEquipe([linha({}), linha({ usuarioId: 'u2', nome: 'Bia', papel: 'aluno' })], new Map());
    expect(membros).toHaveLength(1);
    expect(membros[0]?.aguardandoCref).toBe(true);
  });

  it('pessoa só com papéis desativados fica inativa e vai para o fim', () => {
    const membros = agruparEquipe(
      [linha({ usuarioId: 'u1', nome: 'Ana', ativo: false }), linha({ usuarioId: 'u2', nome: 'Zé', papel: 'administrador' })],
      new Map(),
    );
    expect(membros.map((m) => [m.nome, m.ativo])).toEqual([
      ['Zé', true],
      ['Ana', false],
    ]);
    expect(membros[1]?.papeis).toEqual([]);
  });
});

describe('chaveDoErroDeConvite', () => {
  it('traduz cada erro da função', () => {
    expect(chaveDoErroDeConvite('pedido_invalido', ['email_invalido'])).toBe('conviteEmailInvalido');
    expect(chaveDoErroDeConvite('segundo_fator')).toBe('conviteSessao');
    expect(chaveDoErroDeConvite('nao_administra')).toBe('conviteSemPermissao');
    expect(chaveDoErroDeConvite('muitos_envios')).toBe('conviteMuitosEnvios');
    expect(chaveDoErroDeConvite('ja_aceitou')).toBe('conviteJaAceito');
    expect(chaveDoErroDeConvite('sem_convite')).toBe('conviteSemConvite');
    expect(chaveDoErroDeConvite(undefined)).toBe('conviteFalha');
  });
});
