import { describe, expect, it } from 'vitest';

import { decidirReenvio, idadeEmAnos, validarPedidoDeLiberacao } from './acesso';

const ALUNO = '39500000-0000-0000-0000-000000000001';

describe('validarPedidoDeLiberacao', () => {
  it('aceita o id do aluno e o pedido de reenvio', () => {
    expect(validarPedidoDeLiberacao({ alunoId: ALUNO })).toEqual({ valido: true, pedido: { alunoId: ALUNO, reenviar: false } });
    expect(validarPedidoDeLiberacao({ alunoId: ALUNO, reenviar: true })).toMatchObject({ pedido: { reenviar: true } });
  });

  it('só trata como reenvio o valor true', () => {
    expect(validarPedidoDeLiberacao({ alunoId: ALUNO, reenviar: 'sim' })).toMatchObject({ pedido: { reenviar: false } });
  });

  it('recusa id ausente ou que não é UUID', () => {
    for (const entrada of [null, {}, { alunoId: 'abc' }, { alunoId: 42 }, `{"alunoId":"${ALUNO}"}`]) {
      expect(validarPedidoDeLiberacao(entrada)).toEqual({ valido: false, erros: ['aluno_invalido'] });
    }
  });
});

describe('decidirReenvio', () => {
  it('sem conta', () => {
    expect(decidirReenvio(null)).toBe('sem_conta');
  });
  it('conta não confirmada recebe o convite de novo', () => {
    expect(decidirReenvio({ email_confirmed_at: null, user_metadata: { senha_definida: false } })).toBe('convite');
  });
  it('convite aberto sem senha criada recebe link de acesso', () => {
    expect(decidirReenvio({ email_confirmed_at: '2026-12-10T12:00:00Z', user_metadata: { senha_definida: false } })).toBe('link');
  });
  it('senha já criada (ou conta antiga sem o marcador) não recebe nada', () => {
    expect(decidirReenvio({ email_confirmed_at: '2026-12-10T12:00:00Z', user_metadata: { senha_definida: true } })).toBe('ja_aceitou');
    expect(decidirReenvio({ email_confirmed_at: '2026-12-10T12:00:00Z', user_metadata: {} })).toBe('ja_aceitou');
  });
});

describe('idadeEmAnos', () => {
  it('conta só anos completos', () => {
    expect(idadeEmAnos('2008-12-11', '2026-12-11')).toBe(18);
    expect(idadeEmAnos('2008-12-12', '2026-12-11')).toBe(17);
    expect(idadeEmAnos('2008-11-30', '2026-12-11')).toBe(18);
    expect(idadeEmAnos('2009-01-01', '2026-12-11')).toBe(17);
  });
  it('nascido em 29/02 completa anos em 01/03 nos anos não bissextos', () => {
    expect(idadeEmAnos('2008-02-29', '2026-02-28')).toBe(17);
    expect(idadeEmAnos('2008-02-29', '2026-03-01')).toBe(18);
  });
});
