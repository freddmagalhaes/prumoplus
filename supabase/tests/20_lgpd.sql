-- Lote 2: consentimentos, menores, acesso excepcional, direitos do titular,
-- suporte da equipe PrumoPlus e contato do aluno. Dados fictícios, só para teste.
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

-- Pessoas
insert into auth.users (id) values
  ('c0000000-0000-0000-0000-000000000001'), -- administrador da academia C
  ('c0000000-0000-0000-0000-000000000002'), -- profissional da C
  ('c0000000-0000-0000-0000-000000000003'), -- aluno adulto da C
  ('c0000000-0000-0000-0000-000000000004'), -- responsável pelo aluno menor
  ('d0000000-0000-0000-0000-000000000001'), -- administrador da academia D
  ('e0000000-0000-0000-0000-000000000001'); -- membro da equipe PrumoPlus
insert into public.usuario (id, nome) select id, 'Usuário de teste' from auth.users
  where id::text like 'c%' or id::text like 'd%' or id::text like 'e%'
  on conflict (id) do update set nome = excluded.nome;

insert into public.organizacao (id, nome, tipo) values
  ('0c000000-0000-0000-0000-000000000000', 'Academia C', 'academia'),
  ('0d000000-0000-0000-0000-000000000000', 'Academia D', 'academia');
insert into public.unidade (id, organizacao_id, nome) values
  ('1c000000-0000-0000-0000-000000000000', '0c000000-0000-0000-0000-000000000000', 'Unidade C');
insert into public.papel_usuario (organizacao_id, usuario_id, papel) values
  ('0c000000-0000-0000-0000-000000000000', 'c0000000-0000-0000-0000-000000000001', 'administrador'),
  ('0c000000-0000-0000-0000-000000000000', 'c0000000-0000-0000-0000-000000000002', 'profissional'),
  ('0c000000-0000-0000-0000-000000000000', 'c0000000-0000-0000-0000-000000000003', 'aluno'),
  ('0c000000-0000-0000-0000-000000000000', 'c0000000-0000-0000-0000-000000000004', 'responsavel'),
  ('0d000000-0000-0000-0000-000000000000', 'd0000000-0000-0000-0000-000000000001', 'administrador');
insert into public.profissional (id, organizacao_id, usuario_id, cref_numero, cref_regiao) values
  ('2c000000-0000-0000-0000-000000000001', '0c000000-0000-0000-0000-000000000000', 'c0000000-0000-0000-0000-000000000002', '000002', 'G-XX');
insert into public.equipe_suporte (usuario_id, nome) values ('e0000000-0000-0000-0000-000000000001', 'Suporte');

-- Alunos: um adulto e um de 12 anos (com responsável)
insert into public.aluno (id, organizacao_id, usuario_id, nome, data_nascimento, telefone) values
  ('3c000000-0000-0000-0000-000000000001', '0c000000-0000-0000-0000-000000000000', 'c0000000-0000-0000-0000-000000000003',
   'Aluno adulto', current_date - interval '30 years', '0000-0000'),
  ('3c000000-0000-0000-0000-000000000002', '0c000000-0000-0000-0000-000000000000', null,
   'Aluno menor', current_date - interval '12 years', '0000-0000');
insert into public.vinculo (organizacao_id, aluno_id, unidade_id, profissional_id) values
  ('0c000000-0000-0000-0000-000000000000', '3c000000-0000-0000-0000-000000000001', '1c000000-0000-0000-0000-000000000000', '2c000000-0000-0000-0000-000000000001'),
  ('0c000000-0000-0000-0000-000000000000', '3c000000-0000-0000-0000-000000000002', '1c000000-0000-0000-0000-000000000000', '2c000000-0000-0000-0000-000000000001');
insert into public.responsavel_legal (id, organizacao_id, aluno_id, usuario_id, nome, parentesco) values
  ('4c000000-0000-0000-0000-000000000001', '0c000000-0000-0000-0000-000000000000', '3c000000-0000-0000-0000-000000000002',
   'c0000000-0000-0000-0000-000000000004', 'Responsável', 'mãe');

-- 1. Menor de 6 anos não é cadastrado
do $$
begin
  begin
    insert into public.aluno (organizacao_id, nome, data_nascimento, telefone)
    values ('0c000000-0000-0000-0000-000000000000', 'Criança', current_date - interval '5 years', '0000-0000');
    raise exception 'FALHOU: menor de 6 anos cadastrado';
  exception when check_violation then null;
  end;
end;
$$;

-- 2. Administrador cria termo; o texto não pode mudar depois
select pg_temp.entrar('c0000000-0000-0000-0000-000000000001');
insert into public.termo_versao (id, organizacao_id, finalidade, versao, texto) values
  ('5c000000-0000-0000-0000-000000000001', '0c000000-0000-0000-0000-000000000000', 'avaliacao', '1.0', 'Texto de teste do termo de avaliação.'),
  ('5c000000-0000-0000-0000-000000000002', '0c000000-0000-0000-0000-000000000000', 'fotos_posturais', '1.0', 'Texto de teste do termo de fotos.');
