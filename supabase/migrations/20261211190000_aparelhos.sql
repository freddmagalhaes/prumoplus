-- Lote 12 do banco: sessões e aparelhos (M1-08).
-- Cada sessão do Supabase Auth (claim session_id do JWT) vira um aparelho em
-- public.dispositivo. Encerrar um aparelho:
-- - marca o aparelho como revogado; a partir daí todas as regras de acesso que
--   passam por app.tem_papel ou app.e_o_aluno_ou_responsavel negam essa sessão
--   no próximo contato com o servidor, mesmo com o token ainda dentro da validade;
-- - apaga a sessão no Supabase Auth, quando o banco permite, para que o token
--   não possa mais ser renovado;
-- - o app, ao saber que o aparelho foi encerrado, apaga os dados locais.

alter table public.dispositivo add column sessao_id uuid;
create unique index dispositivo_sessao_idx on public.dispositivo (sessao_id) where sessao_id is not null;
alter table public.dispositivo add constraint dispositivo_nome_curto check (length(nome) between 1 and 120);

-- A revogação não volta atrás, e o aparelho não muda de dono nem de sessão.
create or replace function app.conferir_alteracao_de_dispositivo()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.revogado_em is not null and new.revogado_em is distinct from old.revogado_em then
    raise exception 'aparelho encerrado não pode ser reativado' using errcode = '42501';
  end if;
  if new.usuario_id <> old.usuario_id or new.sessao_id is distinct from old.sessao_id then
    raise exception 'aparelho não muda de usuário nem de sessão' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger dispositivo_conferir_alteracao before update on public.dispositivo
  for each row execute function app.conferir_alteracao_de_dispositivo();

-- O app não grava a tabela direto: usa as funções abaixo.
revoke insert, update on public.dispositivo from authenticated;

-- Sessão da requisição (claim session_id do JWT do Supabase Auth).
create or replace function app.sessao_atual()
returns uuid
language sql
stable
set search_path = ''
as $$
  select nullif(auth.jwt() ->> 'session_id', '')::uuid;
$$;

-- A sessão não foi encerrada pelo usuário em "Meus aparelhos".
create or replace function app.sessao_valida()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (
    select 1 from public.dispositivo d
    where d.sessao_id = app.sessao_atual() and d.revogado_em is not null
  );
$$;

revoke all on function app.sessao_atual(), app.sessao_valida() from public;
grant execute on function app.sessao_atual(), app.sessao_valida() to authenticated;

create or replace function app.tem_papel(org uuid, papeis text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select app.sessao_valida() and exists (
    select 1 from public.papel_usuario p
    where p.usuario_id = auth.uid()
      and p.organizacao_id = org
      and p.ativo
      and p.papel = any (papeis)
      and (p.papel in ('aluno', 'responsavel') or app.sessao_aal2())
  );
$$;

-- tem_papel já confere a sessão; aqui ela é conferida pelos papéis de aluno e responsável.
create or replace function app.e_o_aluno_ou_responsavel(aluno uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
           select 1 from public.aluno a
           where a.id = aluno and a.usuario_id = auth.uid()
             and app.tem_papel(a.organizacao_id, array['aluno']))
      or exists (
           select 1 from public.responsavel_legal r
           where r.aluno_id = aluno and r.usuario_id = auth.uid()
             and app.tem_papel(r.organizacao_id, array['responsavel']));
$$;

-- Registra (ou atualiza o último acesso de) o aparelho da sessão atual.
-- Devolve se a sessão foi encerrada, para o app apagar os dados locais.
create or replace function public.registrar_aparelho(p_nome text, p_plataforma text)
returns table (dispositivo_id uuid, encerrado boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sessao uuid := app.sessao_atual();
  v_usuario uuid := auth.uid();
begin
  if v_usuario is null or v_sessao is null then
    raise exception 'sessão sem identificação' using errcode = '42501';
  end if;
  insert into public.dispositivo (usuario_id, sessao_id, nome, plataforma, ultimo_acesso)
  values (v_usuario, v_sessao, left(coalesce(nullif(trim(p_nome), ''), 'Aparelho'), 120), p_plataforma, now())
  on conflict (sessao_id) where sessao_id is not null do update
    set ultimo_acesso = case when public.dispositivo.revogado_em is null then now() else public.dispositivo.ultimo_acesso end,
        nome = case when public.dispositivo.revogado_em is null then excluded.nome else public.dispositivo.nome end
  where public.dispositivo.usuario_id = v_usuario;
  return query
    select d.id, d.revogado_em is not null from public.dispositivo d
    where d.sessao_id = v_sessao and d.usuario_id = v_usuario;
end;
$$;

create or replace function app.encerrar(d public.dispositivo)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.dispositivo set revogado_em = now(), atualizado_em = now()
  where id = d.id and revogado_em is null;
  if d.sessao_id is not null then
    -- Sem permissão no esquema auth, a revogação acima já bloqueia a sessão.
    begin
      delete from auth.sessions where id = d.sessao_id and user_id = d.usuario_id;
    exception when insufficient_privilege or undefined_table then null;
    end;
  end if;
end;
$$;
revoke all on function app.encerrar(public.dispositivo) from public;

-- Encerra um aparelho do próprio usuário.
create or replace function public.encerrar_aparelho(p_dispositivo uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.dispositivo%rowtype;
begin
  select * into v from public.dispositivo where id = p_dispositivo and usuario_id = auth.uid();
  if not found or not app.sessao_valida() then
    raise exception 'aparelho não encontrado' using errcode = '42501';
  end if;
  perform app.encerrar(v);
end;
$$;

-- Encerra todos os aparelhos do usuário, menos o que está em uso.
create or replace function public.encerrar_outros_aparelhos()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.dispositivo%rowtype;
  n integer := 0;
begin
  if auth.uid() is null or not app.sessao_valida() then
    raise exception 'sessão inválida' using errcode = '42501';
  end if;
  for v in
    select * from public.dispositivo
    where usuario_id = auth.uid() and revogado_em is null
      and sessao_id is distinct from app.sessao_atual()
  loop
    perform app.encerrar(v);
    n := n + 1;
  end loop;
  return n;
end;
$$;

revoke all on function public.registrar_aparelho(text, text), public.encerrar_aparelho(uuid),
  public.encerrar_outros_aparelhos() from public, anon;
grant execute on function public.registrar_aparelho(text, text), public.encerrar_aparelho(uuid),
  public.encerrar_outros_aparelhos() to authenticated;
