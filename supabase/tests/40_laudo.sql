-- Lote 4: laudo, publicação, verificação pública, correção e compartilhamento.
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

create temp table codigos (nome text primary key, valor text);
grant select, insert, update on codigos to authenticated, anon;

insert into auth.users (id) values
  ('80000000-0000-0000-0000-000000000001'), -- administrador da academia H
  ('80000000-0000-0000-0000-000000000002'), -- profissional que atende
  ('80000000-0000-0000-0000-000000000003'); -- aluno
insert into public.usuario (id, nome) select id, 'Usuário de teste' from auth.users where id::text like '8%'
  on conflict (id) do update set nome = excluded.nome;
insert into public.organizacao (id, nome, tipo) values ('08000000-0000-0000-0000-000000000000', 'Academia H', 'academia');
insert into public.unidade (id, organizacao_id, nome) values
  ('18000000-0000-0000-0000-000000000000', '08000000-0000-0000-0000-000000000000', 'Unidade H');
insert into public.papel_usuario (organizacao_id, usuario_id, papel) values
  ('08000000-0000-0000-0000-000000000000', '80000000-0000-0000-0000-000000000001', 'administrador'),
  ('08000000-0000-0000-0000-000000000000', '80000000-0000-0000-0000-000000000002', 'profissional'),
  ('08000000-0000-0000-0000-000000000000', '80000000-0000-0000-0000-000000000003', 'aluno');
insert into public.profissional (id, organizacao_id, usuario_id, cref_numero, cref_regiao) values
  ('28000000-0000-0000-0000-000000000001', '08000000-0000-0000-0000-000000000000', '80000000-0000-0000-0000-000000000002', '000005', 'G-XX');
insert into public.aluno (id, organizacao_id, usuario_id, nome, data_nascimento, telefone) values
  ('38000000-0000-0000-0000-000000000001', '08000000-0000-0000-0000-000000000000', '80000000-0000-0000-0000-000000000003', 'Aluno H', '1990-01-01', '0000-0000');
insert into public.vinculo (organizacao_id, aluno_id, unidade_id, profissional_id) values
  ('08000000-0000-0000-0000-000000000000', '38000000-0000-0000-0000-000000000001',
   '18000000-0000-0000-0000-000000000000', '28000000-0000-0000-0000-000000000001');
insert into public.termo_versao (id, organizacao_id, finalidade, versao, texto) values
  ('58000000-0000-0000-0000-000000000001', '08000000-0000-0000-0000-000000000000', 'compartilhamento', '1.0', 'Texto de teste do termo de compartilhamento.');

-- Avaliação com um resultado (IMC do caso de referência 1)
select pg_temp.entrar('80000000-0000-0000-0000-000000000002');
insert into public.avaliacao (id, organizacao_id, aluno_id, profissional_id, unidade_id) values
  ('a8000000-0000-0000-0000-000000000001', '08000000-0000-0000-0000-000000000000', '38000000-0000-0000-0000-000000000001',
   '28000000-0000-0000-0000-000000000001', '18000000-0000-0000-0000-000000000000');
insert into public.teste_aplicado (id, organizacao_id, avaliacao_id, protocolo, protocolo_versao) values
  ('b8000000-0000-0000-0000-000000000001', '08000000-0000-0000-0000-000000000000', 'a8000000-0000-0000-0000-000000000001', 'imc-oms', '1.0.0');
insert into public.resultado (organizacao_id, teste_aplicado_id, variavel, valor, unidade, classificacao, protocolo, protocolo_versao, calc_versao) values
  ('08000000-0000-0000-0000-000000000000', 'b8000000-0000-0000-0000-000000000001', 'imc', 24.9, 'kg/m²', 'normal', 'imc-oms', '1.0.0', '0.1.0');

-- 1. Rascunho do laudo: o aluno não vê nem o laudo nem a avaliação
insert into public.laudo (id, organizacao_id, avaliacao_id) values
  ('c8000000-0000-0000-0000-000000000001', '08000000-0000-0000-0000-000000000000', 'a8000000-0000-0000-0000-000000000001');
