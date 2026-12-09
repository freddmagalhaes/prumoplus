-- Lote 7: base para a sincronização offline com o PowerSync (Fase 0, item 6).
--
-- 1. Uma tabela de teste, só para provar a sincronização antes dos módulos:
--    cada usuário vê e altera apenas as próprias linhas.
-- 2. O papel powersync_role, só de leitura, usado pelo PowerSync para replicar.
--    Nasce sem login; a senha é definida à mão no SQL Editor do Supabase
--    (nunca no repositório): alter role powersync_role with login password '…';
-- 3. A publicação "powersync" (nome exigido pelo PowerSync), com as tabelas
--    que podem sair do banco. Cada tabela nova de sincronização entra aqui
--    e no grant de leitura, de forma explícita.

create table public.sincronizacao_teste (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references public.usuario (id) on delete cascade,
  texto text not null check (char_length(texto) between 1 and 500),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index sincronizacao_teste_usuario_idx on public.sincronizacao_teste (usuario_id);

alter table public.sincronizacao_teste enable row level security;

create policy sincronizacao_teste_proprias on public.sincronizacao_teste
  for all to authenticated
  using (usuario_id = auth.uid())
  with check (usuario_id = auth.uid());

grant select, insert, update, delete on public.sincronizacao_teste to authenticated;

-- Papel de replicação do PowerSync: lê só o que a publicação lista.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'powersync_role') then
    create role powersync_role with replication bypassrls nologin;
  end if;
end;
$$;

grant usage on schema public to powersync_role;
grant select on public.sincronizacao_teste to powersync_role;

create publication powersync for table public.sincronizacao_teste;
