-- Lote 5: ficha de treino, pedido de troca, registro de treino, agenda, anexos e notificações.
-- Dados fictícios, só para teste.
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

-- Próxima segunda-feira às 08:00 em São Paulo, daqui a mais de 7 dias.
create temp table quando as
select ((date_trunc('week', now() at time zone 'America/Sao_Paulo') + interval '14 days' + interval '8 hours')
        at time zone 'America/Sao_Paulo') as segunda_8h;
grant select on quando to authenticated;

insert into auth.users (id) values
  ('70000000-0000-0000-0000-000000000001'), -- administrador da academia J
  ('70000000-0000-0000-0000-000000000002'), -- profissional que atende
  ('70000000-0000-0000-0000-000000000003'), -- aluno
  ('70000000-0000-0000-0000-000000000004'); -- outro profissional, desativado
insert into public.usuario (id, nome) select id, 'Usuário de teste' from auth.users where id::text like '7%'
  on conflict (id) do update set nome = excluded.nome;
insert into public.organizacao (id, nome, tipo) values ('07000000-0000-0000-0000-000000000000', 'Academia J', 'academia');
insert into public.unidade (id, organizacao_id, nome) values
  ('17000000-0000-0000-0000-000000000000', '07000000-0000-0000-0000-000000000000', 'Unidade J');
insert into public.papel_usuario (organizacao_id, usuario_id, papel) values
  ('07000000-0000-0000-0000-000000000000', '70000000-0000-0000-0000-000000000001', 'administrador'),
  ('07000000-0000-0000-0000-000000000000', '70000000-0000-0000-0000-000000000002', 'profissional'),
  ('07000000-0000-0000-0000-000000000000', '70000000-0000-0000-0000-000000000003', 'aluno'),
  ('07000000-0000-0000-0000-000000000000', '70000000-0000-0000-0000-000000000004', 'profissional');
insert into public.profissional (id, organizacao_id, usuario_id, cref_numero, cref_regiao) values
  ('27000000-0000-0000-0000-000000000001', '07000000-0000-0000-0000-000000000000', '70000000-0000-0000-0000-000000000002', '000006', 'G-XX'),
  ('27000000-0000-0000-0000-000000000002', '07000000-0000-0000-0000-000000000000', '70000000-0000-0000-0000-000000000004', '000007', 'G-XX');
-- Desde 11/12/2026 todo profissional ativo da academia atende todos os alunos;
-- o "outro profissional" destes testes fica com o papel desativado.
update public.papel_usuario set ativo = false where usuario_id = '70000000-0000-0000-0000-000000000004';
insert into public.aluno (id, organizacao_id, usuario_id, nome, data_nascimento, telefone) values
  ('37000000-0000-0000-0000-000000000001', '07000000-0000-0000-0000-000000000000', '70000000-0000-0000-0000-000000000003', 'Aluno J', '1990-01-01', '0000-0000');
insert into public.vinculo (organizacao_id, aluno_id, unidade_id, profissional_id) values
  ('07000000-0000-0000-0000-000000000000', '37000000-0000-0000-0000-000000000001',
   '17000000-0000-0000-0000-000000000000', '27000000-0000-0000-0000-000000000001');

-- 1. O profissional monta e publica a ficha; o aluno só vê depois de publicada
select pg_temp.entrar('70000000-0000-0000-0000-000000000002');
insert into public.exercicio (id, organizacao_id, nome, grupo_muscular) values
  ('e7000000-0000-0000-0000-000000000001', '07000000-0000-0000-0000-000000000000', 'Exercício de teste', 'grupo de teste');
insert into public.ficha (id, organizacao_id, aluno_id, profissional_id, objetivo, validade_semanas) values
  ('f7000000-0000-0000-0000-000000000001', '07000000-0000-0000-0000-000000000000', '37000000-0000-0000-0000-000000000001',
   '27000000-0000-0000-0000-000000000001', 'objetivo de teste', 8);
do $$
begin
  perform pg_temp.espera_erro($q$select app.publicar_ficha('f7000000-0000-0000-0000-000000000001')$q$,
    '23514', 'publicou ficha sem exercício');
end;
$$;
insert into public.ficha_sessao (id, organizacao_id, ficha_id, nome) values
  ('57000000-0000-0000-0000-000000000001', '07000000-0000-0000-0000-000000000000', 'f7000000-0000-0000-0000-000000000001', 'A');
