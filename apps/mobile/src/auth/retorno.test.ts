import { describe, expect, it } from 'vitest';

import { lerRetorno } from './retorno';

describe('lerRetorno', () => {
  it('link mágico com PKCE', () => {
    expect(lerRetorno({ code: 'abc' }, '')).toEqual({ tipo: 'codigo', codigo: 'abc' });
  });

  it('convite com token_hash', () => {
    expect(lerRetorno({ token_hash: 'h1', type: 'invite' }, '')).toEqual({ tipo: 'token', tokenHash: 'h1', otp: 'invite' });
  });

  it('tipo desconhecido não é aceito', () => {
    expect(lerRetorno({ token_hash: 'h1', type: 'signup_admin' }, '')).toEqual({ tipo: 'nenhum' });
  });

  it('modelo padrão do Supabase, com tokens no fragmento', () => {
    expect(lerRetorno({}, '#access_token=a1&refresh_token=r1&type=invite')).toEqual({
      tipo: 'sessao',
      accessToken: 'a1',
      refreshToken: 'r1',
    });
  });

  it('erro na consulta ou no fragmento', () => {
    expect(lerRetorno({ error_code: 'otp_expired' }, '')).toEqual({ tipo: 'erro', codigo: 'otp_expired' });
    expect(lerRetorno({}, '#error=access_denied&error_code=otp_expired')).toEqual({ tipo: 'erro', codigo: 'otp_expired' });
  });

  it('sem nada', () => {
    expect(lerRetorno({}, '')).toEqual({ tipo: 'nenhum' });
  });
});
