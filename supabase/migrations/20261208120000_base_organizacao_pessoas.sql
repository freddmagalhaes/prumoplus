-- Lote 1 do banco: organização, acesso, pessoas, vínculos e auditoria.
-- Referência: docs/especificacao/04-modelo-de-dados-e-arquitetura.md (dicionário de dados)
-- e docs/especificacao/06-seguranca-e-lgpd.md (matriz de permissões).
--
-- Regras deste arquivo:
-- - RLS ligada em todas as tabelas; nenhuma política dá acesso ao papel anon.
-- - As funções de permissão ficam no schema app, com search_path fixo.
-- - A auditoria é só inserção, gravada por gatilho; ninguém altera nem apaga.

create schema if not exists app;

-- ---------------------------------------------------------------------------
-- Colunas padrão
-- ---------------------------------------------------------------------------

create or replace function app.tocar_atualizado_em()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.atualizado_em := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Organização e acesso
-- ---------------------------------------------------------------------------

create table public.organizacao (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(trim(nome)) > 0),
  tipo text not null check (tipo in ('academia', 'autonomo')),
  logo_path text,
  cor_laudo text check (cor_laudo is null or cor_laudo ~ '^#[0-9A-Fa-f]{6}$'),
  contato_encarregado text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  criado_por uuid default auth.uid()
);

create table public.unidade (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references public.organizacao (id) on delete restrict,
  nome text not null check (length(trim(nome)) > 0),
  endereco text,
  fuso_horario text not null default 'America/Sao_Paulo',
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  criado_por uuid default auth.uid()
);
create index unidade_organizacao_idx on public.unidade (organizacao_id);

