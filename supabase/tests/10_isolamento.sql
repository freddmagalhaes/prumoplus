-- Isolamento entre academias e entre alunos sem vínculo (entregável 6, Verificação).
-- Dados fictícios, só para teste. Cada bloco entra como um usuário e confere o que ele vê.
begin;

create function pg_temp.entrar(usuario uuid)
returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', usuario, 'aal', 'aal2')::text, true);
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

-- Usuários
insert into auth.users (id) values
  ('a0000000-0000-0000-0000-000000000001'), -- administrador da academia A
  ('a0000000-0000-0000-0000-000000000002'), -- profissional 1 da academia A
  ('a0000000-0000-0000-0000-000000000003'), -- profissional 2 da academia A
  ('a0000000-0000-0000-0000-000000000004'), -- aluno da academia A, com acesso ao app
  ('b0000000-0000-0000-0000-000000000001'); -- administrador da academia B
insert into public.usuario (id, nome) select id, 'Usuário de teste' from auth.users
  on conflict (id) do update set nome = excluded.nome;

-- Organizações e unidades
insert into public.organizacao (id, nome, tipo) values
  ('0a000000-0000-0000-0000-000000000000', 'Academia A', 'academia'),
  ('0b000000-0000-0000-0000-000000000000', 'Academia B', 'academia');
insert into public.unidade (id, organizacao_id, nome) values
  ('1a000000-0000-0000-0000-000000000000', '0a000000-0000-0000-0000-000000000000', 'Unidade A'),
  ('1b000000-0000-0000-0000-000000000000', '0b000000-0000-0000-0000-000000000000', 'Unidade B');

-- Papéis
insert into public.papel_usuario (organizacao_id, usuario_id, papel) values
  ('0a000000-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000001', 'administrador'),
  ('0a000000-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000002', 'profissional'),
  ('0a000000-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000003', 'profissional'),
  ('0a000000-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000004', 'aluno'),
  ('0b000000-0000-0000-0000-000000000000', 'b0000000-0000-0000-0000-000000000001', 'administrador');
insert into public.profissional (id, organizacao_id, usuario_id, cref_numero, cref_regiao) values
  ('2a000000-0000-0000-0000-000000000001', '0a000000-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000002', '000000', 'G-XX'),
  ('2a000000-0000-0000-0000-000000000002', '0a000000-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000003', '000001', 'G-XX');

-- Alunos: dois na academia A (um vinculado ao profissional 1) e um na B
insert into public.aluno (id, organizacao_id, usuario_id, nome, data_nascimento, telefone) values
  ('3a000000-0000-0000-0000-000000000001', '0a000000-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000004', 'Aluno A1', '1990-01-01', '0000-0000'),
  ('3a000000-0000-0000-0000-000000000002', '0a000000-0000-0000-0000-000000000000', null, 'Aluno A2', '1985-06-15', '0000-0000'),
  ('3b000000-0000-0000-0000-000000000001', '0b000000-0000-0000-0000-000000000000', null, 'Aluno B1', '1992-03-10', '0000-0000');
insert into public.vinculo (organizacao_id, aluno_id, unidade_id, profissional_id) values
  ('0a000000-0000-0000-0000-000000000000', '3a000000-0000-0000-0000-000000000001', '1a000000-0000-0000-0000-000000000000', '2a000000-0000-0000-0000-000000000001');

-- 1. Administrador da A vê os 2 alunos da A e nenhum da B
select pg_temp.entrar('a0000000-0000-0000-0000-000000000001');
do $$
begin
  assert (select count(*) from public.aluno) = 2, 'admin A deveria ver 2 alunos';
  assert not exists (select 1 from public.aluno where organizacao_id = '0b000000-0000-0000-0000-000000000000'),
    'admin A não pode ver aluno da B';
  assert (select count(*) from public.organizacao) = 1, 'admin A deveria ver só a própria organização';
end;
$$;
select pg_temp.sair();

-- 2. Administrador da A não cadastra aluno na B
select pg_temp.entrar('a0000000-0000-0000-0000-000000000001');
do $$
begin
  begin
    insert into public.aluno (organizacao_id, nome, data_nascimento, telefone)
    values ('0b000000-0000-0000-0000-000000000000', 'Intruso', '2000-01-01', '0000-0000');
    raise exception 'FALHOU: admin A cadastrou aluno na B';
  exception when insufficient_privilege then null;
  end;
end;
$$;
select pg_temp.sair();

-- 3. Os profissionais da academia A veem todos os alunos da A (decisão de
-- 11/12/2026: o profissional responsável é opcional) e nenhum da B
select pg_temp.entrar('a0000000-0000-0000-0000-000000000002');
do $$
begin
  assert (select count(*) from public.aluno) = 2, 'profissional 1 deveria ver os 2 alunos da A';
  assert not exists (select 1 from public.aluno where organizacao_id = '0b000000-0000-0000-0000-000000000000'),
    'profissional da A não pode ver aluno da B';
