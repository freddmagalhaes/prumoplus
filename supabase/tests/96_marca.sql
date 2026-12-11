-- Marca da academia (M1-02): logo no Storage e cor do laudo. Dados fictícios.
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
  ('96000000-0000-0000-0000-000000000001', 'admin.a@exemplo.test'),
  ('96000000-0000-0000-0000-000000000002', 'prof.a@exemplo.test'),
  ('96000000-0000-0000-0000-000000000003', 'admin.b@exemplo.test');
insert into public.organizacao (id, nome, tipo) values
  ('09600000-0000-0000-0000-00000000000a', 'Academia A', 'academia'),
  ('09600000-0000-0000-0000-00000000000b', 'Academia B', 'academia');
insert into public.papel_usuario (organizacao_id, usuario_id, papel) values
  ('09600000-0000-0000-0000-00000000000a', '96000000-0000-0000-0000-000000000001', 'administrador'),
  ('09600000-0000-0000-0000-00000000000a', '96000000-0000-0000-0000-000000000002', 'profissional'),
  ('09600000-0000-0000-0000-00000000000b', '96000000-0000-0000-0000-000000000003', 'administrador');

do $$
begin
  assert (select not public and file_size_limit = 2097152
            and allowed_mime_types = array['image/png', 'image/svg+xml']
          from storage.buckets where id = 'marca'), 'bucket privado, 2 MB, PNG ou SVG';
end;
$$;

-- 1. Quem administra envia o logo na pasta da própria academia e aponta o cadastro
select pg_temp.entrar('96000000-0000-0000-0000-000000000001');
insert into storage.objects (bucket_id, name) values ('marca', '09600000-0000-0000-0000-00000000000a/logo-1765000000000.png');
update public.organizacao set logo_path = '09600000-0000-0000-0000-00000000000a/logo-1765000000000.png', cor_laudo = '#1F4E79'
where id = '09600000-0000-0000-0000-00000000000a';
do $$
begin
  begin
    insert into storage.objects (bucket_id, name) values ('marca', '09600000-0000-0000-0000-00000000000b/logo-1.png');
    raise exception 'FALHOU: logo enviado na pasta de outra academia';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into storage.objects (bucket_id, name) values ('marca', '09600000-0000-0000-0000-00000000000a/outro.exe');
    raise exception 'FALHOU: nome de arquivo fora do padrão';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.organizacao set logo_path = '09600000-0000-0000-0000-00000000000b/logo-1.png'
    where id = '09600000-0000-0000-0000-00000000000a';
    raise exception 'FALHOU: logo apontando para a pasta de outra academia';
  exception when check_violation then null;
  end;
  begin
    update public.organizacao set cor_laudo = 'azul' where id = '09600000-0000-0000-0000-00000000000a';
    raise exception 'FALHOU: cor fora do formato';
  exception when check_violation then null;
  end;
end;
$$;
select pg_temp.sair();

-- 2. Sem segundo fator, nem quem administra envia
select pg_temp.entrar('96000000-0000-0000-0000-000000000001', 'aal1');
do $$
begin
  begin
    insert into storage.objects (bucket_id, name) values ('marca', '09600000-0000-0000-0000-00000000000a/logo-2.png');
    raise exception 'FALHOU: envio sem segundo fator';
  exception when insufficient_privilege then null;
  end;
end;
$$;
select pg_temp.sair();

-- 3. O profissional vê o logo, mas não envia
select pg_temp.entrar('96000000-0000-0000-0000-000000000002');
do $$
begin
  assert (select count(*) from storage.objects where bucket_id = 'marca') = 1, 'profissional vê o logo da academia';
  begin
    insert into storage.objects (bucket_id, name) values ('marca', '09600000-0000-0000-0000-00000000000a/logo-3.png');
    raise exception 'FALHOU: profissional enviou logo';
  exception when insufficient_privilege then null;
  end;
end;
$$;
select pg_temp.sair();

-- 4. Outra academia não vê o logo; ninguém altera nem apaga arquivos da marca
select pg_temp.entrar('96000000-0000-0000-0000-000000000003');
do $$
begin
  assert (select count(*) from storage.objects where bucket_id = 'marca') = 0, 'academia B não vê o logo da A';
end;
$$;
select pg_temp.sair();
select pg_temp.entrar('96000000-0000-0000-0000-000000000001');
do $$
declare
  n int;
begin
  delete from storage.objects where bucket_id = 'marca';
  get diagnostics n = row_count;
  assert n = 0, 'logo não pode ser apagado (laudos antigos usam)';
  update storage.objects set name = '09600000-0000-0000-0000-00000000000a/logo-9.png' where bucket_id = 'marca';
  get diagnostics n = row_count;
  assert n = 0, 'logo não pode ser alterado';
end;
$$;
select pg_temp.sair();

rollback;
