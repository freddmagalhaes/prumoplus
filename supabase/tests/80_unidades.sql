-- Regras de acesso das unidades usadas pela área de administração (M1-02).
-- Dados fictícios, só para teste.
begin;

create function pg_temp.entrar(usuario uuid, aal text default 'aal2')
returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', usuario, 'aal', aal)::text, true);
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
  ('80000000-0000-0000-0000-000000000001', 'admin-a@exemplo.test'),
  ('80000000-0000-0000-0000-000000000002', 'prof-a@exemplo.test'),
  ('80000000-0000-0000-0000-000000000003', 'admin-b@exemplo.test');

insert into public.organizacao (id, nome, tipo) values
  ('08000000-0000-0000-0000-00000000000a', 'Academia A', 'academia'),
  ('08000000-0000-0000-0000-00000000000b', 'Academia B', 'academia');
insert into public.unidade (id, organizacao_id, nome) values
  ('18000000-0000-0000-0000-00000000000a', '08000000-0000-0000-0000-00000000000a', 'Unidade A'),
  ('18000000-0000-0000-0000-00000000000b', '08000000-0000-0000-0000-00000000000b', 'Unidade B');
insert into public.papel_usuario (organizacao_id, usuario_id, papel) values
  ('08000000-0000-0000-0000-00000000000a', '80000000-0000-0000-0000-000000000001', 'administrador'),
  ('08000000-0000-0000-0000-00000000000a', '80000000-0000-0000-0000-000000000002', 'profissional'),
  ('08000000-0000-0000-0000-00000000000b', '80000000-0000-0000-0000-000000000003', 'administrador');

-- 1. Administrador cria e edita unidades da própria academia e só vê as dela
select pg_temp.entrar('80000000-0000-0000-0000-000000000001');
insert into public.unidade (organizacao_id, nome, fuso_horario)
values ('08000000-0000-0000-0000-00000000000a', 'Unidade Nova', 'America/Manaus');
update public.unidade set endereco = 'Rua A, 10' where id = '18000000-0000-0000-0000-00000000000a';
do $$
begin
  assert (select count(*) from public.unidade) = 2, 'admin A vê só as duas unidades da academia A';
  assert (select endereco from public.unidade where id = '18000000-0000-0000-0000-00000000000a') = 'Rua A, 10',
    'admin A edita a unidade';
  assert (select criado_por from public.unidade where nome = 'Unidade Nova') = '80000000-0000-0000-0000-000000000001',
    'criado_por vem da sessão';

  -- Não cria nem edita na academia B
  begin
    insert into public.unidade (organizacao_id, nome) values ('08000000-0000-0000-0000-00000000000b', 'Invasão');
    raise exception 'admin A não pode criar unidade na academia B';
  exception when insufficient_privilege then null;
  end;
end;
$$;
update public.unidade set nome = 'Alterada por A' where id = '18000000-0000-0000-0000-00000000000b';
select pg_temp.sair();

do $$
begin
  assert (select nome from public.unidade where id = '18000000-0000-0000-0000-00000000000b') = 'Unidade B',
    'unidade da academia B continua igual';
end;
$$;

-- 2. Administrador sem segundo fator não cria unidade
select pg_temp.entrar('80000000-0000-0000-0000-000000000001', 'aal1');
do $$
begin
  begin
    insert into public.unidade (organizacao_id, nome) values ('08000000-0000-0000-0000-00000000000a', 'Sem TOTP');
    raise exception 'admin em aal1 não pode criar unidade';
  exception when insufficient_privilege then null;
  end;
end;
$$;
select pg_temp.sair();

-- 3. Profissional lê as unidades, mas não cria nem edita
select pg_temp.entrar('80000000-0000-0000-0000-000000000002');
do $$
begin
  assert (select count(*) from public.unidade) = 2, 'profissional lê as unidades da academia';
  begin
    insert into public.unidade (organizacao_id, nome) values ('08000000-0000-0000-0000-00000000000a', 'Do profissional');
    raise exception 'profissional não pode criar unidade';
  exception when insufficient_privilege then null;
  end;
end;
$$;
update public.unidade set nome = 'Alterada pelo profissional' where id = '18000000-0000-0000-0000-00000000000a';
select pg_temp.sair();

do $$
begin
  assert (select nome from public.unidade where id = '18000000-0000-0000-0000-00000000000a') = 'Unidade A',
    'profissional não altera a unidade';
end;
$$;

rollback;
