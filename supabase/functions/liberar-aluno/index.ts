// Libera o acesso de um aluno ao app (M1-09), ou reenvia o link de acesso.
//
// Só o servidor cria contas no Supabase Auth, por isso esta função existe.
// Todo o resto vale como se a própria pessoa da equipe fizesse:
// - o token é conferido (getClaims) e precisa ter segundo fator (aal2);
// - o aluno é lido com o token de quem chama: só quem administra a academia ou
//   o profissional que atende o aluno o enxerga (RLS);
// - a liberação é gravada pela função do banco liberar_acesso_do_aluno, chamada
//   com o token de quem chama, que confere de novo a permissão, a idade e a conta,
//   e deixa registrado quem liberou.
// A chave secreta só é usada para achar ou criar a conta e enviar o e-mail.
import { decidirReenvio, idadeEmAnos, validarPedidoDeLiberacao } from '../_compartilhado/acesso.ts';
import {
  clienteAdministrativo,
  conferirSessaoDaEquipe,
  enviarLinkDeAcesso,
  falhaNoEnvio,
  preflight,
  resposta,
  URL_DO_APP,
} from '../_compartilhado/servidor.ts';

// Códigos de erro das funções do banco (migração 20261211120000_alunos.sql).
const ERROS_DO_BANCO: Record<string, [number, string]> = {
  '42501': [403, 'sem_permissao'],
  PP004: [400, 'menor_de_idade'],
  PP005: [409, 'conta_de_outro_aluno'],
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return preflight(req);
  if (req.method !== 'POST') return resposta(req, 405, { erro: 'metodo' });

  const sessao = await conferirSessaoDaEquipe(req);
  if (!sessao.ok) return sessao.resposta;
  const comoUsuario = sessao.cliente;

  let corpo: unknown;
  try {
    corpo = await req.json();
  } catch {
    return resposta(req, 400, { erro: 'pedido_invalido', detalhes: ['json'] });
  }
  const validado = validarPedidoDeLiberacao(corpo);
  if (!validado.valido) return resposta(req, 400, { erro: 'pedido_invalido', detalhes: validado.erros });
  const pedido = validado.pedido;

  // O aluno, lido com o token de quem chama (RLS decide se enxerga).
  const { data: aluno, error: erroAluno } = await comoUsuario
    .from('aluno')
    .select('id, nome, email, data_nascimento, usuario_id')
    .eq('id', pedido.alunoId)
    .maybeSingle();
  if (erroAluno) return resposta(req, 500, { erro: 'falha' });
  if (!aluno) return resposta(req, 404, { erro: 'sem_aluno' });

  const email = (aluno.email as string | null)?.trim().toLowerCase() ?? '';
  if (!email) return resposta(req, 400, { erro: 'sem_email' });
  const hoje = new Date().toISOString().slice(0, 10);
  if (idadeEmAnos(aluno.data_nascimento as string, hoje) < 18) return resposta(req, 400, { erro: 'menor_de_idade' });

  const admin = clienteAdministrativo();

  // Reenvio: só para o aluno já ligado a uma conta que ainda não abriu o convite.
  // Depois de aberto, o aluno pede o próprio link na tela de entrada.
  if (pedido.reenviar) {
    if (!aluno.usuario_id) return resposta(req, 404, { erro: 'sem_convite' });
    const { data: conta } = await admin.auth.admin.getUserById(aluno.usuario_id as string);
    switch (decidirReenvio(conta.user)) {
      case 'sem_conta':
        return resposta(req, 404, { erro: 'sem_convite' });
      case 'ja_aceitou':
        return resposta(req, 409, { erro: 'ja_aceitou' });
      case 'convite': {
        const { error } = await admin.auth.admin.inviteUserByEmail(conta.user!.email ?? email, {
          redirectTo: `${URL_DO_APP}/auth/retorno`,
        });
        if (error) return falhaNoEnvio(req, error);
        break;
      }
      case 'link': {
        const { error } = await enviarLinkDeAcesso(conta.user!.email ?? email);
        if (error) return falhaNoEnvio(req, error);
        break;
      }
    }
    return resposta(req, 200, { reenviado: true });
  }

  // A conta: a já ligada ao aluno, uma existente com o mesmo e-mail ou uma nova por convite.
  let usuarioId = aluno.usuario_id as string | null;
  let convidado = false;
  if (!usuarioId) {
    const { data: existente, error: erroBusca } = await admin
      .from('usuario')
      .select('id')
      .eq('email', email)
      .maybeSingle();
    if (erroBusca) return resposta(req, 500, { erro: 'falha' });
    usuarioId = (existente?.id as string | undefined) ?? null;
  }
  if (!usuarioId) {
    const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
      // Aluno entra pelo link de acesso enviado por e-mail, sem senha (M1-01).
      data: { nome: aluno.nome },
      redirectTo: `${URL_DO_APP}/auth/retorno`,
    });
    if (error || !data.user) return falhaNoEnvio(req, error);
    usuarioId = data.user.id;
    convidado = true;
  }

  // Liberação gravada como quem chama (permissão, idade e conta conferidas no banco).
  const { error: erroLiberacao } = await comoUsuario.rpc('liberar_acesso_do_aluno', {
    p_aluno: pedido.alunoId,
    p_usuario: usuarioId,
  });
  if (erroLiberacao) {
    const [status, erro] = ERROS_DO_BANCO[erroLiberacao.code ?? ''] ?? [500, 'falha'];
    return resposta(req, status, { erro });
  }

  return resposta(req, 200, { convidado });
});
