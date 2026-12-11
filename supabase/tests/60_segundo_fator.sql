-- Segundo fator obrigatório para a equipe (M1-06) e cadastro do usuário pelo Auth.
-- Dados fictícios, só para teste.
begin;

create function pg_temp.entrar(usuario uuid, aal text)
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

-- 1. Criar a conta no Auth cria o usuário, com o nome dos metadados ou do e-mail
insert into auth.users (id, email, raw_user_meta_data) values
  ('60000000-0000-0000-0000-000000000001', 'admin@exemplo.test', '{"nome": "Admin Teste"}'),
  ('60000000-0000-0000-0000-000000000002', 'prof@exemplo.test', '{"full_name": "Prof Teste"}'),
  ('60000000-0000-0000-0000-000000000003', 'aluno.teste@exemplo.test', '{}');
do $$
begin
  assert (select nome from public.usuario where id = '60000000-0000-0000-0000-000000000001') = 'Admin Teste',
    'nome deveria vir de nome';
  assert (select nome from public.usuario where id = '60000000-0000-0000-0000-000000000002') = 'Prof Teste',
    'nome deveria vir de full_name';
  assert (select nome from public.usuario where id = '60000000-0000-0000-0000-000000000003') = 'aluno.teste',
    'sem nome, usa o início do e-mail';
  assert (select email from public.usuario where id = '60000000-0000-0000-0000-000000000003') = 'aluno.teste@exemplo.test',
    'e-mail copiado do Auth';
end;
$$;

-- 2. Trocar o e-mail no Auth atualiza o usuário
update auth.users set email = 'aluno.novo@exemplo.test' where id = '60000000-0000-0000-0000-000000000003';
do $$
begin
  assert (select email from public.usuario where id = '60000000-0000-0000-0000-000000000003') = 'aluno.novo@exemplo.test',
    'e-mail deveria acompanhar o Auth';
end;
$$;

insert into public.organizacao (id, nome, tipo) values
  ('06000000-0000-0000-0000-000000000000', 'Academia 2FA', 'academia');
insert into public.unidade (id, organizacao_id, nome) values
  ('16000000-0000-0000-0000-000000000000', '06000000-0000-0000-0000-000000000000', 'Unidade 2FA');
insert into public.papel_usuario (organizacao_id, usuario_id, papel) values
  ('06000000-0000-0000-0000-000000000000', '60000000-0000-0000-0000-000000000001', 'administrador'),
  ('06000000-0000-0000-0000-000000000000', '60000000-0000-0000-0000-000000000002', 'profissional'),
  ('06000000-0000-0000-0000-000000000000', '60000000-0000-0000-0000-000000000003', 'aluno');
insert into public.profissional (id, organizacao_id, usuario_id, cref_numero, cref_regiao) values
  ('26000000-0000-0000-0000-000000000001', '06000000-0000-0000-0000-000000000000', '60000000-0000-0000-0000-000000000002', '000000', 'G-XX');
insert into public.aluno (id, organizacao_id, usuario_id, nome, data_nascimento, telefone) values
  ('36000000-0000-0000-0000-000000000001', '06000000-0000-0000-0000-000000000000', '60000000-0000-0000-0000-000000000003', 'Aluno 2FA', '1990-01-01', '0000-0000');
insert into public.vinculo (organizacao_id, aluno_id, unidade_id, profissional_id) values
  ('06000000-0000-0000-0000-000000000000', '36000000-0000-0000-0000-000000000001', '16000000-0000-0000-0000-000000000000', '26000000-0000-0000-0000-000000000001');

-- 3. Administrador sem segundo fator não vê a organização nem os alunos, mas vê os próprios papéis
select pg_temp.entrar('60000000-0000-0000-0000-000000000001', 'aal1');
do $$
begin
  assert (select count(*) from public.organizacao) = 0, 'admin em aal1 não pode ver a organização';
  assert (select count(*) from public.aluno) = 0, 'admin em aal1 não pode ver alunos';
  assert (select count(*) from public.papel_usuario) = 1, 'admin em aal1 vê os próprios papéis para saber que precisa do TOTP';
  assert (select count(*) from public.usuario) = 1, 'admin em aal1 vê só o próprio usuário';
  begin
    insert into public.aluno (organizacao_id, nome, data_nascimento, telefone)
    values ('06000000-0000-0000-0000-000000000000', 'Sem TOTP', '2000-01-01', '0000-0000');
    raise exception 'admin em aal1 não pode cadastrar aluno';
  exception when insufficient_privilege then null;
  end;
end;
$$;
select pg_temp.sair();

-- 4. Com segundo fator, o administrador vê a organização e o aluno
select pg_temp.entrar('60000000-0000-0000-0000-000000000001', 'aal2');
do $$
begin
  assert (select count(*) from public.organizacao) = 1, 'admin em aal2 vê a organização';
  assert (select count(*) from public.aluno) = 1, 'admin em aal2 vê o aluno';
end;
$$;
select pg_temp.sair();

-- 5. Profissional sem segundo fator não atende o aluno; com segundo fator, atende
select pg_temp.entrar('60000000-0000-0000-0000-000000000002', 'aal1');
do $$
begin
  assert (select count(*) from public.aluno) = 0, 'profissional em aal1 não pode ver alunos';
  assert not app.atende_aluno('36000000-0000-0000-0000-000000000001'), 'profissional em aal1 não atende';
end;
$$;
select pg_temp.sair();
select pg_temp.entrar('60000000-0000-0000-0000-000000000002', 'aal2');
do $$
begin
  assert (select count(*) from public.aluno) = 1, 'profissional em aal2 vê o aluno vinculado';
  assert app.atende_aluno('36000000-0000-0000-0000-000000000001'), 'profissional em aal2 atende';
end;
$$;
select pg_temp.sair();

-- 6. Aluno entra sem segundo fator e vê o próprio cadastro
select pg_temp.entrar('60000000-0000-0000-0000-000000000003', 'aal1');
do $$
begin
  assert (select count(*) from public.aluno) = 1, 'aluno em aal1 vê o próprio cadastro';
  assert (select count(*) from public.organizacao) = 1, 'aluno em aal1 vê a própria academia';
end;
$$;
select pg_temp.sair();

-- 7. O usuário muda o próprio nome, mas não o e-mail nem cria outro usuário
select pg_temp.entrar('60000000-0000-0000-0000-000000000003', 'aal1');
do $$
begin
  update public.usuario set nome = 'Nome Novo' where id = '60000000-0000-0000-0000-000000000003';
  assert (select nome from public.usuario where id = '60000000-0000-0000-0000-000000000003') = 'Nome Novo',
    'usuário muda o próprio nome';
  begin
    update public.usuario set email = 'outro@exemplo.test' where id = '60000000-0000-0000-0000-000000000003';
    raise exception 'usuário não pode mudar o e-mail fora do Auth';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.usuario (id, nome) values ('60000000-0000-0000-0000-000000000009', 'Falso');
    raise exception 'usuário não pode criar usuário';
  exception when insufficient_privilege then null;
  end;
end;
$$;
select pg_temp.sair();

rollback;
