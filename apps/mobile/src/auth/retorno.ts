// Como o link do e-mail volta para o app. Sem React Native, para vitest.
//
// - code: link mágico com PKCE (pedido neste aparelho);
// - token_hash + type: convite e outros e-mails com o modelo do CONTRIBUTING;
// - #access_token + refresh_token: modelo padrão do Supabase (tokens no fragmento).

export type RetornoDoLink =
  | { tipo: 'codigo'; codigo: string }
  | { tipo: 'token'; tokenHash: string; otp: 'invite' | 'magiclink' | 'email' | 'recovery' }
  | { tipo: 'sessao'; accessToken: string; refreshToken: string }
  | { tipo: 'erro'; codigo: string }
  | { tipo: 'nenhum' };

const TIPOS_OTP = ['invite', 'magiclink', 'email', 'recovery'] as const;

export function lerRetorno(query: Record<string, string | undefined>, fragmento: string): RetornoDoLink {
  const doFragmento = new URLSearchParams(fragmento.replace(/^#/, ''));
  const erro = query.error_code ?? doFragmento.get('error_code');
  if (erro) return { tipo: 'erro', codigo: erro };
  if (query.code) return { tipo: 'codigo', codigo: query.code };
  if (query.token_hash && (TIPOS_OTP as readonly string[]).includes(query.type ?? '')) {
    return { tipo: 'token', tokenHash: query.token_hash, otp: query.type as (typeof TIPOS_OTP)[number] };
  }
  const accessToken = doFragmento.get('access_token');
  const refreshToken = doFragmento.get('refresh_token');
  if (accessToken && refreshToken) return { tipo: 'sessao', accessToken, refreshToken };
  return { tipo: 'nenhum' };
}