select pg_temp.sair();
do $$
begin
  assert (select length(hash) from public.termo_versao where id = '5c000000-0000-0000-0000-000000000001') = 64,
    'o hash do texto deveria ser gravado';
  begin
    update public.termo_versao set texto = 'Outro texto' where id = '5c000000-0000-0000-0000-000000000001';
    raise exception 'FALHOU: texto de termo alterado';
  exception when insufficient_privilege then null;
  end;
end;
$$;

-- 3. Profissional coleta presencialmente o consentimento do adulto
select pg_temp.entrar('c0000000-0000-0000-0000-000000000002');
insert into public.consentimento (id, organizacao_id, aluno_id, termo_versao_id, assinado_como) values
  ('6c000000-0000-0000-0000-000000000001', '0c000000-0000-0000-0000-000000000000',
   '3c000000-0000-0000-0000-000000000001', '5c000000-0000-0000-0000-000000000001', 'aluno');
do $$
begin
  assert app.tem_consentimento('3c000000-0000-0000-0000-000000000001', 'avaliacao'), 'consentimento deveria valer';
  assert not app.tem_consentimento('3c000000-0000-0000-0000-000000000001', 'fotos_posturais'), 'fotos não consentidas';
end;
$$;
select pg_temp.sair();

-- 4. Menor: consentimento assinado como aluno é recusado; pelo responsável, aceito
select pg_temp.entrar('c0000000-0000-0000-0000-000000000002');
do $$
begin
  begin
    insert into public.consentimento (organizacao_id, aluno_id, termo_versao_id, assinado_como)
    values ('0c000000-0000-0000-0000-000000000000', '3c000000-0000-0000-0000-000000000002',
            '5c000000-0000-0000-0000-000000000001', 'aluno');
    raise exception 'FALHOU: menor assinou o próprio consentimento';
  exception when check_violation then null;
  end;
end;
$$;
select pg_temp.sair();
select pg_temp.entrar('c0000000-0000-0000-0000-000000000004');
insert into public.consentimento (organizacao_id, aluno_id, termo_versao_id, assinado_como, responsavel_id)
values ('0c000000-0000-0000-0000-000000000000', '3c000000-0000-0000-0000-000000000002',
        '5c000000-0000-0000-0000-000000000001', 'responsavel', '4c000000-0000-0000-0000-000000000001');
select pg_temp.sair();

-- 5. O aluno revoga o próprio consentimento, mas não altera outro campo nem revoga duas vezes
select pg_temp.entrar('c0000000-0000-0000-0000-000000000003');
update public.consentimento set revogado_em = now() where id = '6c000000-0000-0000-0000-000000000001';
do $$
begin
  assert not app.tem_consentimento('3c000000-0000-0000-0000-000000000001', 'avaliacao'), 'revogação deveria valer';
  begin
    update public.consentimento set revogado_em = now() + interval '1 day'
     where id = '6c000000-0000-0000-0000-000000000001';
    raise exception 'FALHOU: consentimento revogado duas vezes';
  exception when insufficient_privilege then null;
  end;
end;
$$;
select pg_temp.sair();

-- 6. Acesso excepcional: só vale com liberação do profissional e consentimento do aluno
select pg_temp.entrar('c0000000-0000-0000-0000-000000000001');
insert into public.acesso_excepcional (id, organizacao_id, aluno_id, justificativa)
values ('7c000000-0000-0000-0000-000000000001', '0c000000-0000-0000-0000-000000000000',
        '3c000000-0000-0000-0000-000000000001', 'Conferência de reclamação formal do aluno');
do $$
begin
  assert not app.acesso_excepcional_valido('3c000000-0000-0000-0000-000000000001'), 'sem aprovações não vale';
end;
$$;
select pg_temp.sair();
select pg_temp.entrar('c0000000-0000-0000-0000-000000000003');
do $$
begin
  begin
    perform app.liberar_acesso_excepcional('7c000000-0000-0000-0000-000000000001');
    raise exception 'FALHOU: aluno liberou como profissional';
  exception when insufficient_privilege then null;
  end;
end;
$$;
select app.consentir_acesso_excepcional('7c000000-0000-0000-0000-000000000001');
select pg_temp.sair();
select pg_temp.entrar('c0000000-0000-0000-0000-000000000001');
do $$
begin
  assert not app.acesso_excepcional_valido('3c000000-0000-0000-0000-000000000001'), 'falta a liberação do profissional';
end;
$$;
select pg_temp.sair();
select pg_temp.entrar('c0000000-0000-0000-0000-000000000002');
select app.liberar_acesso_excepcional('7c000000-0000-0000-0000-000000000001');
select pg_temp.sair();
select pg_temp.entrar('c0000000-0000-0000-0000-000000000001');
do $$
begin
  assert app.acesso_excepcional_valido('3c000000-0000-0000-0000-000000000001'), 'com as duas aprovações deveria valer';
  assert (select expira_em - greatest(liberado_em, consentido_em) from public.acesso_excepcional
          where id = '7c000000-0000-0000-0000-000000000001') = interval '24 hours', 'validade deveria ser 24 h';