select pg_temp.sair();
select pg_temp.entrar('80000000-0000-0000-0000-000000000003');
do $$
begin
  assert (select count(*) from public.laudo) = 0, 'aluno não vê laudo em rascunho';
  assert (select count(*) from public.avaliacao) = 0, 'aluno não vê avaliação sem laudo publicado';
end;
$$;
select pg_temp.sair();

-- 2. Publicar exige avaliação concluída e parecer
select pg_temp.entrar('80000000-0000-0000-0000-000000000002');
do $$
begin
  perform pg_temp.espera_erro($q$select app.publicar_laudo('c8000000-0000-0000-0000-000000000001', 'tablet')$q$,
    '23514', 'publicou com avaliação aberta');
end;
$$;
update public.avaliacao set situacao = 'concluida' where id = 'a8000000-0000-0000-0000-000000000001';
do $$
begin
  perform pg_temp.espera_erro($q$select app.publicar_laudo('c8000000-0000-0000-0000-000000000001', 'tablet')$q$,
    '23514', 'publicou sem parecer');
  -- o app não escreve a situação diretamente
  perform pg_temp.espera_erro($q$update public.laudo set situacao = 'publicado' where id = 'c8000000-0000-0000-0000-000000000001'$q$,
    '42501', 'app mudou a situação do laudo');
end;
$$;

-- 3. Publica: assinatura e código gravados; o aluno passa a ver laudo, avaliação e resultados
update public.laudo set parecer = 'Parecer de teste.' where id = 'c8000000-0000-0000-0000-000000000001';
insert into codigos values ('original', app.publicar_laudo('c8000000-0000-0000-0000-000000000001', 'tablet de teste'));
do $$
begin
  assert (select publicado_por = auth.uid() and dispositivo_publicacao = 'tablet de teste'
          from public.laudo where id = 'c8000000-0000-0000-0000-000000000001'), 'assinatura não gravada';
  assert (select length(valor) = 12 from codigos where nome = 'original'), 'código de verificação deveria ter 12 caracteres';
end;
$$;
select pg_temp.sair();
select pg_temp.entrar('80000000-0000-0000-0000-000000000003');
do $$
begin
  assert (select count(*) from public.laudo) = 1, 'aluno vê o laudo publicado';
  assert (select count(*) from public.avaliacao) = 1, 'aluno vê a avaliação com laudo publicado';
  assert (select valor from public.resultado) = 24.9, 'aluno vê o resultado';
end;
$$;
select pg_temp.sair();

-- 4. Laudo publicado não muda pelo app
select pg_temp.entrar('80000000-0000-0000-0000-000000000002');
update public.laudo set parecer = 'Outro parecer' where id = 'c8000000-0000-0000-0000-000000000001';
do $$
begin
  assert (select parecer from public.laudo where id = 'c8000000-0000-0000-0000-000000000001') = 'Parecer de teste.',
    'parecer de laudo publicado foi alterado';
end;
$$;
select pg_temp.sair();

-- 5. Verificação pública (sem login): autenticidade sem dado de saúde
do $$
declare
  r jsonb;
begin
  execute 'set local role anon';
  r := app.verificar_laudo((select valor from codigos where nome = 'original'));
  assert (r ->> 'autentico')::boolean and r ->> 'situacao' = 'publicado', 'verificação deveria confirmar o laudo';
  assert not (r ? 'parecer') and r ->> 'profissional_cref' = '000005/G-XX', 'verificação não mostra dado de saúde';
  assert not (app.verificar_laudo('CODIGOFALSO1') ->> 'autentico')::boolean, 'código falso não é autêntico';
  execute 'reset role';
end;
$$;

-- 6. Administrador sem acesso excepcional não vê o laudo
select pg_temp.entrar('80000000-0000-0000-0000-000000000001');
do $$
begin
  assert (select count(*) from public.laudo) = 0, 'administrador sem acesso excepcional não vê laudo';
end;
$$;
select pg_temp.sair();

