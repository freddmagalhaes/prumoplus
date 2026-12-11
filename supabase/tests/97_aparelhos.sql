-- Sessões e aparelhos (M1-08). Dados fictícios.
begin;

create function pg_temp.entrar(usuario uuid, sessao uuid, aal text default 'aal2')
returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', usuario, 'aal', aal, 'session_id', sessao)::text, true);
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
  ('97000000-0000-0000-0000-000000000001', 'prof@exemplo.test'),
  ('97000000-0000-0000-0000-000000000002', 'outra@exemplo.test');
-- Sessões: S1 e S2 da profissional (celular e computador), S3 da outra pessoa.
insert into auth.sessions (id, user_id) values
  ('a7000000-0000-0000-0000-000000000001', '97000000-0000-0000-0000-000000000001'),
  ('a7000000-0000-0000-0000-000000000002', '97000000-0000-0000-0000-000000000001'),
  ('a7000000-0000-0000-0000-000000000003', '97000000-0000-0000-0000-000000000002');
insert into public.organizacao (id, nome, tipo) values ('09700000-0000-0000-0000-00000000000a', 'Academia A', 'academia');
insert into public.unidade (id, organizacao_id, nome) values
  ('19700000-0000-0000-0000-00000000000a', '09700000-0000-0000-0000-00000000000a', 'Unidade A');
insert into public.papel_usuario (organizacao_id, usuario_id, papel) values
  ('09700000-0000-0000-0000-00000000000a', '97000000-0000-0000-0000-000000000001', 'administrador');
create temp table ids (nome text primary key, id uuid);
grant all on ids to authenticated;

-- 1. Cada sessão registra o próprio aparelho; repetir só atualiza o último acesso
select pg_temp.entrar('97000000-0000-0000-0000-000000000001', 'a7000000-0000-0000-0000-000000000001');
insert into ids select 'celular', dispositivo_id from public.registrar_aparelho('iPhone 15', 'ios');
select * from public.registrar_aparelho('iPhone 15', 'ios');
select pg_temp.sair();
select pg_temp.entrar('97000000-0000-0000-0000-000000000001', 'a7000000-0000-0000-0000-000000000002');
insert into ids select 'computador', dispositivo_id from public.registrar_aparelho('Chrome no Windows', 'web');
do $$
begin
  assert (select count(*) from public.dispositivo) = 2, 'dois aparelhos da profissional';
  assert (select count(*) from public.unidade) = 1, 'sessão válida lê a unidade';
  begin
    insert into public.dispositivo (usuario_id, nome, plataforma)
    values ('97000000-0000-0000-0000-000000000001', 'Falso', 'web');
    raise exception 'FALHOU: aparelho gravado direto na tabela';
  exception when insufficient_privilege then null;
  end;
end;
$$;
select pg_temp.sair();

-- 2. Outra pessoa não vê nem encerra os aparelhos da profissional
select pg_temp.entrar('97000000-0000-0000-0000-000000000002', 'a7000000-0000-0000-0000-000000000003');
do $$
begin
  assert (select count(*) from public.dispositivo) = 0, 'não vê aparelhos de outra pessoa';
  begin
    perform public.encerrar_aparelho((select id from ids where nome = 'celular'));
    raise exception 'FALHOU: encerrou aparelho de outra pessoa';
  exception when insufficient_privilege then null;
  end;
end;
$$;
select pg_temp.sair();

-- 3. No computador, a profissional encerra o celular
select pg_temp.entrar('97000000-0000-0000-0000-000000000001', 'a7000000-0000-0000-0000-000000000002');
select public.encerrar_aparelho((select id from ids where nome = 'celular'));
select pg_temp.sair();
do $$
begin
  assert (select revogado_em is not null from public.dispositivo where id = (select id from ids where nome = 'celular')),
    'celular encerrado';
  assert not exists (select 1 from auth.sessions where id = 'a7000000-0000-0000-0000-000000000001'),
    'sessão do celular apagada no Auth';
  assert exists (select 1 from auth.sessions where id = 'a7000000-0000-0000-0000-000000000002'),
    'sessão do computador continua';
end;
$$;

-- 4. Com o token ainda válido, o celular encerrado não lê mais nada e fica sabendo
select pg_temp.entrar('97000000-0000-0000-0000-000000000001', 'a7000000-0000-0000-0000-000000000001');
do $$
begin
  assert (select count(*) from public.unidade) = 0, 'sessão encerrada não lê dados da academia';
  assert (select encerrado from public.registrar_aparelho('iPhone 15', 'ios')), 'o app sabe que foi encerrado';
  begin
    perform public.encerrar_outros_aparelhos();
    raise exception 'FALHOU: sessão encerrada encerrou outros aparelhos';
  exception when insufficient_privilege then null;
  end;
end;
$$;
select pg_temp.sair();

-- 5. A revogação não volta atrás nem é apagada
do $$
begin
  begin
    update public.dispositivo set revogado_em = null where id = (select id from ids where nome = 'celular');
    raise exception 'FALHOU: aparelho reativado';
  exception when insufficient_privilege then null;
  end;
end;
$$;
select pg_temp.entrar('97000000-0000-0000-0000-000000000001', 'a7000000-0000-0000-0000-000000000002');
do $$
begin
  begin
    delete from public.dispositivo where id = (select id from ids where nome = 'celular');
    raise exception 'FALHOU: aparelho encerrado apagado';
  exception when insufficient_privilege then null;
  end;
end;
$$;

select pg_temp.sair();

-- 6. Encerrar os outros mantém o aparelho em uso
insert into auth.sessions (id, user_id) values ('a7000000-0000-0000-0000-000000000004', '97000000-0000-0000-0000-000000000001');
select pg_temp.entrar('97000000-0000-0000-0000-000000000001', 'a7000000-0000-0000-0000-000000000004');
select public.registrar_aparelho('Tablet', 'android');
select pg_temp.sair();
select pg_temp.entrar('97000000-0000-0000-0000-000000000001', 'a7000000-0000-0000-0000-000000000002');
do $$
begin
  assert public.encerrar_outros_aparelhos() = 1, 'só o tablet estava ativo além deste';
  assert (select count(*) from public.dispositivo where revogado_em is null) = 1, 'sobra só o computador';
  assert (select count(*) from public.unidade) = 1, 'o computador continua lendo';
end;
$$;
select pg_temp.sair();

rollback;
