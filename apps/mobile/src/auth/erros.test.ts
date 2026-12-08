import { describe, expect, it } from 'vitest';

import { textos } from '@/i18n';

import { mensagemDeErro } from './erros';

describe('mensagemDeErro', () => {
  it('traduz códigos conhecidos do Supabase Auth', () => {
    expect(mensagemDeErro({ code: 'invalid_credentials' })).toBe(textos.erros.credenciaisInvalidas);
    expect(mensagemDeErro({ code: 'mfa_verification_failed' })).toBe(textos.erros.codigoInvalido);
    expect(mensagemDeErro({ code: 'otp_expired' })).toBe(textos.erros.linkExpirado);
  });

  it('usa a mensagem genérica para o resto', () => {
    expect(mensagemDeErro({ code: 'algo_novo' })).toBe(textos.erros.generico);
    expect(mensagemDeErro(new Error('falha de rede'))).toBe(textos.erros.generico);
    expect(mensagemDeErro(null)).toBe(textos.erros.generico);
  });
});
