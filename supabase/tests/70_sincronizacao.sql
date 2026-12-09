-- Base da sincronização offline: tabela de teste, papel e publicação do PowerSync.
-- Dados fictícios, só para teste.
begin;

create function pg_temp.entrar(usuario uuid)
returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', usuario, 'aal', 'aal1')::text, true);
  execute 'set local role authenticated';
end;
$$;

create function pg_temp.sair()
returns void
language plpgsql
as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
end;
$$;

insert into auth.users (id, email) values
  ('70000000-0000-0000-0000-000000000001', 'um@exemplo.test'),
  ('70000000-0000-0000-0000-000000000002', 'dois@exemplo.test');

-- 1. Cada usuário grava e vê só as próprias linhas
select pg_temp.entrar('70000000-0000-0000-0000-000000000001');
insert into public.sincronizacao_teste (texto) values ('linha do usuário um');
select pg_temp.sair();

select pg_temp.entrar('70000000-0000-0000-0000-000000000002');
insert into public.sincronizacao_teste (texto) values ('linha do usuário dois');
do $$
begin
  assert (select count(*) from public.sincronizacao_teste) = 1, 'usuário vê só a própria linha';
  assert (select usuario_id from public.sincronizacao_teste) = '70000000-0000-0000-0000-000000000002',
    'usuario_id vem da sessão';
  update public.sincronizacao_teste set texto = 'alterada' where texto = 'linha do usuário um';
  begin
    insert into public.sincronizacao_teste (usuario_id, texto)
    values ('70000000-0000-0000-0000-000000000001', 'em nome de outro');
    raise exception 'não pode gravar linha de outro usuário';
  exception when insufficient_privilege then null;
  end;
end;
$$;
select pg_temp.sair();

do $$
begin
  assert (select texto from public.sincronizacao_teste
          where usuario_id = '70000000-0000-0000-0000-000000000001') = 'linha do usuário um',
    'usuário dois não altera a linha do usuário um';
end;
$$;

-- 2. Papel do PowerSync: replicação, sem login até a senha ser definida, só leitura
do $$
begin
  assert (select rolreplication and rolbypassrls and not rolcanlogin and not rolsuper
          from pg_roles where rolname = 'powersync_role'), 'papel powersync_role com atributos errados';
  assert has_table_privilege('powersync_role', 'public.sincronizacao_teste', 'select'), 'powersync_role lê a tabela de teste';
  assert not has_table_privilege('powersync_role', 'public.sincronizacao_teste', 'insert'), 'powersync_role não grava';
  assert not has_table_privilege('powersync_role', 'public.aluno', 'select'), 'powersync_role não lê tabelas fora da publicação';
end;
$$;

-- 3. A publicação só leva a tabela de teste
do $$
begin
  assert (select array_agg(schemaname || '.' || tablename order by tablename)
          from pg_publication_tables where pubname = 'powersync') = array['public.sincronizacao_teste'],
    'publicação powersync deve listar só a tabela de teste';
end;
$$;

rollback;
