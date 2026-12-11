-- Lote 3: avaliação, medidas brutas, resultados, alertas, questionários,
-- liberação médica e metas. Dados fictícios, só para teste.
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

create function pg_temp.espera_erro(comando text, codigo text, falha text)
returns void
language plpgsql
as $$
begin
  begin
    execute comando;
  exception when others then
    if sqlstate = codigo then return; end if;
    raise exception '%: erro inesperado % (%)', falha, sqlstate, sqlerrm;
  end;
  raise exception 'FALHOU: %', falha;
end;
$$;

insert into auth.users (id) values
  ('f0000000-0000-0000-0000-000000000001'), -- administrador da academia F
  ('f0000000-0000-0000-0000-000000000002'), -- profissional que atende
  ('f0000000-0000-0000-0000-000000000003'), -- outro profissional, desativado
  ('f0000000-0000-0000-0000-000000000004'), -- aluno
  ('90000000-0000-0000-0000-000000000001'); -- administrador da academia G
insert into public.usuario (id, nome) select id, 'Usuário de teste' from auth.users
  where id::text like 'f%' or id::text like '9%'
  on conflict (id) do update set nome = excluded.nome;

insert into public.organizacao (id, nome, tipo) values
  ('0f000000-0000-0000-0000-000000000000', 'Academia F', 'academia'),
  ('09000000-0000-0000-0000-000000000000', 'Academia G', 'academia');
insert into public.unidade (id, organizacao_id, nome) values
  ('1f000000-0000-0000-0000-000000000000', '0f000000-0000-0000-0000-000000000000', 'Unidade F'),
  ('19000000-0000-0000-0000-000000000000', '09000000-0000-0000-0000-000000000000', 'Unidade G');
insert into public.papel_usuario (organizacao_id, usuario_id, papel) values
  ('0f000000-0000-0000-0000-000000000000', 'f0000000-0000-0000-0000-000000000001', 'administrador'),
  ('0f000000-0000-0000-0000-000000000000', 'f0000000-0000-0000-0000-000000000002', 'profissional'),
  ('0f000000-0000-0000-0000-000000000000', 'f0000000-0000-0000-0000-000000000003', 'profissional'),
  ('0f000000-0000-0000-0000-000000000000', 'f0000000-0000-0000-0000-000000000004', 'aluno'),
  ('09000000-0000-0000-0000-000000000000', '90000000-0000-0000-0000-000000000001', 'administrador');
insert into public.profissional (id, organizacao_id, usuario_id, cref_numero, cref_regiao) values
  ('2f000000-0000-0000-0000-000000000001', '0f000000-0000-0000-0000-000000000000', 'f0000000-0000-0000-0000-000000000002', '000003', 'G-XX'),
  ('2f000000-0000-0000-0000-000000000002', '0f000000-0000-0000-0000-000000000000', 'f0000000-0000-0000-0000-000000000003', '000004', 'G-XX');
-- Desde 11/12/2026 todo profissional ativo da academia atende todos os alunos;
-- o "outro profissional" destes testes fica com o papel desativado.
update public.papel_usuario set ativo = false where usuario_id = 'f0000000-0000-0000-0000-000000000003';
insert into public.aluno (id, organizacao_id, usuario_id, nome, data_nascimento, telefone) values
  ('3f000000-0000-0000-0000-000000000001', '0f000000-0000-0000-0000-000000000000',
   'f0000000-0000-0000-0000-000000000004', 'Aluno F', '1990-01-01', '0000-0000');
insert into public.vinculo (organizacao_id, aluno_id, unidade_id, profissional_id) values
  ('0f000000-0000-0000-0000-000000000000', '3f000000-0000-0000-0000-000000000001',
   '1f000000-0000-0000-0000-000000000000', '2f000000-0000-0000-0000-000000000001');