end;
$$;
select pg_temp.sair();
-- ... e deixa de valer depois de 24 h
update public.acesso_excepcional set expira_em = now() - interval '1 second'
 where id = '7c000000-0000-0000-0000-000000000001';
select pg_temp.entrar('c0000000-0000-0000-0000-000000000001');
do $$
begin
  assert not app.acesso_excepcional_valido('3c000000-0000-0000-0000-000000000001'), 'acesso vencido não vale';
end;
$$;
select pg_temp.sair();

-- 7. Direitos do titular: o aluno abre; a outra academia não vê; o administrador atende
select pg_temp.entrar('c0000000-0000-0000-0000-000000000003');
insert into public.solicitacao_titular (id, organizacao_id, aluno_id, tipo)
values ('8c000000-0000-0000-0000-000000000001', '0c000000-0000-0000-0000-000000000000',
        '3c000000-0000-0000-0000-000000000001', 'portabilidade');
select pg_temp.sair();
select pg_temp.entrar('d0000000-0000-0000-0000-000000000001');
do $$
begin
  assert (select count(*) from public.solicitacao_titular) = 0, 'academia D não pode ver pedidos da C';
  assert (select count(*) from public.consentimento) = 0, 'academia D não pode ver consentimentos da C';
end;
$$;
select pg_temp.sair();
select pg_temp.entrar('c0000000-0000-0000-0000-000000000001');
update public.solicitacao_titular set situacao = 'atendida', atendido_em = now(), atendido_por = auth.uid()
 where id = '8c000000-0000-0000-0000-000000000001';
do $$
begin
  assert (select situacao from public.solicitacao_titular where id = '8c000000-0000-0000-0000-000000000001') = 'atendida',
    'administrador deveria atender o pedido';
end;
$$;
select pg_temp.sair();

-- 8. Suporte: lê com segundo fator e motivo, e cada leitura fica na auditoria
select pg_temp.entrar('e0000000-0000-0000-0000-000000000001', 'aal1');
do $$
begin
  begin
    perform app.suporte_ler_aluno('3c000000-0000-0000-0000-000000000001', 'Investigar falha no envio de anexo');
    raise exception 'FALHOU: suporte leu sem segundo fator';
  exception when insufficient_privilege then null;
  end;
end;
$$;
select pg_temp.sair();
select pg_temp.entrar('e0000000-0000-0000-0000-000000000001', 'aal2');
do $$
declare
  dados jsonb;
begin
  begin
    perform app.suporte_ler_aluno('3c000000-0000-0000-0000-000000000001', 'erro');
    raise exception 'FALHOU: suporte leu sem motivo suficiente';
  exception when invalid_parameter_value then null;
  end;
  dados := app.suporte_ler_aluno('3c000000-0000-0000-0000-000000000001', 'Investigar falha no envio de anexo');
  assert dados -> 'aluno' ->> 'nome' = 'Aluno adulto', 'suporte deveria ler o cadastro';
  assert jsonb_array_length(dados -> 'consentimentos') = 1, 'suporte deveria ler os consentimentos';
end;
$$;
select pg_temp.sair();
do $$
begin
  assert exists (select 1 from public.auditoria
                 where acao = 'acessar' and usuario_id = 'e0000000-0000-0000-0000-000000000001'
                   and motivo = 'Investigar falha no envio de anexo'),
    'a leitura de suporte deveria estar na auditoria com o motivo';
end;
$$;
-- ... e quem não é da equipe não usa a função, mesmo com segundo fator
select pg_temp.entrar('c0000000-0000-0000-0000-000000000001', 'aal2');
do $$
begin
  begin
    perform app.suporte_ler_aluno('3c000000-0000-0000-0000-000000000001', 'Tentativa fora da equipe');
    raise exception 'FALHOU: administrador usou a função de suporte';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from public.equipe_suporte;
    raise exception 'FALHOU: a lista da equipe ficou visível pelo app';
  exception when insufficient_privilege then null;
  end;
end;
$$;
select pg_temp.sair();

-- 9. O aluno edita o próprio contato pela função, e nada além disso
select pg_temp.entrar('c0000000-0000-0000-0000-000000000003');
select app.atualizar_meu_contato('3c000000-0000-0000-0000-000000000001', '1111-1111', 'aluno@exemplo.test');
do $$
begin
  assert (select telefone from public.aluno where id = '3c000000-0000-0000-0000-000000000001') = '1111-1111',
    'contato deveria ser atualizado';
  begin
    perform app.atualizar_meu_contato('3c000000-0000-0000-0000-000000000002', '2222-2222', null);
    raise exception 'FALHOU: aluno editou o contato de outro aluno';
  exception when insufficient_privilege then null;
  end;
end;
$$;
select pg_temp.sair();

rollback;