-- 7. Compartilhar: exige consentimento, validade de até 72 h; cada abertura fica registrada
select pg_temp.entrar('80000000-0000-0000-0000-000000000003');
do $$
begin
  perform pg_temp.espera_erro($q$insert into public.compartilhamento (organizacao_id, laudo_id, destinatario, token_hash, expira_em)
    values ('08000000-0000-0000-0000-000000000000', 'c8000000-0000-0000-0000-000000000001', 'Médico',
            app.hash_texto('segredo-de-teste'), now() + interval '24 hours')$q$, '23514', 'compartilhou sem consentimento');
end;
$$;
insert into public.consentimento (organizacao_id, aluno_id, termo_versao_id, assinado_como)
values ('08000000-0000-0000-0000-000000000000', '38000000-0000-0000-0000-000000000001', '58000000-0000-0000-0000-000000000001', 'aluno');
do $$
begin
  perform pg_temp.espera_erro($q$insert into public.compartilhamento (organizacao_id, laudo_id, destinatario, token_hash, expira_em)
    values ('08000000-0000-0000-0000-000000000000', 'c8000000-0000-0000-0000-000000000001', 'Médico',
            app.hash_texto('segredo-de-teste'), now() + interval '73 hours')$q$, '23514', 'link com mais de 72 h');
end;
$$;
insert into public.compartilhamento (id, organizacao_id, laudo_id, destinatario, token_hash, expira_em)
values ('d8000000-0000-0000-0000-000000000001', '08000000-0000-0000-0000-000000000000', 'c8000000-0000-0000-0000-000000000001',
        'Médico', app.hash_texto('segredo-de-teste'), now() + interval '48 hours');
select pg_temp.sair();
do $$
declare
  r jsonb;
begin
  execute 'set local role anon';
  r := app.abrir_laudo_compartilhado('segredo-de-teste');
  assert r -> 'laudo' ->> 'parecer' = 'Parecer de teste.', 'o link deveria abrir o laudo';
  assert jsonb_array_length(r -> 'resultados') = 1, 'o link deveria trazer o resultado';
  perform pg_temp.espera_erro($q$select app.abrir_laudo_compartilhado('segredo-errado')$q$, '42501', 'segredo errado abriu o laudo');
  execute 'reset role';
end;
$$;
select pg_temp.entrar('80000000-0000-0000-0000-000000000003');
do $$
begin
  assert (select count(*) from public.acesso_compartilhamento) = 1, 'aluno deveria ver a abertura do link';
end;
$$;
update public.compartilhamento set revogado_em = now() where id = 'd8000000-0000-0000-0000-000000000001';
select pg_temp.sair();
do $$
begin
  execute 'set local role anon';
  perform pg_temp.espera_erro($q$select app.abrir_laudo_compartilhado('segredo-de-teste')$q$, '42501', 'link revogado abriu');
  execute 'reset role';
end;
$$;

-- 8. Correção: laudo novo substitui o publicado, com motivo; o antigo fica marcado
select pg_temp.entrar('80000000-0000-0000-0000-000000000002');
insert into public.laudo (id, organizacao_id, avaliacao_id, parecer, substitui, motivo_substituicao) values
  ('c8000000-0000-0000-0000-000000000002', '08000000-0000-0000-0000-000000000000', 'a8000000-0000-0000-0000-000000000001',
   'Parecer corrigido.', 'c8000000-0000-0000-0000-000000000001', 'erro de digitação no parecer');
insert into codigos values ('correcao', app.publicar_laudo('c8000000-0000-0000-0000-000000000002', 'tablet de teste'));
do $$
begin
  assert (select situacao from public.laudo where id = 'c8000000-0000-0000-0000-000000000001') = 'substituido',
    'laudo anterior deveria ficar substituído';
end;
$$;
select pg_temp.sair();
do $$
begin
  assert app.verificar_laudo((select valor from codigos where nome = 'original')) ->> 'situacao' = 'substituido',
    'verificação do código antigo deveria mostrar substituído';
end;
$$;

-- 9. Só o servidor registra o PDF
select pg_temp.entrar('80000000-0000-0000-0000-000000000002');
do $$
begin
  perform pg_temp.espera_erro($q$select app.registrar_pdf_laudo('c8000000-0000-0000-0000-000000000002', 'a.pdf', 'b.pdf', 'x')$q$,
    '42501', 'app registrou o PDF');
end;
$$;
select pg_temp.sair();

rollback;