-- 1. O profissional que atende registra a avaliação inteira
select pg_temp.entrar('f0000000-0000-0000-0000-000000000002');
insert into public.avaliacao (id, organizacao_id, aluno_id, profissional_id, unidade_id) values
  ('af000000-0000-0000-0000-000000000001', '0f000000-0000-0000-0000-000000000000',
   '3f000000-0000-0000-0000-000000000001', '2f000000-0000-0000-0000-000000000001',
   '1f000000-0000-0000-0000-000000000000');
insert into public.teste_aplicado (id, organizacao_id, avaliacao_id, protocolo, protocolo_versao) values
  ('bf000000-0000-0000-0000-000000000001', '0f000000-0000-0000-0000-000000000000',
   'af000000-0000-0000-0000-000000000001', 'medidas-repetidas-isak', '1.0.0');
-- Valores do caso de referência "dobra 2" (18,0 / 19,2 / 18,4 mm)
insert into public.medida (id, organizacao_id, teste_aplicado_id, variavel, repeticao, valor, unidade) values
  ('cf000000-0000-0000-0000-000000000001', '0f000000-0000-0000-0000-000000000000', 'bf000000-0000-0000-0000-000000000001', 'dobra_abdominal', 1, 18.0, 'mm'),
  ('cf000000-0000-0000-0000-000000000002', '0f000000-0000-0000-0000-000000000000', 'bf000000-0000-0000-0000-000000000001', 'dobra_abdominal', 2, 19.2, 'mm'),
  ('cf000000-0000-0000-0000-000000000003', '0f000000-0000-0000-0000-000000000000', 'bf000000-0000-0000-0000-000000000001', 'dobra_abdominal', 3, 18.4, 'mm');
insert into public.resultado (id, organizacao_id, teste_aplicado_id, variavel, valor, unidade, protocolo, protocolo_versao, calc_versao) values
  ('df000000-0000-0000-0000-000000000001', '0f000000-0000-0000-0000-000000000000', 'bf000000-0000-0000-0000-000000000001',
   'dobra_abdominal', 18.4, 'mm', 'medidas-repetidas-isak', '1.0.0', '0.1.0');
insert into public.alerta (id, organizacao_id, avaliacao_id, tipo, mensagem) values
  ('ef000000-0000-0000-0000-000000000001', '0f000000-0000-0000-0000-000000000000',
   'af000000-0000-0000-0000-000000000001', 'triagem', 'PAR-Q+ com resposta SIM');
do $$
begin
  assert (select count(*) from public.medida) = 3, 'profissional deveria ler as 3 medidas';
end;
$$;
select pg_temp.sair();

-- 2. Profissional desativado não vê nem grava; academia G não vê nada
select pg_temp.entrar('f0000000-0000-0000-0000-000000000003');
do $$
begin
  assert (select count(*) from public.avaliacao) = 0, 'profissional desativado não vê avaliação';
  assert (select count(*) from public.medida) = 0, 'profissional desativado não vê medidas';
  perform pg_temp.espera_erro($q$insert into public.medida (organizacao_id, teste_aplicado_id, variavel, valor, unidade)
    values ('0f000000-0000-0000-0000-000000000000', 'bf000000-0000-0000-0000-000000000001', 'dobra_abdominal', 1, 'mm')$q$,
    '42501', 'profissional desativado gravou medida');
end;
$$;
select pg_temp.sair();
select pg_temp.entrar('90000000-0000-0000-0000-000000000001');
do $$
begin
  assert (select count(*) from public.avaliacao) + (select count(*) from public.resultado) = 0,
    'academia G não vê avaliação da F';
end;
$$;
select pg_temp.sair();

-- 3. A organização vem da avaliação: não dá para gravar medida em nome de outra academia
select pg_temp.entrar('f0000000-0000-0000-0000-000000000002');
insert into public.medida (id, organizacao_id, teste_aplicado_id, variavel, repeticao, valor, unidade) values
  ('cf000000-0000-0000-0000-000000000009', '09000000-0000-0000-0000-000000000000',
   'bf000000-0000-0000-0000-000000000001', 'dobra_peitoral', 1, 12.0, 'mm');