insert into public.ficha_item (id, organizacao_id, ficha_sessao_id, tipo, exercicio_id, series, repeticoes, carga_kg) values
  ('67000000-0000-0000-0000-000000000001', '07000000-0000-0000-0000-000000000000', '57000000-0000-0000-0000-000000000001',
   'forca', 'e7000000-0000-0000-0000-000000000001', 3, '12', 20);
select pg_temp.sair();
select pg_temp.entrar('70000000-0000-0000-0000-000000000003');
do $$
begin
  assert (select count(*) from public.ficha) = 0, 'aluno não vê ficha em rascunho';
end;
$$;
select pg_temp.sair();
select pg_temp.entrar('70000000-0000-0000-0000-000000000002');
select app.publicar_ficha('f7000000-0000-0000-0000-000000000001');
do $$
begin
  assert (select app.ficha_vence_em(f) from public.ficha f where id = 'f7000000-0000-0000-0000-000000000001')
         = (select inicio + 56 from public.ficha where id = 'f7000000-0000-0000-0000-000000000001'),
    'ficha de 8 semanas deveria vencer 56 dias após o início';
  update public.ficha_item set series = 4 where id = '67000000-0000-0000-0000-000000000001';
  assert (select series from public.ficha_item where id = '67000000-0000-0000-0000-000000000001') = 3,
    'item de ficha publicada foi alterado';
end;
$$;
select pg_temp.sair();
select pg_temp.entrar('70000000-0000-0000-0000-000000000003');
do $$
begin
  assert (select count(*) from public.ficha_item) = 1, 'aluno vê os itens da ficha publicada';
end;
$$;

-- 2. O aluno registra o treino e pede troca; o profissional responde
insert into public.registro_treino (organizacao_id, aluno_id, ficha_item_id, carga_kg, repeticoes, pse_sessao)
values ('07000000-0000-0000-0000-000000000000', '37000000-0000-0000-0000-000000000001', '67000000-0000-0000-0000-000000000001', 20, 12, 7);
insert into public.pedido_troca (id, organizacao_id, aluno_id, ficha_id, motivo)
values ('97000000-0000-0000-0000-000000000001', '07000000-0000-0000-0000-000000000000', '37000000-0000-0000-0000-000000000001',
        'f7000000-0000-0000-0000-000000000001', 'motivo de teste');
select pg_temp.sair();
select pg_temp.entrar('70000000-0000-0000-0000-000000000002');
do $$
begin
  assert (select count(*) from public.registro_treino) = 1, 'profissional vê o registro de treino';
  perform pg_temp.espera_erro($q$update public.pedido_troca set situacao = 'recusado' where id = '97000000-0000-0000-0000-000000000001'$q$,
    '23514', 'recusa sem resposta');
end;
$$;
update public.pedido_troca set situacao = 'aprovado', resposta = 'ok' where id = '97000000-0000-0000-0000-000000000001';

-- 3. Nova ficha publicada manda a anterior para o histórico
insert into public.ficha (id, organizacao_id, aluno_id, profissional_id, validade_sessoes) values
  ('f7000000-0000-0000-0000-000000000002', '07000000-0000-0000-0000-000000000000', '37000000-0000-0000-0000-000000000001',
   '27000000-0000-0000-0000-000000000001', 24);
insert into public.ficha_sessao (id, organizacao_id, ficha_id, nome) values
  ('57000000-0000-0000-0000-000000000002', '07000000-0000-0000-0000-000000000000', 'f7000000-0000-0000-0000-000000000002', 'A');
insert into public.ficha_item (organizacao_id, ficha_sessao_id, tipo, modalidade, duracao_min, zona_fc) values
  ('07000000-0000-0000-0000-000000000000', '57000000-0000-0000-0000-000000000002', 'aerobio', 'modalidade de teste', 20, 'zona de teste');
select app.publicar_ficha('f7000000-0000-0000-0000-000000000002', 'progressão');
do $$
begin
  assert (select situacao from public.ficha where id = 'f7000000-0000-0000-0000-000000000001') = 'substituida',
    'a ficha anterior deveria ir para o histórico';
  assert (select substitui from public.ficha where id = 'f7000000-0000-0000-0000-000000000002')
         = 'f7000000-0000-0000-0000-000000000001', 'a nova ficha deveria apontar a anterior';
end;
$$;
select pg_temp.sair();

-- ... e nem o dono do banco altera item de ficha publicada (regra do gatilho, além do RLS)
do $$
begin
  perform pg_temp.espera_erro($q$update public.ficha_item set series = 4 where id = '67000000-0000-0000-0000-000000000001'$q$,
    '42501', 'item de ficha publicada alterado fora do app');
