// Peças comuns das funções do servidor (Deno): chaves, CORS e clientes do Supabase.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

export const URL_SUPABASE = Deno.env.get('SUPABASE_URL')!;
export const CHAVE_PUBLICA = chave('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY');
export const CHAVE_SECRETA = chave('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY');
export const URL_DO_APP = Deno.env.get('PRUMOPLUS_APP_URL') ?? 'https://app.prumoplus.com.br';
const ORIGENS = (Deno.env.get('PRUMOPLUS_ORIGENS') ?? URL_DO_APP).split(',').map((o) => o.trim());

function chave(nova: string, antiga: string): string {
  const json = Deno.env.get(nova);
  if (json) return JSON.parse(json).default;
  return Deno.env.get(antiga)!;
}

function cabecalhos(req: Request): Record<string, string> {
  const origem = req.headers.get('Origin') ?? '';
  // Navegador: só as origens do app. Celular não manda Origin.
  const permitida = ORIGENS.includes(origem) || /^https:\/\/prumoplus-mobile-[a-z0-9-]+\.vercel\.app$/.test(origem);
  return {
    'Access-Control-Allow-Origin': permitida ? origem : URL_DO_APP,
    'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
    'Content-Type': 'application/json',
  };
}

export function resposta(req: Request, status: number, corpo: unknown): Response {
  return new Response(JSON.stringify(corpo), { status, headers: cabecalhos(req) });
}

export function preflight(req: Request): Response {
  return new Response(null, { status: 204, headers: cabecalhos(req) });
}

const SEM_SESSAO_GUARDADA = { persistSession: false, autoRefreshToken: false };

/** Cliente que age como o usuário do token: RLS e auditoria valem com o autor real. */
export function clienteDoUsuario(token: string): SupabaseClient {
  return createClient(URL_SUPABASE, CHAVE_PUBLICA, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: SEM_SESSAO_GUARDADA,
  });
}

/** Cliente com a chave secreta: só para criar contas e enviar convites. */
export function clienteAdministrativo(): SupabaseClient {
  return createClient(URL_SUPABASE, CHAVE_SECRETA, { auth: SEM_SESSAO_GUARDADA });
}

/** Cliente público sem sessão: envia o link de acesso por e-mail (OTP). */
export function clientePublico(): SupabaseClient {
  return createClient(URL_SUPABASE, CHAVE_PUBLICA, { auth: SEM_SESSAO_GUARDADA });
}

/**
 * Confere o token (chaves assimétricas, getClaims) e exige segundo fator (aal2).
 * Devolve o id do usuário ou a resposta de erro pronta.
 */
export async function conferirSessaoDaEquipe(
  req: Request,
): Promise<{ ok: true; token: string; usuarioId: string; cliente: SupabaseClient } | { ok: false; resposta: Response }> {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return { ok: false, resposta: resposta(req, 401, { erro: 'sem_sessao' }) };
  const cliente = clienteDoUsuario(token);
  const { data, error } = await cliente.auth.getClaims(token);
  if (error || !data?.claims?.sub) return { ok: false, resposta: resposta(req, 401, { erro: 'sessao_invalida' }) };
  if (data.claims.aal !== 'aal2') return { ok: false, resposta: resposta(req, 403, { erro: 'segundo_fator' }) };
  return { ok: true, token, usuarioId: data.claims.sub, cliente };
}

/** Resposta para falha ao enviar e-mail (limite de envios do Supabase = 429). */
export function falhaNoEnvio(req: Request, error: unknown): Response {
  const limite = (error as { status?: number } | null)?.status === 429;
  return resposta(req, limite ? 429 : 502, { erro: limite ? 'muitos_envios' : 'falha_no_convite' });
}

/** Link de acesso por e-mail para quem abriu o convite e não criou a senha. */
export async function enviarLinkDeAcesso(email: string): Promise<{ error: unknown }> {
  const { error } = await clientePublico().auth.signInWithOtp({
    email,
    options: { shouldCreateUser: false, emailRedirectTo: `${URL_DO_APP}/auth/retorno` },
  });
  return { error };
}