do $$
begin
  assert (select organizacao_id from public.medida where id = 'cf000000-0000-0000-0000-000000000009')
         = '0f000000-0000-0000-0000-000000000000', 'a organização deveria vir da avaliação';
end;
$$;

-- 4. Medida não muda nem some; correção é outra medida, com motivo
do $$
begin
  perform pg_temp.espera_erro($q$update public.medida set valor = 18.1 where id = 'cf000000-0000-0000-0000-000000000001'$q$,
    '42501', 'medida alterada');
  perform pg_temp.espera_erro($q$insert into public.medida (organizacao_id, teste_aplicado_id, variavel, repeticao, valor, unidade, substitui)
    values ('0f000000-0000-0000-0000-000000000000', 'bf000000-0000-0000-0000-000000000001', 'dobra_abdominal', 1, 18.1, 'mm',
            'cf000000-0000-0000-0000-000000000001')$q$,
    '23514', 'correção sem motivo aceita');
end;
$$;
insert into public.medida (organizacao_id, teste_aplicado_id, variavel, repeticao, valor, unidade, substitui, motivo_correcao)
values ('0f000000-0000-0000-0000-000000000000', 'bf000000-0000-0000-0000-000000000001', 'dobra_abdominal', 1, 18.1, 'mm',
        'cf000000-0000-0000-0000-000000000001', 'erro de digitação');
select pg_temp.sair();
do $$
begin
  perform pg_temp.espera_erro($q$delete from public.medida where id = 'cf000000-0000-0000-0000-000000000002'$q$,
    '42501', 'medida apagada, mesmo pelo dono do banco');
end;
$$;

-- 5. Resultado só deixa de ser vigente; o valor não muda
select pg_temp.entrar('f0000000-0000-0000-0000-000000000002');
do $$
begin
  perform pg_temp.espera_erro($q$update public.resultado set valor = 18.5 where id = 'df000000-0000-0000-0000-000000000001'$q$,
    '42501', 'valor de resultado alterado');
end;
$$;
update public.resultado set vigente = false where id = 'df000000-0000-0000-0000-000000000001';

-- 6. Alerta: só o reconhecimento, uma vez
update public.alerta set reconhecido_em = now() where id = 'ef000000-0000-0000-0000-000000000001';
do $$
begin
  assert (select reconhecido_por from public.alerta where id = 'ef000000-0000-0000-0000-000000000001')
         = 'f0000000-0000-0000-0000-000000000002', 'reconhecimento deveria registrar quem reconheceu';
  perform pg_temp.espera_erro($q$update public.alerta set mensagem = 'outra' where id = 'ef000000-0000-0000-0000-000000000001'$q$,
    '42501', 'mensagem de alerta alterada');
end;
$$;

-- 7. Avaliação concluída não muda nem recebe medidas
update public.avaliacao set situacao = 'concluida' where id = 'af000000-0000-0000-0000-000000000001';
do $$
begin
  assert (select concluida_em is not null from public.avaliacao where id = 'af000000-0000-0000-0000-000000000001'),
    'conclusão deveria registrar a data';
  perform pg_temp.espera_erro($q$update public.avaliacao set modelo = 'outro' where id = 'af000000-0000-0000-0000-000000000001'$q$,
    '42501', 'avaliação concluída alterada');
  perform pg_temp.espera_erro($q$insert into public.medida (organizacao_id, teste_aplicado_id, variavel, valor, unidade)
    values ('0f000000-0000-0000-0000-000000000000', 'bf000000-0000-0000-0000-000000000001', 'dobra_coxa', 14.0, 'mm')$q$,
    '42501', 'medida gravada em avaliação concluída');
end;
$$;
select pg_temp.sair();

-- 8. Administrador: sem acesso excepcional não vê; com ele válido, vê
select pg_temp.entrar('f0000000-0000-0000-0000-000000000001');
do $$
begin
  assert (select count(*) from public.avaliacao) = 0, 'administrador sem acesso excepcional não vê avaliação';
