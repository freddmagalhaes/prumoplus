import { describe, expect, it } from 'vitest';

import { papeisDoConvite, validarPedido } from './convite';

const ORG = '09000000-0000-0000-0000-00000000000a';
const UNI = '19000000-0000-0000-0000-00000000000a';
const UNI2 = '19000000-0000-0000-0000-00000000000b';

describe('validarPedido', () => {
  const base = { organizacaoId: ORG, email: 'Prof@Exemplo.com ', nome: ' Ana   Souza ', papel: 'profissional', unidades: [UNI] };

  it('normaliza e-mail (minúsculas) e nome (espaços)', () => {
    expect(validarPedido(base)).toEqual({
      valido: true,
      pedido: {
        organizacaoId: ORG,
        email: 'prof@exemplo.com',
        nome: 'Ana Souza',
        papel: 'profissional',
        unidades: [UNI],
        apenasReenviar: false,
      },
    });
  });

  it('remove unidades repetidas e aceita nenhuma unidade', () => {
    expect(validarPedido({ ...base, unidades: [UNI, UNI, UNI2] })).toMatchObject({ pedido: { unidades: [UNI, UNI2] } });
    expect(validarPedido({ ...base, unidades: undefined })).toMatchObject({ valido: true, pedido: { unidades: [] } });
  });

  it('recusa papel fora do convite (aluno, autônomo)', () => {
    expect(validarPedido({ ...base, papel: 'aluno' })).toEqual({ valido: false, erros: ['papel_invalido'] });
    expect(validarPedido({ ...base, papel: 'autonomo' })).toEqual({ valido: false, erros: ['papel_invalido'] });
  });

  it('acumula todos os erros', () => {
    expect(validarPedido({ organizacaoId: 'x', email: 'sem-arroba', nome: ' ', papel: 'x', unidades: ['y'] })).toEqual({
      valido: false,
      erros: ['organizacao_invalida', 'email_invalido', 'nome_obrigatorio', 'papel_invalido', 'unidade_invalida'],
    });
  });

  it('reenvio só precisa da academia e do e-mail', () => {
    expect(validarPedido({ organizacaoId: ORG, email: 'a@b.co', apenasReenviar: true })).toEqual({
      valido: true,
      pedido: { organizacaoId: ORG, email: 'a@b.co', nome: '', papel: 'profissional', unidades: [], apenasReenviar: true },
    });
    expect(validarPedido({ organizacaoId: ORG, email: 'x', apenasReenviar: true })).toEqual({
      valido: false,
      erros: ['email_invalido'],
    });
  });

  it('só true conta como reenvio', () => {
    expect(validarPedido({ ...base, apenasReenviar: 'sim' })).toMatchObject({ pedido: { apenasReenviar: false } });
  });

  it('nome longo e entrada que não é objeto', () => {
    expect(validarPedido({ ...base, nome: 'x'.repeat(121) })).toEqual({ valido: false, erros: ['nome_longo'] });
    expect(validarPedido(null)).toMatchObject({ valido: false });
  });
});

describe('papeisDoConvite', () => {
  const pedido = {
    organizacaoId: ORG,
    email: 'a@b.co',
    nome: 'A',
    papel: 'profissional' as const,
    unidades: [UNI, UNI2],
    apenasReenviar: false,
  };

  it('uma linha por unidade', () => {
    expect(papeisDoConvite(pedido, 'u1').map((p) => p.unidade_id)).toEqual([UNI, UNI2]);
  });

  it('sem unidade escolhida, uma linha para a academia toda', () => {
    expect(papeisDoConvite({ ...pedido, unidades: [] }, 'u1')).toEqual([
      { organizacao_id: ORG, usuario_id: 'u1', papel: 'profissional', unidade_id: null },
    ]);
  });
});
