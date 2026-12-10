// Convida um membro da equipe para a academia (M1-03).
//
// Só o servidor cria contas no Supabase Auth, por isso esta função existe.
// Todo o resto vale como se o próprio administrador fizesse:
// - o token do usuário é conferido (getClaims, chaves assimétricas) e precisa
//   ter segundo fator (aal2);
// - quem administra é conferido com o token do usuário (RLS);
// - os papéis são gravados com o token do usuário, então as regras de acesso
//   e a auditoria do banco valem com o autor real.
// A chave secreta só é usada para criar a conta e enviar o e-mail de convite.
import { createClient } from 'npm:@supabase/supabase-js@2';

import { papeisDoConvite, validarPedido } from '../_compartilhado/convite.ts';

const URL_SUPABASE = Deno.env.get('SUPABASE_URL')!;
const CHAVE_PUBLICA = chave('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY');
const CHAVE_SECRETA = chave('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY');
const URL_DO_APP = Deno.env.get('PRUMOPLUS_APP_URL') ?? 'https://app.prumoplus.com.br';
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

function resposta(req: Request, status: number, corpo: unknown): Response {
  return new Response(JSON.stringify(corpo), { status, headers: cabecalhos(req) });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cabecalhos(req) });
  if (req.method !== 'POST') return resposta(req, 405, { erro: 'metodo' });

  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return resposta(req, 401, { erro: 'sem_sessao' });

  const comoUsuario = createClient(URL_SUPABASE, CHAVE_PUBLICA, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: verificado, error: erroToken } = await comoUsuario.auth.getClaims(token);
  if (erroToken || !verificado?.claims?.sub) return resposta(req, 401, { erro: 'sessao_invalida' });
  if (verificado.claims.aal !== 'aal2') return resposta(req, 403, { erro: 'segundo_fator' });

  let corpo: unknown;
  try {
    corpo = await req.json();
  } catch {
    return resposta(req, 400, { erro: 'pedido_invalido', detalhes: ['json'] });
  }
  const validado = validarPedido(corpo);
  if (!validado.valido) return resposta(req, 400, { erro: 'pedido_invalido', detalhes: validado.erros });
  const pedido = validado.pedido;

  // Quem chama administra a academia? (com o token dele; RLS e aal2 valem)
  const { data: papeisDoAutor, error: erroPapel } = await comoUsuario
    .from('papel_usuario')
    .select('id')
    .eq('usuario_id', verificado.claims.sub)
    .eq('organizacao_id', pedido.organizacaoId)
    .eq('ativo', true)
    .in('papel', ['administrador', 'autonomo']);
  if (erroPapel) return resposta(req, 500, { erro: 'falha' });
  if (!papeisDoAutor || papeisDoAutor.length === 0) return resposta(req, 403, { erro: 'nao_administra' });

  // As unidades escolhidas são desta academia?
  if (pedido.unidades.length > 0) {
    const { data: unidades, error } = await comoUsuario
      .from('unidade')
      .select('id')
      .eq('organizacao_id', pedido.organizacaoId)
      .in('id', pedido.unidades);
    if (error) return resposta(req, 500, { erro: 'falha' });
    if ((unidades ?? []).length !== pedido.unidades.length) {
      return resposta(req, 400, { erro: 'pedido_invalido', detalhes: ['unidade_invalida'] });
    }
  }

  const admin = createClient(URL_SUPABASE, CHAVE_SECRETA, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Conta já existe? (o cadastro em public.usuario acompanha o e-mail do Auth)
  const { data: existente, error: erroBusca } = await admin
    .from('usuario')
    .select('id')
    .eq('email', pedido.email)
    .maybeSingle();
  if (erroBusca) return resposta(req, 500, { erro: 'falha' });

  const enviarConvite = () =>
    admin.auth.admin.inviteUserByEmail(pedido.email, {
      // No reenvio, o nome já está na conta e não é sobrescrito.
      data: pedido.apenasReenviar ? { senha_definida: false } : { nome: pedido.nome, senha_definida: false },
      redirectTo: `${URL_DO_APP}/auth/retorno`,
    });
  const falhaNoEnvio = (error: unknown) => {
    const limite = (error as { status?: number } | null)?.status === 429;
    return resposta(req, limite ? 429 : 502, { erro: limite ? 'muitos_envios' : 'falha_no_convite' });
  };

  let usuarioId = existente?.id as string | undefined;

  // Reenvio: só para quem já é da equipe desta academia e nunca aceitou o convite.
  if (pedido.apenasReenviar) {
    if (!usuarioId) return resposta(req, 404, { erro: 'sem_convite' });
    const { data: papeis } = await comoUsuario
      .from('papel_usuario')
      .select('id')
      .eq('usuario_id', usuarioId)
      .eq('organizacao_id', pedido.organizacaoId)
      .in('papel', ['administrador', 'profissional', 'autonomo']);
    if (!papeis || papeis.length === 0) return resposta(req, 404, { erro: 'sem_convite' });
    const { data: conta } = await admin.auth.admin.getUserById(usuarioId);
    if (!conta.user) return resposta(req, 404, { erro: 'sem_convite' });

    if (!conta.user.email_confirmed_at) {
      // Conta ainda não confirmada: o Supabase reenvia o convite.
      const { error } = await enviarConvite();
      if (error) return falhaNoEnvio(error);
    } else if (conta.user.user_metadata?.senha_definida === false) {
      // O link do convite foi aberto (e-mail confirmado), mas a senha nunca foi
      // criada: manda um link de acesso; o app leva direto para "Crie sua senha".
      const semSessao = createClient(URL_SUPABASE, CHAVE_PUBLICA, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { error } = await semSessao.auth.signInWithOtp({
        email: pedido.email,
        options: { shouldCreateUser: false, emailRedirectTo: `${URL_DO_APP}/auth/retorno` },
      });
      if (error) return falhaNoEnvio(error);
    } else {
      return resposta(req, 409, { erro: 'ja_aceitou' });
    }
    return resposta(req, 200, { usuarioId, convidado: true, reenviado: true, papeisCriados: 0 });
  }

  let convidado = false;
  if (!usuarioId) {
    const { data, error } = await enviarConvite();
    if (error || !data.user) return falhaNoEnvio(error);
    usuarioId = data.user.id;
    convidado = true;
  }

  // Papéis gravados como o administrador (RLS e auditoria com o autor real).
  let criados = 0;
  for (const linha of papeisDoConvite(pedido, usuarioId)) {
    const { error } = await comoUsuario.from('papel_usuario').insert(linha);
    if (!error) criados += 1;
    else if (error.code !== '23505') return resposta(req, 403, { erro: 'papel_recusado', codigo: error.code });
  }

  return resposta(req, 200, { usuarioId, convidado, papeisCriados: criados });
});
