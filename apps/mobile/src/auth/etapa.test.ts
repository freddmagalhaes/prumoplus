import { describe, expect, it } from 'vitest';

import {
  codigoTotpCompleto,
  etapaDoAcesso,
  limparCodigoTotp,
  precisaSegundoFator,
  rotaDaEtapa,
  type EstadoDoAcesso,
} from './etapa';

const base: EstadoDoAcesso = {
  carregando: false,
  temSessao: true,
  papeis: [],
  nivelAtual: 'aal1',
  nivelPossivel: 'aal1',
};

describe('etapaDoAcesso', () => {
  it('espera enquanto a sessão carrega', () => {
    expect(etapaDoAcesso({ ...base, carregando: true })).toBe('carregando');
  });

  it('sem sessão vai para a tela de entrada', () => {
    expect(etapaDoAcesso({ ...base, temSessao: false, nivelAtual: null, nivelPossivel: null })).toBe('entrar');
  });

  it.each(['administrador', 'profissional', 'autonomo'])(
    '%s sem TOTP precisa configurar o segundo fator',
    (papel) => {
      expect(etapaDoAcesso({ ...base, papeis: [papel] })).toBe('configurar-segundo-fator');
    },
  );

  it('equipe com TOTP verificado e sessão aal1 confirma o código', () => {
    expect(etapaDoAcesso({ ...base, papeis: ['profissional'], nivelPossivel: 'aal2' })).toBe(
      'confirmar-segundo-fator',
    );
  });

  it('equipe com sessão aal2 está liberada', () => {
    expect(
      etapaDoAcesso({ ...base, papeis: ['administrador'], nivelAtual: 'aal2', nivelPossivel: 'aal2' }),
    ).toBe('liberado');
  });

  it('aluno sem TOTP entra direto', () => {
    expect(etapaDoAcesso({ ...base, papeis: ['aluno'] })).toBe('liberado');
  });

  it('aluno que ativou o TOTP confirma o código', () => {
    expect(etapaDoAcesso({ ...base, papeis: ['aluno'], nivelPossivel: 'aal2' })).toBe('confirmar-segundo-fator');
  });

  it('quem é aluno e profissional segue a regra da equipe', () => {
    expect(etapaDoAcesso({ ...base, papeis: ['aluno', 'profissional'] })).toBe('configurar-segundo-fator');
  });

  it('conta sem papel entra e vê o aviso de acesso não liberado', () => {
    expect(etapaDoAcesso({ ...base, papeis: [] })).toBe('liberado');
  });
});

describe('etapas do convite', () => {
  it('conta convidada define a senha antes de tudo', () => {
    expect(etapaDoAcesso({ ...base, papeis: ['profissional'], senhaPendente: true })).toBe('definir-senha');
  });

  it('depois da senha, o profissional sem TOTP configura o segundo fator', () => {
    expect(etapaDoAcesso({ ...base, papeis: ['profissional'], crefPendente: true })).toBe('configurar-segundo-fator');
  });

  it('com segundo fator, o profissional sem CREF completa o cadastro', () => {
    expect(
      etapaDoAcesso({ ...base, papeis: ['profissional'], nivelAtual: 'aal2', nivelPossivel: 'aal2', crefPendente: true }),
    ).toBe('completar-cadastro');
  });

  it('com CREF, está liberado', () => {
    expect(
      etapaDoAcesso({ ...base, papeis: ['profissional'], nivelAtual: 'aal2', nivelPossivel: 'aal2', crefPendente: false }),
    ).toBe('liberado');
  });

  it('rotas das novas etapas', () => {
    expect(rotaDaEtapa('definir-senha')).toBe('/conta/senha');
    expect(rotaDaEtapa('completar-cadastro')).toBe('/conta/cref');
  });
});

describe('precisaSegundoFator', () => {
  it('só para papéis da equipe', () => {
    expect(precisaSegundoFator(['aluno', 'responsavel'])).toBe(false);
    expect(precisaSegundoFator(['responsavel', 'autonomo'])).toBe(true);
  });
});

describe('rotaDaEtapa', () => {
  it('leva cada etapa à sua tela', () => {
    expect(rotaDaEtapa('entrar')).toBe('/entrar');
    expect(rotaDaEtapa('configurar-segundo-fator')).toBe('/segundo-fator/configurar');
    expect(rotaDaEtapa('confirmar-segundo-fator')).toBe('/segundo-fator/codigo');
    expect(rotaDaEtapa('liberado')).toBe('/');
  });
});

describe('código TOTP', () => {
  it('remove espaços e outros caracteres e limita a 6 dígitos', () => {
    expect(limparCodigoTotp('123 456')).toBe('123456');
    expect(limparCodigoTotp('12a3-4567')).toBe('123456');
  });

  it('só aceita exatamente 6 dígitos', () => {
    expect(codigoTotpCompleto('123456')).toBe(true);
    expect(codigoTotpCompleto('12345')).toBe(false);
    expect(codigoTotpCompleto('12345a')).toBe(false);
  });
});