end;
$$;

-- 4. Profissional desativado não vê nem monta ficha
select pg_temp.entrar('70000000-0000-0000-0000-000000000004');
do $$
begin
  assert (select count(*) from public.ficha) = 0, 'profissional desativado não vê a ficha';
  perform pg_temp.espera_erro($q$insert into public.ficha (organizacao_id, aluno_id, profissional_id, validade_semanas)
    values ('07000000-0000-0000-0000-000000000000', '37000000-0000-0000-0000-000000000001', '27000000-0000-0000-0000-000000000002', 4)$q$,
    '42501', 'profissional desativado criou ficha');
end;
$$;
select pg_temp.sair();

-- 5. Agenda: política, tipo e disponibilidade
select pg_temp.entrar('70000000-0000-0000-0000-000000000001');
insert into public.politica_agenda (organizacao_id, antecedencia_min_horas, limite_remarcacoes, exige_aprovacao)
values ('07000000-0000-0000-0000-000000000000', 24, 1, true);
insert into public.tipo_atendimento (id, organizacao_id, nome, duracao_min)
values ('d7000000-0000-0000-0000-000000000001', '07000000-0000-0000-0000-000000000000', 'Reavaliação', 60);
select pg_temp.sair();
select pg_temp.entrar('70000000-0000-0000-0000-000000000002');
insert into public.disponibilidade (organizacao_id, profissional_id, unidade_id, dia_semana, inicio, fim)
values ('07000000-0000-0000-0000-000000000000', '27000000-0000-0000-0000-000000000001', '17000000-0000-0000-0000-000000000000', 1, '07:00', '12:00');
select pg_temp.sair();

-- 6. O aluno marca dentro da disponibilidade; com aprovação exigida, fica "solicitado"
select pg_temp.entrar('70000000-0000-0000-0000-000000000003');
insert into public.agendamento (id, organizacao_id, aluno_id, profissional_id, unidade_id, tipo_atendimento_id, periodo)
select 'b7000000-0000-0000-0000-000000000001', '07000000-0000-0000-0000-000000000000', '37000000-0000-0000-0000-000000000001',
       '27000000-0000-0000-0000-000000000001', '17000000-0000-0000-0000-000000000000', 'd7000000-0000-0000-0000-000000000001',
       tstzrange(segunda_8h, segunda_8h + interval '60 minutes') from quando;
do $$
begin
  assert (select situacao from public.agendamento where id = 'b7000000-0000-0000-0000-000000000001') = 'solicitado',
    'com aprovação exigida o agendamento fica solicitado';
  -- fora da disponibilidade (13h)
  perform pg_temp.espera_erro($q$insert into public.agendamento (organizacao_id, aluno_id, profissional_id, unidade_id, tipo_atendimento_id, periodo)
    select '07000000-0000-0000-0000-000000000000', '37000000-0000-0000-0000-000000000001', '27000000-0000-0000-0000-000000000001',
           '17000000-0000-0000-0000-000000000000', 'd7000000-0000-0000-0000-000000000001',
           tstzrange(segunda_8h + interval '5 hours', segunda_8h + interval '6 hours') from quando$q$,
    '23514', 'marcou fora da disponibilidade');
  -- duração diferente do tipo
  perform pg_temp.espera_erro($q$insert into public.agendamento (organizacao_id, aluno_id, profissional_id, unidade_id, tipo_atendimento_id, periodo)
    select '07000000-0000-0000-0000-000000000000', '37000000-0000-0000-0000-000000000001', '27000000-0000-0000-0000-000000000001',
           '17000000-0000-0000-0000-000000000000', 'd7000000-0000-0000-0000-000000000001',
           tstzrange(segunda_8h + interval '2 hours', segunda_8h + interval '2 hours 30 minutes') from quando$q$,
    '23514', 'duração diferente do tipo');
  -- sobreposição com o próprio horário
  perform pg_temp.espera_erro($q$insert into public.agendamento (organizacao_id, aluno_id, profissional_id, unidade_id, tipo_atendimento_id, periodo)
    select '07000000-0000-0000-0000-000000000000', '37000000-0000-0000-0000-000000000001', '27000000-0000-0000-0000-000000000001',
           '17000000-0000-0000-0000-000000000000', 'd7000000-0000-0000-0000-000000000001',
           tstzrange(segunda_8h + interval '30 minutes', segunda_8h + interval '90 minutes') from quando$q$,
    '23P01', 'dois atendimentos ao mesmo tempo');
end;
$$;

