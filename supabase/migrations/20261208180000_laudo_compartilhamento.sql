-- Lote 4 do banco: laudo, publicação, verificação pública e compartilhamento temporário.
-- Referência: docs/especificacao/02-requisitos-mvp.md (M9 Laudo, M13-02, M13-03)
-- e a matriz de permissões do entregável 6.
--
-- Regras deste lote:
-- - O profissional escreve o parecer no rascunho; publicar é uma função do servidor
--   (exige internet), que confere avaliação concluída e parecer preenchido.
-- - Laudo publicado não muda: correção é um laudo novo que substitui o anterior, com motivo.
-- - O aluno passa a ver avaliação, testes, medidas, resultados e alertas quando o laudo é publicado.
-- - Link de compartilhamento: até 72 h, revogável, cada abertura registrada (decisão Q7).

-- ---------------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------------

create table public.laudo (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references public.organizacao (id) on delete restrict,
  avaliacao_id uuid not null references public.avaliacao (id) on delete restrict,
  parecer text,
  recomendacoes text,
  situacao text not null default 'rascunho' check (situacao in ('rascunho', 'publicado', 'substituido')),
  substitui uuid references public.laudo (id) on delete restrict,
  motivo_substituicao text,
  -- Assinatura eletrônica simples: quem publicou, quando e de qual aparelho.
  publicado_em timestamptz,
  publicado_por uuid,
  dispositivo_publicacao text,
  codigo_verificacao text unique,
  pdf_tecnico_path text,
  pdf_simplificado_path text,
  hash_pdf text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  check ((substitui is null) = (motivo_substituicao is null))
);
create index laudo_avaliacao_idx on public.laudo (avaliacao_id);

create table public.compartilhamento (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references public.organizacao (id) on delete restrict,
  laudo_id uuid not null references public.laudo (id) on delete restrict,
  destinatario text not null check (length(trim(destinatario)) > 0),
  -- O link leva um segredo aleatório; o banco guarda só o hash dele.
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  expira_em timestamptz not null,
  revogado_em timestamptz,
  criado_em timestamptz not null default now(),
  criado_por uuid not null default auth.uid()
);
create index compartilhamento_laudo_idx on public.compartilhamento (laudo_id);

create table public.acesso_compartilhamento (
  id bigint generated always as identity primary key,
  organizacao_id uuid not null references public.organizacao (id) on delete restrict,
  compartilhamento_id uuid not null references public.compartilhamento (id) on delete restrict,
  quando timestamptz not null default now(),
  ip inet
);
create index acesso_compartilhamento_idx on public.acesso_compartilhamento (compartilhamento_id, quando desc);

-- ---------------------------------------------------------------------------
-- Regras
-- ---------------------------------------------------------------------------

