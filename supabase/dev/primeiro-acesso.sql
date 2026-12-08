-- Só para o projeto de DESENVOLVIMENTO. Dá papéis a contas de teste já criadas
-- em Authentication → Users, para testar o login no app. Rode no SQL Editor
-- trocando os e-mails. Dados fictícios: nunca use dados reais de alunos.
do $$
declare
  org uuid;
  uni uuid;
  equipe uuid := (select id from auth.users where email = 'TROQUE-equipe@exemplo.com');
  aluno_usuario uuid := (select id from auth.users where email = 'TROQUE-aluno@exemplo.com');
begin
  if equipe is null then
    raise exception 'Crie primeiro a conta da equipe em Authentication → Users';
  end if;

  insert into public.organizacao (nome, tipo) values ('Academia de Teste', 'academia') returning id into org;
  insert into public.unidade (organizacao_id, nome) values (org, 'Unidade de Teste') returning id into uni;
  insert into public.papel_usuario (organizacao_id, usuario_id, papel) values (org, equipe, 'administrador');

  if aluno_usuario is not null then
    insert into public.papel_usuario (organizacao_id, usuario_id, papel) values (org, aluno_usuario, 'aluno');
    insert into public.aluno (organizacao_id, usuario_id, nome, data_nascimento)
    values (org, aluno_usuario, 'Aluno de Teste', '1990-01-01');
  end if;
end;
$$;