-- 7. Remarcar uma vez é permitido; a segunda passa do limite da política
update public.agendamento set periodo = (select tstzrange(segunda_8h + interval '1 hour', segunda_8h + interval '2 hours') from quando)
 where id = 'b7000000-0000-0000-0000-000000000001';
do $$
begin
  assert (select remarcacoes from public.agendamento where id = 'b7000000-0000-0000-0000-000000000001') = 1,
    'remarcação deveria ser contada';
  perform pg_temp.espera_erro($q$update public.agendamento set periodo = (select tstzrange(segunda_8h + interval '2 hours', segunda_8h + interval '3 hours') from quando)
    where id = 'b7000000-0000-0000-0000-000000000001'$q$, '23514', 'passou do limite de remarcações');
  perform pg_temp.espera_erro($q$update public.agendamento set situacao = 'presente' where id = 'b7000000-0000-0000-0000-000000000001'$q$,
    '42501', 'aluno marcou a própria presença');
end;
$$;
update public.agendamento set situacao = 'cancelado' where id = 'b7000000-0000-0000-0000-000000000001';
select pg_temp.sair();

-- 8. Bloqueio do profissional impede o horário
select pg_temp.entrar('70000000-0000-0000-0000-000000000002');
insert into public.bloqueio_agenda (organizacao_id, profissional_id, periodo, motivo)
select '07000000-0000-0000-0000-000000000000', '27000000-0000-0000-0000-000000000001',
       tstzrange(segunda_8h - interval '1 hour', segunda_8h + interval '4 hours'), 'folga' from quando;
select pg_temp.sair();
select pg_temp.entrar('70000000-0000-0000-0000-000000000003');
do $$
begin
  perform pg_temp.espera_erro($q$insert into public.agendamento (organizacao_id, aluno_id, profissional_id, unidade_id, tipo_atendimento_id, periodo)
    select '07000000-0000-0000-0000-000000000000', '37000000-0000-0000-0000-000000000001', '27000000-0000-0000-0000-000000000001',
           '17000000-0000-0000-0000-000000000000', 'd7000000-0000-0000-0000-000000000001',
           tstzrange(segunda_8h, segunda_8h + interval '60 minutes') from quando$q$,
    '23514', 'marcou em horário bloqueado');
  assert (select count(*) from public.bloqueio_agenda) = 0, 'aluno não vê o motivo dos bloqueios';
end;
$$;
select pg_temp.sair();

-- 9. Anexos: caminho dentro da academia; não podem ser alterados
select pg_temp.entrar('70000000-0000-0000-0000-000000000002');
do $$
begin
  perform pg_temp.espera_erro($q$insert into public.anexo (organizacao_id, aluno_id, entidade, caminho, tipo_mime, hash)
    values ('07000000-0000-0000-0000-000000000000', '37000000-0000-0000-0000-000000000001', 'exame',
            'outra-academia/arquivo.pdf', 'application/pdf', repeat('a', 64))$q$, '23514', 'anexo fora da pasta da academia');
end;
$$;
insert into public.anexo (id, organizacao_id, aluno_id, entidade, caminho, tipo_mime, hash)
values ('a7000000-0000-0000-0000-000000000001', '07000000-0000-0000-0000-000000000000', '37000000-0000-0000-0000-000000000001',
        'exame', '07000000-0000-0000-0000-000000000000/37000000-0000-0000-0000-000000000001/exame.pdf', 'application/pdf', repeat('a', 64));
select pg_temp.sair();
select pg_temp.entrar('70000000-0000-0000-0000-000000000004');
do $$
begin
  assert (select count(*) from public.anexo) = 0, 'profissional desativado não vê o anexo do aluno';
end;
$$;
select pg_temp.sair();

-- 10. Notificação: só o evento e o link; o usuário só marca como lida
insert into public.notificacao (id, organizacao_id, usuario_id, evento, link, canal)
values ('c7000000-0000-0000-0000-000000000001', '07000000-0000-0000-0000-000000000000',
        '70000000-0000-0000-0000-000000000003', 'laudo_disponivel', '/laudos', 'push');
select pg_temp.entrar('70000000-0000-0000-0000-000000000003');
update public.notificacao set lida_em = now() where id = 'c7000000-0000-0000-0000-000000000001';
do $$
begin
  assert (select lida_em is not null from public.notificacao), 'notificação deveria ficar lida';
  perform pg_temp.espera_erro($q$update public.notificacao set evento = 'ficha_a_vencer'$q$, '42501', 'usuário alterou a notificação');
end;
$$;
select pg_temp.sair();

rollback;
