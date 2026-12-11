-- Equipe da academia (M1-03): papéis dados pelo administrador, CREF no primeiro
-- acesso e desativação só sem alunos ativos. Dados fictícios, só para teste.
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
  ('90000000-0000-0000-0000-000000000001', 'admin@exemplo.test'),
  ('90000000-0000-0000-0000-000000000002', 'novo.prof@exemplo.test'),
  ('90000000-0000-0000-0000-000000000003', 'intruso@exemplo.test');

insert into public.organizacao (id, nome, tipo) values
  ('09000000-0000-0000-0000-00000000000a', 'Academia A', 'academia'),
  ('09000000-0000-0000-0000-00000000000b', 'Academia B', 'academia');
insert into public.unidade (id, organizacao_id, nome) values
  ('19000000-0000-0000-0000-00000000000a', '09000000-0000-0000-0000-00000000000a', 'Unidade A');
insert into public.papel_usuario (organizacao_id, usuario_id, papel) values
  ('09000000-0000-0000-0000-00000000000a', '90000000-0000-0000-0000-000000000001', 'administrador');

-- 1. O administrador dá o papel de profissional, ligado a uma unidade
select pg_temp.entrar('90000000-0000-0000-0000-000000000001');
insert into public.papel_usuario (id, organizacao_id, usuario_id, papel, unidade_id) values
  ('29000000-0000-0000-0000-000000000001', '09000000-0000-0000-0000-00000000000a',
   '90000000-0000-0000-0000-000000000002', 'profissional', '19000000-0000-0000-0000-00000000000a');
do $$
begin
  assert (select count(*) from public.usuario where id = '90000000-0000-0000-0000-000000000002') = 1,
    'admin vê o usuário que tem papel na academia';
end;
$$;
select pg_temp.sair();

-- 2. O profissional completa o próprio CREF (com segundo fator), só na academia dele
select pg_temp.entrar('90000000-0000-0000-0000-000000000002', 'aal1');
do $$
begin
  begin
    insert into public.profissional (organizacao_id, usuario_id, cref_numero, cref_regiao)
    values ('09000000-0000-0000-0000-00000000000a', '90000000-0000-0000-0000-000000000002', '123456', 'G-SP');
    raise exception 'sem segundo fator não cria o cadastro de profissional';
  exception when insufficient_privilege then null;
  end;
end;
$$;
select pg_temp.sair();

select pg_temp.entrar('90000000-0000-0000-0000-000000000002');
insert into public.profissional (id, organizacao_id, usuario_id, cref_numero, cref_regiao)
values ('39000000-0000-0000-0000-000000000001', '09000000-0000-0000-0000-00000000000a',
        '90000000-0000-0000-0000-000000000002', '123456', 'G-SP');
do $$
begin
  begin
    insert into public.profissional (organizacao_id, usuario_id, cref_numero, cref_regiao)
    values ('09000000-0000-0000-0000-00000000000b', '90000000-0000-0000-0000-000000000002', '123456', 'G-SP');
    raise exception 'não cria cadastro em academia onde não tem papel';
  exception when insufficient_privilege then null;
  end;
end;
$$;
select pg_temp.sair();

-- 3. Quem não tem papel não cria cadastro de profissional para si
select pg_temp.entrar('90000000-0000-0000-0000-000000000003');
do $$
begin
  begin
    insert into public.profissional (organizacao_id, usuario_id, cref_numero, cref_regiao)
    values ('09000000-0000-0000-0000-00000000000a', '90000000-0000-0000-0000-000000000003', '999999', 'G-SP');
    raise exception 'sem papel não cria cadastro de profissional';
  exception when insufficient_privilege then null;
  end;
end;
$$;
select pg_temp.sair();

-- 4. Com aluno de vínculo ativo, o administrador não desativa o profissional
insert into public.aluno (id, organizacao_id, nome, data_nascimento, telefone) values
  ('49000000-0000-0000-0000-000000000001', '09000000-0000-0000-0000-00000000000a', 'Aluno Fictício', '1990-01-01', '0000-0000');
insert into public.vinculo (id, organizacao_id, aluno_id, unidade_id, profissional_id) values
  ('59000000-0000-0000-0000-000000000001', '09000000-0000-0000-0000-00000000000a',
   '49000000-0000-0000-0000-000000000001', '19000000-0000-0000-0000-00000000000a',
   '39000000-0000-0000-0000-000000000001');

select pg_temp.entrar('90000000-0000-0000-0000-000000000001');
do $$
begin
  begin
    update public.papel_usuario set ativo = false where id = '29000000-0000-0000-0000-000000000001';
    raise exception 'não pode desativar profissional com aluno ativo';
  exception when sqlstate 'PP001' then null;
  end;
end;
$$;
select pg_temp.sair();

-- 5. Encerrado o vínculo, a desativação passa
update public.vinculo set situacao = 'encerrado', fim = current_date
where id = '59000000-0000-0000-0000-000000000001';
select pg_temp.entrar('90000000-0000-0000-0000-000000000001');
update public.papel_usuario set ativo = false where id = '29000000-0000-0000-0000-000000000001';
do $$
begin
  assert not (select ativo from public.papel_usuario where id = '29000000-0000-0000-0000-000000000001'),
    'profissional sem alunos ativos é desativado';
end;
$$;
select pg_temp.sair();

rollback;