create table public.usuario (
  id uuid primary key references auth.users (id) on delete cascade,
  nome text not null,
  email text,
  mfa_obrigatorio boolean not null default false,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table public.papel_usuario (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references public.organizacao (id) on delete restrict,
  usuario_id uuid not null references public.usuario (id) on delete cascade,
  papel text not null check (papel in ('administrador', 'profissional', 'autonomo', 'aluno', 'responsavel')),
  unidade_id uuid references public.unidade (id) on delete restrict,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  criado_por uuid default auth.uid()
);
create unique index papel_usuario_unico_idx
  on public.papel_usuario (usuario_id, organizacao_id, papel, coalesce(unidade_id, '00000000-0000-0000-0000-000000000000'::uuid));
create index papel_usuario_usuario_idx on public.papel_usuario (usuario_id) where ativo;

create table public.profissional (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references public.organizacao (id) on delete restrict,
  usuario_id uuid not null references public.usuario (id) on delete restrict,
  cref_numero text not null check (length(trim(cref_numero)) > 0),
  cref_regiao text not null check (length(trim(cref_regiao)) > 0),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  unique (organizacao_id, usuario_id)
);

create table public.dispositivo (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.usuario (id) on delete cascade,
  nome text not null,
  plataforma text not null check (plataforma in ('ios', 'android', 'web')),
  ultimo_acesso timestamptz,
  revogado_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index dispositivo_usuario_idx on public.dispositivo (usuario_id);

-- ---------------------------------------------------------------------------
-- Pessoas e vínculos
-- ---------------------------------------------------------------------------

create table public.aluno (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references public.organizacao (id) on delete restrict,
  usuario_id uuid references public.usuario (id) on delete set null,
  nome text not null check (length(trim(nome)) > 0),
  nome_social text,
  data_nascimento date not null check (data_nascimento > date '1900-01-01'),
  -- Sexo usado nas equações: separado de identidade de gênero e nome social.
  -- Nulo = não informado; só cálculos que não dependem de sexo são feitos.
  sexo_equacoes text check (sexo_equacoes in ('M', 'F')),
  identidade_genero text,
  telefone text,
  email text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  criado_por uuid default auth.uid()
);
create index aluno_organizacao_idx on public.aluno (organizacao_id);
create index aluno_usuario_idx on public.aluno (usuario_id) where usuario_id is not null;

create table public.vinculo (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references public.organizacao (id) on delete restrict,
  aluno_id uuid not null references public.aluno (id) on delete restrict,
  unidade_id uuid not null references public.unidade (id) on delete restrict,
  profissional_id uuid not null references public.profissional (id) on delete restrict,
  inicio date not null default current_date,
  fim date,
  situacao text not null default 'ativo' check (situacao in ('ativo', 'encerrado')),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  check (fim is null or fim >= inicio)
);
create index vinculo_aluno_idx on public.vinculo (aluno_id);
create index vinculo_profissional_idx on public.vinculo (profissional_id) where situacao = 'ativo';

create table public.responsavel_legal (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references public.organizacao (id) on delete restrict,
  aluno_id uuid not null references public.aluno (id) on delete restrict,
  usuario_id uuid references public.usuario (id) on delete set null,
  nome text not null check (length(trim(nome)) > 0),
  parentesco text not null,
  documento_conferido boolean not null default false,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  criado_por uuid default auth.uid()
);
create index responsavel_aluno_idx on public.responsavel_legal (aluno_id);

-- Coerência entre organizações: vínculo e responsável ficam na organização do aluno.
-- security definer: o profissional ainda não enxerga o aluno antes de o vínculo existir.
create or replace function app.conferir_organizacao_do_aluno()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.aluno a
    where a.id = new.aluno_id and a.organizacao_id = new.organizacao_id
  ) then
    raise exception 'aluno de outra organização' using errcode = '23514';
  end if;
  if tg_table_name = 'vinculo' and not exists (
    select 1 from public.profissional p
    join public.unidade u on u.organizacao_id = p.organizacao_id
    where p.id = new.profissional_id and u.id = new.unidade_id
      and p.organizacao_id = new.organizacao_id
  ) then
    raise exception 'profissional ou unidade de outra organização' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger vinculo_mesma_organizacao
  before insert or update on public.vinculo
  for each row execute function app.conferir_organizacao_do_aluno();
create trigger responsavel_mesma_organizacao
  before insert or update on public.responsavel_legal
  for each row execute function app.conferir_organizacao_do_aluno();

-- ---------------------------------------------------------------------------
-- Auditoria (só inserção)
-- ---------------------------------------------------------------------------

create table public.auditoria (
  id bigint generated always as identity primary key,
  organizacao_id uuid,
  usuario_id uuid,
  acao text not null check (acao in ('criar', 'alterar', 'apagar', 'acessar', 'exportar', 'publicar')),
  tabela text not null,
  registro_id uuid,
  quando timestamptz not null default now(),
  dispositivo text,
  ip inet
);
create index auditoria_organizacao_idx on public.auditoria (organizacao_id, quando desc);

create or replace function app.bloquear_alteracao_auditoria()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'a auditoria não pode ser alterada nem apagada' using errcode = '42501';
end;
$$;

create trigger auditoria_imutavel
  before update or delete on public.auditoria
  for each row execute function app.bloquear_alteracao_auditoria();

create or replace function app.auditar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  linha jsonb := to_jsonb(coalesce(new, old));
begin
  insert into public.auditoria (organizacao_id, usuario_id, acao, tabela, registro_id)
  values (
    case when tg_table_name = 'organizacao' then (linha ->> 'id')::uuid
         else (linha ->> 'organizacao_id')::uuid end,
    auth.uid(),
    case tg_op when 'INSERT' then 'criar' when 'UPDATE' then 'alterar' else 'apagar' end,
    tg_table_name,
    (linha ->> 'id')::uuid
  );
  return coalesce(new, old);
end;
$$;

-- ---------------------------------------------------------------------------
-- Gatilhos padrão
-- ---------------------------------------------------------------------------

do $$
declare
  t text;
begin
  foreach t in array array['organizacao', 'unidade', 'usuario', 'papel_usuario', 'profissional',
                           'dispositivo', 'aluno', 'vinculo', 'responsavel_legal']
  loop
    execute format('create trigger %I_atualizado_em before update on public.%I
                    for each row execute function app.tocar_atualizado_em()', t, t);
  end loop;
  foreach t in array array['organizacao', 'unidade', 'papel_usuario', 'profissional',
                           'aluno', 'vinculo', 'responsavel_legal']
  loop
    execute format('create trigger %I_auditoria after insert or update or delete on public.%I
                    for each row execute function app.auditar()', t, t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Funções de permissão
-- ---------------------------------------------------------------------------

-- O usuário tem algum destes papéis, ativo, na organização?
create or replace function app.tem_papel(org uuid, papeis text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.papel_usuario p
    where p.usuario_id = auth.uid()
      and p.organizacao_id = org
      and p.ativo
      and p.papel = any (papeis)
  );
$$;

-- Administra a organização (administrador ou autônomo, que é o próprio administrador).
create or replace function app.administra(org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select app.tem_papel(org, array['administrador', 'autonomo']);
$$;

-- É membro da organização, com qualquer papel ativo.
create or replace function app.membro(org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select app.tem_papel(org, array['administrador', 'profissional', 'autonomo', 'aluno', 'responsavel']);
$$;

-- Id de profissional do usuário atual na organização.
create or replace function app.profissional_atual(org uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.id from public.profissional p
  where p.usuario_id = auth.uid() and p.organizacao_id = org
    and app.tem_papel(org, array['profissional', 'autonomo']);
$$;

-- O usuário atual atende o aluno: profissional com vínculo ativo.
create or replace function app.atende_aluno(aluno uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.vinculo v
    join public.profissional p on p.id = v.profissional_id
    where v.aluno_id = aluno
      and v.situacao = 'ativo'
      and p.usuario_id = auth.uid()
      and app.tem_papel(v.organizacao_id, array['profissional', 'autonomo'])
  );
$$;

-- O usuário atual é o próprio aluno ou um responsável legal dele.
create or replace function app.e_o_aluno_ou_responsavel(aluno uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.aluno a where a.id = aluno and a.usuario_id = auth.uid())
      or exists (select 1 from public.responsavel_legal r where r.aluno_id = aluno and r.usuario_id = auth.uid());
$$;

revoke all on function app.tem_papel(uuid, text[]), app.administra(uuid), app.membro(uuid),
  app.profissional_atual(uuid), app.atende_aluno(uuid), app.e_o_aluno_ou_responsavel(uuid)
  from public;
grant usage on schema app to authenticated;
grant execute on function app.tem_papel(uuid, text[]), app.administra(uuid), app.membro(uuid),
  app.profissional_atual(uuid), app.atende_aluno(uuid), app.e_o_aluno_ou_responsavel(uuid)
  to authenticated;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.organizacao enable row level security;
alter table public.unidade enable row level security;
alter table public.usuario enable row level security;
alter table public.papel_usuario enable row level security;
alter table public.profissional enable row level security;
alter table public.dispositivo enable row level security;
alter table public.aluno enable row level security;
alter table public.vinculo enable row level security;
alter table public.responsavel_legal enable row level security;
alter table public.auditoria enable row level security;

revoke all on public.organizacao, public.unidade, public.usuario, public.papel_usuario,
  public.profissional, public.dispositivo, public.aluno, public.vinculo,
  public.responsavel_legal, public.auditoria from anon, authenticated;

grant select, update on public.organizacao to authenticated;
grant select, insert, update on public.unidade, public.papel_usuario, public.profissional,
  public.aluno, public.vinculo, public.responsavel_legal to authenticated;
grant select, insert, update on public.usuario, public.dispositivo to authenticated;
grant select on public.auditoria to authenticated;

-- organizacao: membros leem; quem administra edita. A criação é feita pelo servidor.
create policy organizacao_ler on public.organizacao for select to authenticated
  using (app.membro(id));
create policy organizacao_editar on public.organizacao for update to authenticated
  using (app.administra(id)) with check (app.administra(id));

-- unidade: membros leem; quem administra cria e edita.
create policy unidade_ler on public.unidade for select to authenticated
  using (app.membro(organizacao_id));
create policy unidade_criar on public.unidade for insert to authenticated
  with check (app.administra(organizacao_id));
create policy unidade_editar on public.unidade for update to authenticated
  using (app.administra(organizacao_id)) with check (app.administra(organizacao_id));

-- usuario: cada um o seu; quem administra lê os usuários com papel na sua organização.
create policy usuario_ler on public.usuario for select to authenticated
  using (id = auth.uid() or exists (
    select 1 from public.papel_usuario p
    where p.usuario_id = usuario.id and app.administra(p.organizacao_id)));
create policy usuario_criar on public.usuario for insert to authenticated
  with check (id = auth.uid());
create policy usuario_editar on public.usuario for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- papel_usuario: cada um vê os seus; quem administra vê e gere os da organização.
create policy papel_ler on public.papel_usuario for select to authenticated
  using (usuario_id = auth.uid() or app.administra(organizacao_id));
create policy papel_criar on public.papel_usuario for insert to authenticated
  with check (app.administra(organizacao_id));
create policy papel_editar on public.papel_usuario for update to authenticated
  using (app.administra(organizacao_id)) with check (app.administra(organizacao_id));

-- profissional: membros leem; quem administra cadastra; o profissional edita o próprio CREF.
create policy profissional_ler on public.profissional for select to authenticated
  using (app.membro(organizacao_id));
create policy profissional_criar on public.profissional for insert to authenticated
  with check (app.administra(organizacao_id));
create policy profissional_editar on public.profissional for update to authenticated
  using (app.administra(organizacao_id) or usuario_id = auth.uid())
  with check (app.administra(organizacao_id) or usuario_id = auth.uid());

-- dispositivo: só o próprio usuário.
create policy dispositivo_proprio on public.dispositivo for all to authenticated
  using (usuario_id = auth.uid()) with check (usuario_id = auth.uid());

-- aluno (cadastro): quem administra, o profissional que atende, o próprio aluno e o responsável.
-- O aluno ainda não edita o próprio cadastro: a edição de contato vem por função no lote seguinte.
create policy aluno_ler on public.aluno for select to authenticated
  using (app.administra(organizacao_id) or app.atende_aluno(id) or app.e_o_aluno_ou_responsavel(id));
create policy aluno_criar on public.aluno for insert to authenticated
  with check (app.administra(organizacao_id) or app.profissional_atual(organizacao_id) is not null);
create policy aluno_editar on public.aluno for update to authenticated
  using (app.administra(organizacao_id) or app.atende_aluno(id))
  with check (app.administra(organizacao_id) or app.atende_aluno(id));

-- vinculo: quem administra gere; o profissional cria vínculo consigo mesmo e lê os seus;
-- o aluno e o responsável leem os do aluno.
create policy vinculo_ler on public.vinculo for select to authenticated
  using (app.administra(organizacao_id)
         or profissional_id = app.profissional_atual(organizacao_id)
         or app.e_o_aluno_ou_responsavel(aluno_id));
create policy vinculo_criar on public.vinculo for insert to authenticated
  with check (app.administra(organizacao_id)
              or profissional_id = app.profissional_atual(organizacao_id));
create policy vinculo_editar on public.vinculo for update to authenticated
  using (app.administra(organizacao_id)) with check (app.administra(organizacao_id));

-- responsavel_legal: quem administra, o profissional que atende e o próprio responsável.
create policy responsavel_ler on public.responsavel_legal for select to authenticated
  using (app.administra(organizacao_id) or app.atende_aluno(aluno_id) or usuario_id = auth.uid());
create policy responsavel_criar on public.responsavel_legal for insert to authenticated
  with check (app.administra(organizacao_id) or app.atende_aluno(aluno_id));
create policy responsavel_editar on public.responsavel_legal for update to authenticated
  using (app.administra(organizacao_id) or app.atende_aluno(aluno_id))
  with check (app.administra(organizacao_id) or app.atende_aluno(aluno_id));

-- auditoria: quem administra lê a da sua organização.
create policy auditoria_ler on public.auditoria for select to authenticated
  using (organizacao_id is not null and app.administra(organizacao_id));
