-- Cadastro do aluno (M3-01) e liberação do acesso ao app (M1-09).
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
  ('95000000-0000-0000-0000-000000000001', 'admin.a@exemplo.test'),
  ('95000000-0000-0000-0000-000000000002', 'prof1.a@exemplo.test'),
  ('95000000-0000-0000-0000-000000000003', 'prof2.a@exemplo.test'),
  ('95000000-0000-0000-0000-000000000004', 'aluno1@exemplo.test'),
  ('95000000-0000-0000-0000-000000000005', 'aluno2@exemplo.test'),
  ('95000000-0000-0000-0000-000000000006', 'prof.b@exemplo.test');

insert into public.organizacao (id, nome, tipo) values
  ('09500000-0000-0000-0000-00000000000a', 'Academia A', 'academia'),
  ('09500000-0000-0000-0000-00000000000b', 'Academia B', 'academia');
insert into public.unidade (id, organizacao_id, nome) values
  ('19500000-0000-0000-0000-00000000000a', '09500000-0000-0000-0000-00000000000a', 'Unidade A'),
  ('19500000-0000-0000-0000-00000000000b', '09500000-0000-0000-0000-00000000000b', 'Unidade B');
insert into public.papel_usuario (organizacao_id, usuario_id, papel) values
  ('09500000-0000-0000-0000-00000000000a', '95000000-0000-0000-0000-000000000001', 'administrador'),
  ('09500000-0000-0000-0000-00000000000a', '95000000-0000-0000-0000-000000000002', 'profissional'),
  ('09500000-0000-0000-0000-00000000000a', '95000000-0000-0000-0000-000000000003', 'profissional'),
  ('09500000-0000-0000-0000-00000000000b', '95000000-0000-0000-0000-000000000006', 'profissional');
insert into public.profissional (id, organizacao_id, usuario_id, cref_numero, cref_regiao) values
  ('29500000-0000-0000-0000-000000000002', '09500000-0000-0000-0000-00000000000a', '95000000-0000-0000-0000-000000000002', '000001', 'G-XX'),
  ('29500000-0000-0000-0000-000000000003', '09500000-0000-0000-0000-00000000000a', '95000000-0000-0000-0000-000000000003', '000002', 'G-XX'),
  ('29500000-0000-0000-0000-000000000006', '09500000-0000-0000-0000-00000000000b', '95000000-0000-0000-0000-000000000006', '000003', 'G-XX');

-- 1. Cadastro sem nenhum contato é recusado
do $$
begin
  begin
    insert into public.aluno (organizacao_id, nome, data_nascimento, email, telefone)
    values ('09500000-0000-0000-0000-00000000000a', 'Sem contato', '1990-01-01', ' ', null);
    raise exception 'FALHOU: aluno sem contato cadastrado';
  exception when check_violation then null;
  end;
end;
$$;

-- 2. O profissional cadastra o aluno sem profissional responsável (opcional desde 11/12/2026)
select pg_temp.entrar('95000000-0000-0000-0000-000000000002');
create temp table ids (nome text primary key, id uuid);
grant all on ids to authenticated;
insert into ids values ('adulto', public.cadastrar_aluno(
  '09500000-0000-0000-0000-00000000000a', '19500000-0000-0000-0000-00000000000a',
  '  Aluno Adulto ', '1990-05-20', 'F', p_email => ' Aluno1@Exemplo.test ', p_nome_social => 'Ana'));
do $$
declare
  a public.aluno%rowtype;
begin
  select * into a from public.aluno where id = (select id from ids where nome = 'adulto');
  assert found, 'o profissional vê o aluno que cadastrou';
  assert a.nome = 'Aluno Adulto' and a.email = 'aluno1@exemplo.test' and a.nome_social = 'Ana',
    'nome sem espaços, e-mail em minúsculas, nome social guardado';
  assert (select profissional_id from public.vinculo where aluno_id = a.id and situacao = 'ativo') is null,
    'vínculo com a unidade, sem profissional responsável';
end;
$$;

-- 3. O profissional pode indicar outro profissional da academia como responsável,
-- mas não um de outra academia
insert into ids values ('com_resp', public.cadastrar_aluno('09500000-0000-0000-0000-00000000000a',
  '19500000-0000-0000-0000-00000000000a', 'Com responsável', '1990-01-01', 'M', p_telefone => '0000-0000',
  p_profissional => '29500000-0000-0000-0000-000000000003'));
