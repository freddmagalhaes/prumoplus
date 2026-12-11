-- Lote 11 do banco: marca da academia nos laudos (M1-02).
-- - Logo em PNG ou SVG, até 2 MB, num bucket privado do Storage.
-- - Cada envio é um arquivo novo ({academia}/logo-{momento}.{ext}); nada é
--   sobrescrito nem apagado, para que laudos já publicados continuem com a
--   marca da época (a alteração vale só para laudos gerados depois).
-- - Cor do laudo em hexadecimal (já existia: organizacao.cor_laudo); o contraste
--   mínimo é conferido no app (WCAG 2.2, critério 1.4.3, 4,5:1 sobre branco).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('marca', 'marca', false, 2097152, array['image/png', 'image/svg+xml'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Academia dona do arquivo: a primeira pasta do caminho, se for um UUID.
create or replace function app.academia_do_arquivo(caminho text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case when split_part(caminho, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              then split_part(caminho, '/', 1)::uuid end;
$$;
revoke all on function app.academia_do_arquivo(text) from public;
grant execute on function app.academia_do_arquivo(text) to authenticated;

-- Membros da academia veem a marca; só quem administra envia. Sem alterar nem apagar.
create policy marca_ler on storage.objects for select to authenticated
  using (bucket_id = 'marca' and app.membro(app.academia_do_arquivo(name)));
create policy marca_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'marca'
              and app.administra(app.academia_do_arquivo(name))
              and name ~ '^[0-9a-f-]{36}/logo-[0-9]+\.(png|svg)$');

-- O logo da academia só aponta para a pasta dela.
alter table public.organizacao add constraint organizacao_logo_da_propria_pasta
  check (logo_path is null or logo_path ~ ('^' || id::text || '/logo-[0-9]+\.(png|svg)$')) not valid;
