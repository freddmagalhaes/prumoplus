// Traduz os códigos de erro do Supabase Auth para mensagens em português.
// Códigos: https://supabase.com/docs/guides/auth/debugging/error-codes
import { textos } from '@/i18n';

const MENSAGENS: Record<string, keyof typeof textos.erros> = {
  invalid_credentials: 'credenciaisInvalidas',
  email_not_confirmed: 'emailNaoConfirmado',
  otp_expired: 'linkExpirado',
  otp_disabled: 'contaNaoLiberada',
  user_not_found: 'contaNaoLiberada',
  signup_disabled: 'contaNaoLiberada',
  over_email_send_rate_limit: 'muitosEnvios',
  over_request_rate_limit: 'muitasTentativas',
  mfa_verification_failed: 'codigoInvalido',
  mfa_challenge_expired: 'codigoExpirado',
  mfa_factor_not_found: 'fatorNaoEncontrado',
  flow_state_not_found: 'linkOutroAparelho',
  flow_state_expired: 'linkExpirado',
  bad_code_verifier: 'linkOutroAparelho',
  // Postgres (gravações nas tabelas)
  '42501': 'semPermissao',
  '23514': 'dadoInvalido',
  '23502': 'dadoInvalido',
  '22001': 'dadoInvalido',
  PP001: 'profissionalComAlunos',
  PP002: 'semProfissional',
  PP003: 'menorSemResponsavel',
};

export function mensagemDeErro(erro: unknown): string {
  const codigo =
    typeof erro === 'object' && erro !== null && 'code' in erro && typeof erro.code === 'string'
      ? erro.code
      : undefined;
  const chave = codigo ? MENSAGENS[codigo] : undefined;
  return chave ? textos.erros[chave] : textos.erros.generico;
}