do $$
begin
  assert (select profissional_id from public.vinculo where aluno_id = (select id from ids where nome = 'com_resp'))
    = '29500000-0000-0000-0000-000000000003', 'responsável indicado gravado';
  begin
    perform public.cadastrar_aluno('09500000-0000-0000-0000-00000000000a', '19500000-0000-0000-0000-00000000000a',
      'Outro', '1990-01-01', 'M', p_telefone => '0000-0000', p_profissional => '29500000-0000-0000-0000-000000000006');
    raise exception 'FALHOU: responsável de outra academia';
  exception when check_violation then null;
  end;
end;
$$;

-- 4. Menor de 18 anos só com responsável legal
do $$
begin
  begin
    perform public.cadastrar_aluno('09500000-0000-0000-0000-00000000000a', '19500000-0000-0000-0000-00000000000a',
      'Menor', (current_date - interval '12 years')::date, 'M', p_telefone => '0000-0000');
    raise exception 'FALHOU: menor cadastrado sem responsável';
  exception when sqlstate 'PP003' then null;
  end;
end;
$$;
insert into ids values ('menor', public.cadastrar_aluno(
  '09500000-0000-0000-0000-00000000000a', '19500000-0000-0000-0000-00000000000a',
  'Menor', (current_date - interval '12 years')::date, 'M', p_telefone => '0000-0000',
  p_responsavel_nome => 'Responsável Fictício', p_responsavel_parentesco => 'mãe'));
do $$
begin
  assert (select count(*) from public.responsavel_legal
          where aluno_id = (select id from ids where nome = 'menor') and parentesco = 'mãe') = 1,
    'responsável legal gravado junto com o menor';
end;
$$;
select pg_temp.sair();

-- 5. Profissional de outra academia não cadastra na academia A
select pg_temp.entrar('95000000-0000-0000-0000-000000000006');
do $$
begin
  begin
    perform public.cadastrar_aluno('09500000-0000-0000-0000-00000000000a', '19500000-0000-0000-0000-00000000000a',
      'Intruso', '1990-01-01', 'M', p_telefone => '0000-0000', p_profissional => '29500000-0000-0000-0000-000000000006');
    raise exception 'FALHOU: cadastro em outra academia';
  exception when insufficient_privilege or check_violation then null;
  end;
end;
$$;
select pg_temp.sair();

-- 6. Administrador sem cadastro de profissional cadastra com ou sem responsável
select pg_temp.entrar('95000000-0000-0000-0000-000000000001');
select public.cadastrar_aluno('09500000-0000-0000-0000-00000000000a', '19500000-0000-0000-0000-00000000000a',
  'Sem profissional', '1990-01-01', 'M', p_telefone => '0000-0000');
insert into ids values ('do_prof2', public.cadastrar_aluno(
  '09500000-0000-0000-0000-00000000000a', '19500000-0000-0000-0000-00000000000a',
  'Aluno do Prof 2', '1985-01-01', 'M', p_email => 'aluno2@exemplo.test',
  p_profissional => '29500000-0000-0000-0000-000000000003'));
select pg_temp.sair();

-- 7. Liberação: sem segundo fator, nem quem administra libera
select pg_temp.entrar('95000000-0000-0000-0000-000000000001', 'aal1');
do $$
begin
  begin
    perform public.liberar_acesso_do_aluno((select id from ids where nome = 'adulto'), '95000000-0000-0000-0000-000000000004');
    raise exception 'FALHOU: liberação sem segundo fator';
  exception when insufficient_privilege then null;
  end;
end;
$$;
select pg_temp.sair();

-- 8. Profissional de outra academia não libera
select pg_temp.entrar('95000000-0000-0000-0000-000000000006');
do $$
begin
  begin
    perform public.liberar_acesso_do_aluno((select id from ids where nome = 'adulto'), '95000000-0000-0000-0000-000000000004');
    raise exception 'FALHOU: liberação por profissional de outra academia';
  exception when insufficient_privilege then null;
  end;
end;
$$;
select pg_temp.sair();