create or replace function app.aluno_do_laudo(l uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select a.aluno_id from public.laudo x join public.avaliacao a on a.id = x.avaliacao_id where x.id = l;
$$;

-- Laudo: organização vem da avaliação; a substituição aponta para um laudo publicado da mesma avaliação.
create or replace function app.conferir_laudo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    select a.organizacao_id into new.organizacao_id from public.avaliacao a where a.id = new.avaliacao_id;
    if new.organizacao_id is null then
      raise exception 'avaliação não encontrada' using errcode = '23503';
    end if;
    if new.substitui is not null and not exists (
      select 1 from public.laudo l
      where l.id = new.substitui and l.avaliacao_id = new.avaliacao_id and l.situacao = 'publicado'
    ) then
      raise exception 'a correção deve substituir um laudo publicado da mesma avaliação' using errcode = '23514';
    end if;
    new.situacao := 'rascunho';
    return new;
  end if;
  -- UPDATE: publicado ou substituído não muda, exceto pelas funções do servidor abaixo.
  if old.situacao <> 'rascunho' and coalesce(current_setting('app.servidor', true), '') <> 'sim' then
    raise exception 'laudo publicado não é editado; crie uma correção' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger laudo_conferir before insert or update on public.laudo
  for each row execute function app.conferir_laudo();
create trigger laudo_atualizado_em before update on public.laudo
  for each row execute function app.tocar_atualizado_em();
create trigger laudo_auditoria after insert or update on public.laudo
  for each row execute function app.auditar();

-- A avaliação já tem laudo publicado (ou substituído)?
create or replace function app.avaliacao_publicada(av uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.laudo l where l.avaliacao_id = av and l.situacao in ('publicado', 'substituido'));
$$;

-- Publicar: só o profissional responsável, com avaliação concluída e parecer preenchido.
-- Grava a assinatura eletrônica simples e o código de verificação; o PDF vem depois (servidor).
create or replace function app.publicar_laudo(p_laudo uuid, p_dispositivo text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  l public.laudo;
  codigo text;
begin
  select * into l from public.laudo where id = p_laudo for update;
  if l.id is null or not app.edita_avaliacao(l.avaliacao_id) then
    raise exception 'só o profissional responsável publica o laudo' using errcode = '42501';
  end if;
  if l.situacao <> 'rascunho' then
    raise exception 'laudo já publicado' using errcode = '42501';
  end if;
  if app.avaliacao_aberta(l.avaliacao_id) then
    raise exception 'conclua a avaliação antes de publicar' using errcode = '23514';
  end if;
  if l.parecer is null or length(trim(l.parecer)) = 0 then
    raise exception 'o parecer técnico é obrigatório para publicar' using errcode = '23514';
  end if;

  codigo := upper(substr(encode(app.bytes_aleatorios(), 'hex'), 1, 12));
  perform set_config('app.servidor', 'sim', true);
  update public.laudo
     set situacao = 'publicado', publicado_em = now(), publicado_por = auth.uid(),
         dispositivo_publicacao = p_dispositivo, codigo_verificacao = codigo
   where id = p_laudo;
  if l.substitui is not null then
    update public.laudo set situacao = 'substituido' where id = l.substitui;
  end if;
  perform set_config('app.servidor', '', true);
  return codigo;
end;
$$;

-- Bytes aleatórios sem depender de extensão: gen_random_uuid usa o gerador seguro do PostgreSQL.
create or replace function app.bytes_aleatorios()
returns bytea
language sql
volatile
set search_path = ''
as $$
  select decode(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'hex');
$$;

-- Registro do PDF gerado pelo servidor (Edge Function com a chave secreta).
create or replace function app.registrar_pdf_laudo(p_laudo uuid, p_tecnico text, p_simplificado text, p_hash text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform set_config('app.servidor', 'sim', true);
  update public.laudo
     set pdf_tecnico_path = p_tecnico, pdf_simplificado_path = p_simplificado, hash_pdf = p_hash
   where id = p_laudo and situacao = 'publicado' and pdf_tecnico_path is null;
  perform set_config('app.servidor', '', true);
end;
$$;

-- Página pública de verificação (QR code): autenticidade e substituição, sem dado de saúde.
create or replace function app.verificar_laudo(p_codigo text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select jsonb_build_object(
       'autentico', true,
       'situacao', l.situacao,
       'publicado_em', l.publicado_em,
       'academia', o.nome,
       'profissional_cref', p.cref_numero || '/' || p.cref_regiao)
     from public.laudo l
     join public.organizacao o on o.id = l.organizacao_id
     join public.avaliacao a on a.id = l.avaliacao_id
     join public.profissional p on p.id = a.profissional_id
     where l.codigo_verificacao = upper(p_codigo)),
    jsonb_build_object('autentico', false));
$$;

-- Compartilhamento: só laudo publicado, com consentimento de compartilhamento, até 72 h.
create or replace function app.conferir_compartilhamento()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if old.revogado_em is not null or new.revogado_em is null
       or (to_jsonb(new) - 'revogado_em') <> (to_jsonb(old) - 'revogado_em') then
      raise exception 'compartilhamento só pode ser revogado' using errcode = '42501';
    end if;
    return new;
  end if;
  select l.organizacao_id into new.organizacao_id from public.laudo l
   where l.id = new.laudo_id and l.situacao = 'publicado';
  if new.organizacao_id is null then
    raise exception 'só laudo publicado pode ser compartilhado' using errcode = '23514';
  end if;
  if not app.tem_consentimento(app.aluno_do_laudo(new.laudo_id), 'compartilhamento') then
    raise exception 'falta o consentimento de compartilhamento com terceiros' using errcode = '23514';
  end if;
  if new.expira_em <= now() or new.expira_em > now() + interval '72 hours' then
    raise exception 'a validade do link vai de agora até 72 horas' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger compartilhamento_conferir before insert or update on public.compartilhamento
  for each row execute function app.conferir_compartilhamento();
create trigger compartilhamento_auditoria after insert or update on public.compartilhamento
  for each row execute function app.auditar();

-- Abrir o link (sem login): confere o segredo, a validade e a revogação, registra o acesso
-- e devolve o laudo publicado com os resultados vigentes.
create or replace function app.abrir_laudo_compartilhado(p_token text, p_ip inet default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.compartilhamento;
  l public.laudo;
begin
  select * into c from public.compartilhamento
   where token_hash = app.hash_texto(p_token) and revogado_em is null and expira_em > now();
  if c.id is null then
    raise exception 'link inválido, vencido ou revogado' using errcode = '42501';
  end if;
  select * into l from public.laudo where id = c.laudo_id and situacao = 'publicado';
  if l.id is null then
    raise exception 'este laudo foi substituído' using errcode = '42501';
  end if;
  insert into public.acesso_compartilhamento (organizacao_id, compartilhamento_id, ip)
  values (c.organizacao_id, c.id, p_ip);
  return jsonb_build_object(
    'laudo', jsonb_build_object('publicado_em', l.publicado_em, 'parecer', l.parecer,
                                'recomendacoes', l.recomendacoes, 'codigo_verificacao', l.codigo_verificacao),
    'resultados', coalesce((
      select jsonb_agg(jsonb_build_object('variavel', r.variavel, 'valor', r.valor, 'unidade', r.unidade,
                                          'classificacao', r.classificacao, 'protocolo', r.protocolo,
                                          'protocolo_versao', r.protocolo_versao))
      from public.resultado r join public.teste_aplicado t on t.id = r.teste_aplicado_id
      where t.avaliacao_id = l.avaliacao_id and r.vigente), '[]'));
end;
$$;

-- ---------------------------------------------------------------------------
-- Permissões
-- ---------------------------------------------------------------------------

revoke all on function app.aluno_do_laudo(uuid), app.avaliacao_publicada(uuid),
  app.publicar_laudo(uuid, text), app.bytes_aleatorios(), app.registrar_pdf_laudo(uuid, text, text, text),
  app.verificar_laudo(text), app.abrir_laudo_compartilhado(text, inet) from public;
grant execute on function app.aluno_do_laudo(uuid), app.avaliacao_publicada(uuid),
  app.publicar_laudo(uuid, text) to authenticated;
grant execute on function app.verificar_laudo(text), app.abrir_laudo_compartilhado(text, inet)
  to anon, authenticated;
grant execute on function app.registrar_pdf_laudo(uuid, text, text, text) to service_role;
grant usage on schema app to anon;

alter table public.laudo enable row level security;
alter table public.compartilhamento enable row level security;
alter table public.acesso_compartilhamento enable row level security;

revoke all on public.laudo, public.compartilhamento, public.acesso_compartilhamento from anon, authenticated;
-- O app só escreve o texto do laudo; situação, assinatura, código e PDF são do servidor.
grant select on public.laudo to authenticated;
grant insert (id, organizacao_id, avaliacao_id, parecer, recomendacoes, substitui, motivo_substituicao)
  on public.laudo to authenticated;
grant update (parecer, recomendacoes) on public.laudo to authenticated;
grant select, insert on public.compartilhamento to authenticated;
grant update (revogado_em) on public.compartilhamento to authenticated;
grant select on public.acesso_compartilhamento to authenticated;

-- laudo: o profissional que atende lê todos e escreve rascunhos da avaliação que conduz;
-- o administrador lê publicados com acesso excepcional; o aluno e o responsável leem publicados.
create policy laudo_ler on public.laudo for select to authenticated
  using (app.atende_aluno(app.aluno_do_laudo(id))
         or (situacao <> 'rascunho' and (app.acesso_excepcional_valido(app.aluno_do_laudo(id))
                                         or app.e_o_aluno_ou_responsavel(app.aluno_do_laudo(id)))));
create policy laudo_criar on public.laudo for insert to authenticated
  with check (app.edita_avaliacao(avaliacao_id));
create policy laudo_editar on public.laudo for update to authenticated
  using (situacao = 'rascunho' and app.edita_avaliacao(avaliacao_id))
  with check (situacao = 'rascunho' and app.edita_avaliacao(avaliacao_id));

-- compartilhamento: o aluno e o responsável criam, veem e revogam; veem também cada abertura.
create policy compartilhamento_ler on public.compartilhamento for select to authenticated
  using (app.e_o_aluno_ou_responsavel(app.aluno_do_laudo(laudo_id)));
create policy compartilhamento_criar on public.compartilhamento for insert to authenticated
  with check (criado_por = auth.uid() and app.e_o_aluno_ou_responsavel(app.aluno_do_laudo(laudo_id)));
create policy compartilhamento_revogar on public.compartilhamento for update to authenticated
  using (app.e_o_aluno_ou_responsavel(app.aluno_do_laudo(laudo_id)))
  with check (app.e_o_aluno_ou_responsavel(app.aluno_do_laudo(laudo_id)));
create policy acesso_compartilhamento_ler on public.acesso_compartilhamento for select to authenticated
  using (exists (select 1 from public.compartilhamento c
                 where c.id = compartilhamento_id
                   and app.e_o_aluno_ou_responsavel(app.aluno_do_laudo(c.laudo_id))));

-- O aluno e o responsável leem a avaliação depois do laudo publicado (M13-02).
create or replace function app.aluno_le_avaliacao(av uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.avaliacao a
    where a.id = av and app.avaliacao_publicada(a.id) and app.e_o_aluno_ou_responsavel(a.aluno_id)
  );
$$;
revoke all on function app.aluno_le_avaliacao(uuid) from public;
grant execute on function app.aluno_le_avaliacao(uuid) to authenticated;

create policy avaliacao_ler_aluno on public.avaliacao for select to authenticated
  using (app.aluno_le_avaliacao(id));
create policy teste_ler_aluno on public.teste_aplicado for select to authenticated
  using (app.aluno_le_avaliacao(avaliacao_id));
create policy medida_ler_aluno on public.medida for select to authenticated
  using (app.aluno_le_avaliacao(app.avaliacao_do_teste(teste_aplicado_id)));
create policy resultado_ler_aluno on public.resultado for select to authenticated
  using (app.aluno_le_avaliacao(app.avaliacao_do_teste(teste_aplicado_id)));
create policy alerta_ler_aluno on public.alerta for select to authenticated
  using (app.aluno_le_avaliacao(avaliacao_id));
