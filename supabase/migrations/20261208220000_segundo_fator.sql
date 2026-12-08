-- Lote 6: segundo fator obrigatório para a equipe da academia e cadastro
-- automático do usuário ao criar a conta no Supabase Auth.
--
-- M1-06: sem TOTP ativo, administrador, profissional e autônomo não passam da
-- tela de configuração. A regra vale no banco: esses papéis só contam numa
-- sessão com segundo fator (claim aal = 'aal2'). Aluno e responsável entram
-- sem segundo fator (06-seguranca-e-lgpd.md, "Autenticação e sessões").

-- Sessão atual verificada com segundo fator.
create or replace function app.sessao_aal2()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'aal', '') = 'aal2';
$$;

-- Todas as permissões passam por aqui (administra, membro, profissional_atual,
-- atende_aluno). Papéis da equipe só valem com aal2.
create or replace function app.tem_papel(org uuid, papeis text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.papel_usuario p
    where p.usuario_id = auth.uid()
      and p.organizacao_id = org
      and p.ativo
      and p.papel = any (papeis)
      and (p.papel in ('aluno', 'responsavel') or app.sessao_aal2())
  );
$$;

revoke all on function app.sessao_aal2() from public;
grant execute on function app.sessao_aal2() to authenticated;

-- O campo mfa_obrigatorio podia ser alterado pelo próprio usuário; a regra
-- passa a vir dos papéis: o app lê os próprios papéis (permitido em aal1)
-- e pede o TOTP quando houver administrador, profissional ou autônomo ativo.
alter table public.usuario drop column mfa_obrigatorio;

-- Cadastro do usuário: criado e mantido a partir do Supabase Auth, nunca pelo app.
create or replace function app.criar_usuario_da_conta()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.usuario (id, nome, email)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'nome'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      'Sem nome'),
    new.email)
  on conflict (id) do nothing;
  return new;
end;
$$;

create or replace function app.atualizar_email_do_usuario()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.usuario set email = new.email, atualizado_em = now() where id = new.id;
  return new;
end;
$$;

revoke all on function app.criar_usuario_da_conta(), app.atualizar_email_do_usuario() from public;

create trigger prumoplus_criar_usuario
  after insert on auth.users
  for each row execute function app.criar_usuario_da_conta();

create trigger prumoplus_atualizar_email
  after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function app.atualizar_email_do_usuario();

-- O app só muda o próprio nome; e-mail vem do Auth e a linha nasce no gatilho.
drop policy usuario_criar on public.usuario;
revoke insert, update on public.usuario from authenticated;
grant update (nome) on public.usuario to authenticated;