-- 9. Um profissional da academia libera o adulto; repetir não duplica
select pg_temp.entrar('95000000-0000-0000-0000-000000000002');
select public.liberar_acesso_do_aluno((select id from ids where nome = 'adulto'), '95000000-0000-0000-0000-000000000004');
select public.liberar_acesso_do_aluno((select id from ids where nome = 'adulto'), '95000000-0000-0000-0000-000000000004');
do $$
begin
  assert (select count(*) from public.acesso_do_aluno
          where aluno_id = (select id from ids where nome = 'adulto') and revogado_em is null) = 1,
    'uma liberação em aberto';
  assert (select liberado_por from public.acesso_do_aluno where aluno_id = (select id from ids where nome = 'adulto'))
    = '95000000-0000-0000-0000-000000000002', 'liberação registra quem liberou';
  begin
    perform public.liberar_acesso_do_aluno((select id from ids where nome = 'menor'), '95000000-0000-0000-0000-000000000005');
    raise exception 'FALHOU: menor liberado sem consentimento do responsável';
  exception when sqlstate 'PP004' then null;
  end;
  begin
    insert into public.acesso_do_aluno (organizacao_id, aluno_id, usuario_id)
    values ('09500000-0000-0000-0000-00000000000a', (select id from ids where nome = 'adulto'), '95000000-0000-0000-0000-000000000004');
    raise exception 'FALHOU: histórico gravado fora da função';
  exception when insufficient_privilege then null;
  end;
end;
$$;
select pg_temp.sair();

-- 10. Uma conta não vira dois alunos na mesma academia
select pg_temp.entrar('95000000-0000-0000-0000-000000000001');
do $$
begin
  begin
    perform public.liberar_acesso_do_aluno((select id from ids where nome = 'do_prof2'), '95000000-0000-0000-0000-000000000004');
    raise exception 'FALHOU: mesma conta para dois alunos';
  exception when sqlstate 'PP005' then null;
  end;
end;
$$;
select pg_temp.sair();

-- 11. O aluno liberado vê o próprio cadastro
select pg_temp.entrar('95000000-0000-0000-0000-000000000004', 'aal1');
do $$
begin
  assert (select count(*) from public.aluno) = 1, 'o aluno liberado vê só o próprio cadastro';
  assert (select count(*) from public.acesso_do_aluno) = 0, 'o aluno não lê o histórico de liberação';
end;
$$;
select pg_temp.sair();

-- 12. Revogar bloqueia o acesso sem apagar dados
select pg_temp.entrar('95000000-0000-0000-0000-000000000002');
select public.revogar_acesso_do_aluno((select id from ids where nome = 'adulto'));
select pg_temp.sair();
select pg_temp.entrar('95000000-0000-0000-0000-000000000004', 'aal1');
do $$
begin
  assert (select count(*) from public.aluno) = 0, 'aluno revogado não vê mais o cadastro';
end;
$$;
select pg_temp.sair();
do $$
begin
  assert (select usuario_id from public.aluno where id = (select id from ids where nome = 'adulto'))
    = '95000000-0000-0000-0000-000000000004', 'a ligação com a conta continua';
  assert not (select ativo from public.papel_usuario
              where usuario_id = '95000000-0000-0000-0000-000000000004' and papel = 'aluno'), 'papel inativo';
  assert (select revogado_por from public.acesso_do_aluno where aluno_id = (select id from ids where nome = 'adulto'))
    = '95000000-0000-0000-0000-000000000002', 'revogação registra quem revogou';
end;
$$;

-- 13. Liberar de novo abre um novo período no histórico
select pg_temp.entrar('95000000-0000-0000-0000-000000000001');
select public.liberar_acesso_do_aluno((select id from ids where nome = 'adulto'), '95000000-0000-0000-0000-000000000004');
do $$
begin
  assert (select count(*) from public.acesso_do_aluno where aluno_id = (select id from ids where nome = 'adulto')) = 2,
    'dois períodos de acesso';
end;
$$;
select pg_temp.sair();

-- 14. Outra academia não lê o histórico nem revoga
select pg_temp.entrar('95000000-0000-0000-0000-000000000006');
do $$
begin
  assert (select count(*) from public.acesso_do_aluno) = 0, 'outra academia não lê o histórico';
  begin
    perform public.revogar_acesso_do_aluno((select id from ids where nome = 'adulto'));
    raise exception 'FALHOU: revogação por outra academia';
  exception when insufficient_privilege then null;
  end;
end;
$$;
select pg_temp.sair();

rollback;