end;
$$;
insert into public.acesso_excepcional (id, organizacao_id, aluno_id, justificativa)
values ('7f000000-0000-0000-0000-000000000001', '0f000000-0000-0000-0000-000000000000',
        '3f000000-0000-0000-0000-000000000001', 'Revisão de reclamação formal do aluno');
select pg_temp.sair();
select pg_temp.entrar('f0000000-0000-0000-0000-000000000002');
select app.liberar_acesso_excepcional('7f000000-0000-0000-0000-000000000001');
select pg_temp.sair();
select pg_temp.entrar('f0000000-0000-0000-0000-000000000004');
select app.consentir_acesso_excepcional('7f000000-0000-0000-0000-000000000001');
select pg_temp.sair();
select pg_temp.entrar('f0000000-0000-0000-0000-000000000001');
do $$
begin
  assert (select count(*) from public.avaliacao) = 1, 'administrador com acesso excepcional vê a avaliação';
  assert (select count(*) from public.medida) = 5, 'administrador com acesso excepcional vê as medidas';
end;
$$;
select pg_temp.sair();

-- 9. Aluno: não vê a avaliação antes do laudo; preenche e corrige o questionário até a validação
select pg_temp.entrar('f0000000-0000-0000-0000-000000000004');
do $$
begin
  assert (select count(*) from public.avaliacao) = 0, 'aluno só vê a avaliação depois do laudo publicado';
end;
$$;
insert into public.questionario_resposta (id, organizacao_id, aluno_id, instrumento, instrumento_versao, respostas)
values ('5f000000-0000-0000-0000-000000000001', '0f000000-0000-0000-0000-000000000000',
        '3f000000-0000-0000-0000-000000000001', 'parq_plus', '2025', '{"p1": false}');
update public.questionario_resposta set respostas = '{"p1": true}' where id = '5f000000-0000-0000-0000-000000000001';
select pg_temp.sair();
select pg_temp.entrar('f0000000-0000-0000-0000-000000000002');
update public.questionario_resposta set validado_por = auth.uid(), validado_em = now()
 where id = '5f000000-0000-0000-0000-000000000001';
select pg_temp.sair();
select pg_temp.entrar('f0000000-0000-0000-0000-000000000004');
do $$
begin
  perform pg_temp.espera_erro($q$update public.questionario_resposta set respostas = '{"p1": false}'
    where id = '5f000000-0000-0000-0000-000000000001'$q$, '42501', 'questionário validado alterado pelo aluno');
end;
$$;
select pg_temp.sair();

-- 10. Liberação médica: validade de no máximo 6 meses; o aluno lê
select pg_temp.entrar('f0000000-0000-0000-0000-000000000002');
do $$
begin
  perform pg_temp.espera_erro($q$insert into public.liberacao_medica (organizacao_id, aluno_id, conduta, medico_nome, crm, data_liberacao, valida_ate)
    values ('0f000000-0000-0000-0000-000000000000', '3f000000-0000-0000-0000-000000000001', 'supervisao_profissional',
            'Médico de teste', '000000', '2026-12-01', '2027-12-01')$q$, '23514', 'liberação com validade acima de 6 meses');
end;
$$;
insert into public.liberacao_medica (organizacao_id, aluno_id, conduta, medico_nome, crm, data_liberacao, valida_ate)
values ('0f000000-0000-0000-0000-000000000000', '3f000000-0000-0000-0000-000000000001', 'supervisao_profissional',
        'Médico de teste', '000000', '2026-12-01', '2027-06-01');
select pg_temp.sair();
select pg_temp.entrar('f0000000-0000-0000-0000-000000000004');
do $$
begin
  assert (select count(*) from public.liberacao_medica) = 1, 'aluno deveria ler a própria liberação médica';
end;
$$;
select pg_temp.sair();

rollback;