end;
$$;
select pg_temp.sair();
select pg_temp.entrar('a0000000-0000-0000-0000-000000000003');
do $$
begin
  assert (select count(*) from public.aluno) = 2, 'profissional 2 também vê os alunos da A, mesmo sem ser o responsável';
end;
$$;
select pg_temp.sair();

-- 4. Profissional 2 cadastra um aluno sem profissional responsável; todos da A o veem
select pg_temp.entrar('a0000000-0000-0000-0000-000000000003');
insert into public.aluno (id, organizacao_id, nome, data_nascimento, telefone)
values ('3a000000-0000-0000-0000-000000000003', '0a000000-0000-0000-0000-000000000000', 'Aluno A3', '1999-09-09', '0000-0000');
insert into public.vinculo (organizacao_id, aluno_id, unidade_id, profissional_id)
values ('0a000000-0000-0000-0000-000000000000', '3a000000-0000-0000-0000-000000000003',
        '1a000000-0000-0000-0000-000000000000', null);
do $$
begin
  assert (select count(*) from public.aluno) = 3, 'profissional 2 deveria ver o aluno que cadastrou';
end;
$$;
select pg_temp.sair();

-- 5. Com o papel de profissional desativado, não vê mais nenhum aluno
update public.papel_usuario set ativo = false
where usuario_id = 'a0000000-0000-0000-0000-000000000003' and papel = 'profissional';
select pg_temp.entrar('a0000000-0000-0000-0000-000000000003');
do $$
begin
  assert (select count(*) from public.aluno) = 0, 'profissional desativado não deveria ver alunos';
end;
$$;
select pg_temp.sair();
update public.papel_usuario set ativo = true
where usuario_id = 'a0000000-0000-0000-0000-000000000003' and papel = 'profissional';

-- 6. O aluno vê só o próprio cadastro e não edita
select pg_temp.entrar('a0000000-0000-0000-0000-000000000004');
do $$
declare
  alterados int;
begin
  assert (select count(*) from public.aluno) = 1, 'aluno deveria ver só a si mesmo';
  update public.aluno set nome = 'Outro nome' where id = '3a000000-0000-0000-0000-000000000001';
  get diagnostics alterados = row_count;
  assert alterados = 0, 'aluno não deveria editar o cadastro neste lote';
end;
$$;
select pg_temp.sair();

-- 7. Administrador da B não vê nada da A, nem a auditoria dela
select pg_temp.entrar('b0000000-0000-0000-0000-000000000001');
do $$
begin
  assert (select count(*) from public.aluno) = 1, 'admin B deveria ver só o aluno da B';
  assert not exists (select 1 from public.auditoria where organizacao_id = '0a000000-0000-0000-0000-000000000000'),
    'admin B não pode ler auditoria da A';
  assert (select count(*) from public.profissional) = 0, 'admin B não deveria ver profissionais da A';
end;
$$;
select pg_temp.sair();

-- 8. Vínculo com aluno de outra organização é recusado
do $$
begin
  begin
    insert into public.vinculo (organizacao_id, aluno_id, unidade_id, profissional_id)
    values ('0a000000-0000-0000-0000-000000000000', '3b000000-0000-0000-0000-000000000001',
            '1a000000-0000-0000-0000-000000000000', '2a000000-0000-0000-0000-000000000001');
    raise exception 'FALHOU: vínculo com aluno de outra organização';
  exception when check_violation then null;
  end;
end;
$$;

-- 9. Auditoria registra as escritas e não pode ser alterada nem apagada
select pg_temp.entrar('a0000000-0000-0000-0000-000000000001');
do $$
begin
  assert exists (select 1 from public.auditoria
                 where tabela = 'aluno' and registro_id = '3a000000-0000-0000-0000-000000000003'
                   and acao = 'criar' and usuario_id = 'a0000000-0000-0000-0000-000000000003'),
    'cadastro do aluno A3 deveria estar na auditoria, com o profissional 2';
end;
$$;
select pg_temp.sair();
do $$
begin
  begin
    delete from public.auditoria;
    raise exception 'FALHOU: auditoria apagada';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.auditoria set acao = 'acessar';
    raise exception 'FALHOU: auditoria alterada';
  exception when insufficient_privilege then null;
  end;
end;
$$;

-- 10. Sem login (anon) não se lê nada
do $$
begin
  execute 'set local role anon';
  begin
    perform 1 from public.aluno;
    raise exception 'FALHOU: anon leu aluno';
  exception when insufficient_privilege then null;
  end;
  execute 'reset role';
end;
$$;

select 'isolamento: todos os testes passaram' as resultado;
rollback;
