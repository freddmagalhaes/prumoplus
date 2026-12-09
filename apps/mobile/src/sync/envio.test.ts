import { describe, expect, it } from 'vitest';

import { erroDefinitivo, gravacaoDaOperacao, OperacaoNaoPermitida } from './envio';

describe('gravacaoDaOperacao', () => {
  it('PUT grava a linha inteira com o id', () => {
    expect(
      gravacaoDaOperacao({ op: 'PUT', table: 'sincronizacao_teste', id: 'a1', opData: { texto: 'oi' } }),
    ).toEqual({ tipo: 'gravar', tabela: 'sincronizacao_teste', linha: { texto: 'oi', id: 'a1' } });
  });

  it('o id da operação prevalece sobre um id nos dados', () => {
    const gravacao = gravacaoDaOperacao({
      op: 'PUT',
      table: 'sincronizacao_teste',
      id: 'certo',
      opData: { id: 'outro', texto: 'oi' },
    });
    expect(gravacao).toMatchObject({ linha: { id: 'certo' } });
  });

  it('PATCH altera só os campos mudados', () => {
    expect(
      gravacaoDaOperacao({ op: 'PATCH', table: 'sincronizacao_teste', id: 'a1', opData: { texto: 'novo' } }),
    ).toEqual({ tipo: 'alterar', tabela: 'sincronizacao_teste', id: 'a1', campos: { texto: 'novo' } });
  });

  it('DELETE apaga pelo id', () => {
    expect(gravacaoDaOperacao({ op: 'DELETE', table: 'sincronizacao_teste', id: 'a1' })).toEqual({
      tipo: 'apagar',
      tabela: 'sincronizacao_teste',
      id: 'a1',
    });
  });

  it('recusa tabela fora da lista', () => {
    expect(() => gravacaoDaOperacao({ op: 'PUT', table: 'aluno', id: 'a1', opData: {} })).toThrow(
      OperacaoNaoPermitida,
    );
  });

  it('recusa operação desconhecida', () => {
    expect(() => gravacaoDaOperacao({ op: 'MERGE', table: 'sincronizacao_teste', id: 'a1' })).toThrow(
      OperacaoNaoPermitida,
    );
  });
});

describe('erroDefinitivo', () => {
  it.each(['22001', '23505', '23514', '42501'])('código %s não adianta repetir', (code) => {
    expect(erroDefinitivo({ code })).toBe(true);
  });

  it.each(['08006', '57014', '53300', 'PGRST301', ''])('código "%s" é tentado de novo', (code) => {
    expect(erroDefinitivo({ code })).toBe(false);
  });

  it('erro de rede é tentado de novo', () => {
    expect(erroDefinitivo(new TypeError('Network request failed'))).toBe(false);
  });

  it('operação não permitida não é repetida', () => {
    expect(erroDefinitivo(new OperacaoNaoPermitida('x'))).toBe(true);
  });
});
