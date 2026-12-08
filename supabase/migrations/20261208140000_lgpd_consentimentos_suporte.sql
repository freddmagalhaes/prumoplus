-- Lote 2 do banco: consentimentos e LGPD, acesso excepcional, direitos do titular,
-- acesso de suporte da equipe PrumoPlus e edição do contato pelo aluno.
-- Referência: docs/especificacao/06-seguranca-e-lgpd.md.

-- ---------------------------------------------------------------------------
-- Ajustes no lote 1
-- ---------------------------------------------------------------------------

-- Motivo do acesso, para leituras auditadas (suporte, acesso excepcional).
alter table public.auditoria add column motivo text;

-- Correção do lote 1: a conferência de organização falhava em tabelas sem profissional_id
-- (responsável legal), porque a expressão lia new.profissional_id fora do vínculo.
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
  if tg_table_name = 'vinculo' then
    if not exists (
      select 1 from public.profissional p
      join public.unidade u on u.organizacao_id = p.organizacao_id
      where p.id = (to_jsonb(new) ->> 'profissional_id')::uuid
        and u.id = (to_jsonb(new) ->> 'unidade_id')::uuid
        and p.organizacao_id = new.organizacao_id
    ) then
      raise exception 'profissional ou unidade de outra organização' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;

-- Menores de 6 anos não são atendidos pelo app (decisão P39).
create or replace function app.conferir_idade_minima()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.data_nascimento > (current_date - interval '6 years')::date then
    raise exception 'o app não atende menores de 6 anos' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger aluno_idade_minima
  before insert or update of data_nascimento on public.aluno
  for each row execute function app.conferir_idade_minima();

-- Idade em anos completos numa data.
create or replace function app.idade(nascimento date, em date default current_date)
returns int
language sql
immutable
set search_path = ''
as $$
  select extract(year from age(em, nascimento))::int;
$$;

-- ---------------------------------------------------------------------------
-- Termos versionados
-- ---------------------------------------------------------------------------

-- Hash do texto aceito (SHA-256, UTF-8), para provar qual redação foi assinada.
create or replace function app.hash_texto(t text)
returns text
language sql
immutable
set search_path = ''
as $$
  select encode(pg_catalog.sha256(pg_catalog.convert_to(t, 'UTF8')), 'hex');
$$;

-- organizacao_id nulo = modelo da PrumoPlus, que a academia pode adotar.
create table public.termo_versao (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid references public.organizacao (id) on delete restrict,
  finalidade text not null check (finalidade in
    ('avaliacao', 'responsabilidade', 'fotos_posturais', 'compartilhamento', 'estatisticas')),
  versao text not null,
  texto text not null check (length(trim(texto)) > 0),
  hash text generated always as (app.hash_texto(texto)) stored,
  vigente_desde timestamptz not null default now(),
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid()
);
create unique index termo_versao_unico_idx
  on public.termo_versao (coalesce(organizacao_id, '00000000-0000-0000-0000-000000000000'::uuid), finalidade, versao);

-- O texto aceito por alguém nunca muda: nova redação é nova versão.
create or replace function app.bloquear_alteracao_termo()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'versão de termo não pode ser alterada nem apagada; crie uma nova versão'
    using errcode = '42501';
end;
$$;

create trigger termo_versao_imutavel
  before update or delete on public.termo_versao
  for each row execute function app.bloquear_alteracao_termo();

-- ---------------------------------------------------------------------------
-- Consentimentos
-- ---------------------------------------------------------------------------

create table public.consentimento (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references public.organizacao (id) on delete restrict,
  aluno_id uuid not null references public.aluno (id) on delete restrict,
  termo_versao_id uuid not null references public.termo_versao (id) on delete restrict,
  -- Quem assina: o próprio aluno (adulto) ou o responsável legal (menor).
  assinado_como text not null check (assinado_como in ('aluno', 'responsavel')),
  responsavel_id uuid references public.responsavel_legal (id) on delete restrict,
  -- Quem registrou: o aluno ou responsável no próprio app, ou o profissional na coleta presencial.
  registrado_por uuid not null default auth.uid(),
  concedido_em timestamptz not null default now(),
  revogado_em timestamptz,
  dispositivo text,
  check (assinado_como = 'aluno' or responsavel_id is not null),
  check (revogado_em is null or revogado_em >= concedido_em)
);
create index consentimento_aluno_idx on public.consentimento (aluno_id);

create or replace function app.conferir_consentimento()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.aluno;
  t public.termo_versao;
begin
  if tg_op = 'UPDATE' then
    -- Só a revogação muda, uma vez.
    if old.revogado_em is not null
       or new.revogado_em is null
       or (to_jsonb(new) - 'revogado_em') <> (to_jsonb(old) - 'revogado_em') then
      raise exception 'consentimento só pode ser revogado, uma vez' using errcode = '42501';
    end if;
    return new;
  end if;

  select * into a from public.aluno where id = new.aluno_id;
  select * into t from public.termo_versao where id = new.termo_versao_id;
  if a.organizacao_id is distinct from new.organizacao_id then
    raise exception 'aluno de outra organização' using errcode = '23514';
  end if;
  if t.organizacao_id is not null and t.organizacao_id <> new.organizacao_id then
    raise exception 'termo de outra organização' using errcode = '23514';
  end if;
  -- Menor de 18 anos: consentimento do responsável (LGPD, art. 14).
  if app.idade(a.data_nascimento) < 18 and new.assinado_como <> 'responsavel' then
    raise exception 'aluno menor de idade: o consentimento é do responsável legal' using errcode = '23514';
  end if;
  if new.responsavel_id is not null and not exists (
    select 1 from public.responsavel_legal r
    where r.id = new.responsavel_id and r.aluno_id = new.aluno_id
  ) then
    raise exception 'responsável não é deste aluno' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger consentimento_conferir
  before insert or update on public.consentimento
  for each row execute function app.conferir_consentimento();

create trigger consentimento_auditoria
  after insert or update on public.consentimento
  for each row execute function app.auditar();

-- O aluno tem consentimento vigente para a finalidade?
create or replace function app.tem_consentimento(aluno uuid, finalidade text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.consentimento c
    join public.termo_versao t on t.id = c.termo_versao_id
    where c.aluno_id = aluno and t.finalidade = tem_consentimento.finalidade
      and c.revogado_em is null
  );
$$;

-- ---------------------------------------------------------------------------
-- Acesso excepcional do administrador a dados clínicos
-- ---------------------------------------------------------------------------

create table public.acesso_excepcional (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references public.organizacao (id) on delete restrict,
  aluno_id uuid not null references public.aluno (id) on delete restrict,
  administrador_id uuid not null default auth.uid(),
  justificativa text not null check (length(trim(justificativa)) >= 10),
  liberado_por uuid,
  liberado_em timestamptz,
  consentido_por uuid,
  consentido_em timestamptz,
  expira_em timestamptz,
  criado_em timestamptz not null default now()
);
create index acesso_excepcional_aluno_idx on public.acesso_excepcional (aluno_id);

create trigger acesso_excepcional_mesma_organizacao
  before insert on public.acesso_excepcional
  for each row execute function app.conferir_organizacao_do_aluno();

create trigger acesso_excepcional_auditoria
  after insert or update on public.acesso_excepcional
  for each row execute function app.auditar();

-- Vale por 24 h a partir da segunda aprovação (profissional e aluno).
create or replace function app.completar_acesso_excepcional(pedido public.acesso_excepcional)
returns timestamptz
language sql
immutable
set search_path = ''
as $$
  select case when pedido.liberado_em is not null and pedido.consentido_em is not null
              then greatest(pedido.liberado_em, pedido.consentido_em) + interval '24 hours' end;
$$;

create or replace function app.liberar_acesso_excepcional(pedido uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.acesso_excepcional;
begin
  select * into p from public.acesso_excepcional where id = pedido for update;
  if p.id is null or not app.atende_aluno(p.aluno_id) then
    raise exception 'só o profissional que atende o aluno libera o acesso' using errcode = '42501';
  end if;
  update public.acesso_excepcional
     set liberado_por = auth.uid(), liberado_em = now()
   where id = pedido
  returning * into p;
  update public.acesso_excepcional set expira_em = app.completar_acesso_excepcional(p) where id = pedido;
end;
$$;

create or replace function app.consentir_acesso_excepcional(pedido uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.acesso_excepcional;
begin
  select * into p from public.acesso_excepcional where id = pedido for update;
  if p.id is null or not app.e_o_aluno_ou_responsavel(p.aluno_id) then
    raise exception 'só o aluno ou o responsável consente' using errcode = '42501';
  end if;
  update public.acesso_excepcional
     set consentido_por = auth.uid(), consentido_em = now()
   where id = pedido
  returning * into p;
  update public.acesso_excepcional set expira_em = app.completar_acesso_excepcional(p) where id = pedido;
end;
$$;

-- O administrador atual tem acesso excepcional válido a este aluno agora?
-- Usada pelas políticas das tabelas clínicas (próximos lotes).
create or replace function app.acesso_excepcional_valido(aluno uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.acesso_excepcional e
    where e.aluno_id = aluno
      and e.administrador_id = auth.uid()
      and app.administra(e.organizacao_id)
      and e.expira_em is not null and now() < e.expira_em
  );
$$;

-- ---------------------------------------------------------------------------
-- Direitos do titular
-- ---------------------------------------------------------------------------

create table public.solicitacao_titular (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references public.organizacao (id) on delete restrict,
  aluno_id uuid not null references public.aluno (id) on delete restrict,
  tipo text not null check (tipo in ('acesso', 'correcao', 'portabilidade', 'eliminacao', 'revogacao')),
  detalhe text,
  situacao text not null default 'aberta' check (situacao in ('aberta', 'em_andamento', 'atendida', 'recusada')),
  resposta text,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  atendido_em timestamptz,
  atendido_por uuid
);
create index solicitacao_titular_org_idx on public.solicitacao_titular (organizacao_id, situacao);

create trigger solicitacao_titular_mesma_organizacao
  before insert on public.solicitacao_titular
  for each row execute function app.conferir_organizacao_do_aluno();

create trigger solicitacao_titular_auditoria
  after insert or update on public.solicitacao_titular
  for each row execute function app.auditar();

-- ---------------------------------------------------------------------------
-- Equipe PrumoPlus: leitura para suporte, sempre auditada (decisão de 05/12/2026)
-- ---------------------------------------------------------------------------

-- Fora do alcance do app: só o servidor (service_role) mantém esta lista.
create table public.equipe_suporte (
  usuario_id uuid primary key references public.usuario (id) on delete cascade,
  nome text not null,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

-- Lê o cadastro e os registros de LGPD de um aluno para suporte.
-- Exige membro ativo da equipe, segundo fator na sessão (aal2) e motivo;
-- cada chamada grava uma linha 'acessar' na auditoria com o motivo.
create or replace function app.suporte_ler_aluno(aluno uuid, motivo text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  org uuid;
  resultado jsonb;
begin
  if not exists (select 1 from public.equipe_suporte e where e.usuario_id = auth.uid() and e.ativo) then
    raise exception 'acesso restrito à equipe de suporte' using errcode = '42501';
  end if;
  if coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'aal', '') <> 'aal2' then
    raise exception 'acesso de suporte exige segundo fator' using errcode = '42501';
  end if;
  if motivo is null or length(trim(motivo)) < 10 then
    raise exception 'informe o motivo do acesso (mínimo 10 caracteres)' using errcode = '22023';
  end if;

  select a.organizacao_id into org from public.aluno a where a.id = aluno;
  if org is null then
    raise exception 'aluno não encontrado' using errcode = 'P0002';
  end if;

  insert into public.auditoria (organizacao_id, usuario_id, acao, tabela, registro_id, motivo)
  values (org, auth.uid(), 'acessar', 'aluno', aluno, motivo);

  select jsonb_build_object(
    'aluno', to_jsonb(a),
    'vinculos', coalesce((select jsonb_agg(to_jsonb(v)) from public.vinculo v where v.aluno_id = a.id), '[]'),
    'responsaveis', coalesce((select jsonb_agg(to_jsonb(r)) from public.responsavel_legal r where r.aluno_id = a.id), '[]'),
    'consentimentos', coalesce((select jsonb_agg(to_jsonb(c)) from public.consentimento c where c.aluno_id = a.id), '[]'),
    'solicitacoes', coalesce((select jsonb_agg(to_jsonb(s)) from public.solicitacao_titular s where s.aluno_id = a.id), '[]')
  ) into resultado
  from public.aluno a where a.id = aluno;

  return resultado;
end;
$$;

-- ---------------------------------------------------------------------------
-- Aluno e responsável editam só o contato
-- ---------------------------------------------------------------------------

create or replace function app.atualizar_meu_contato(p_aluno uuid, novo_telefone text, novo_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not app.e_o_aluno_ou_responsavel(p_aluno) then
    raise exception 'só o próprio aluno ou o responsável edita o contato' using errcode = '42501';
  end if;
  update public.aluno set telefone = novo_telefone, email = novo_email where id = p_aluno;
end;
$$;

-- ---------------------------------------------------------------------------
-- Permissões e RLS
-- ---------------------------------------------------------------------------

revoke all on function app.idade(date, date), app.tem_consentimento(uuid, text),
  app.completar_acesso_excepcional(public.acesso_excepcional),
  app.liberar_acesso_excepcional(uuid), app.consentir_acesso_excepcional(uuid),
  app.acesso_excepcional_valido(uuid), app.suporte_ler_aluno(uuid, text),
  app.atualizar_meu_contato(uuid, text, text)
  from public;
grant execute on function app.idade(date, date), app.tem_consentimento(uuid, text),
  app.liberar_acesso_excepcional(uuid), app.consentir_acesso_excepcional(uuid),
  app.acesso_excepcional_valido(uuid), app.suporte_ler_aluno(uuid, text),
  app.atualizar_meu_contato(uuid, text, text)
  to authenticated;

alter table public.termo_versao enable row level security;
alter table public.consentimento enable row level security;
alter table public.acesso_excepcional enable row level security;
alter table public.solicitacao_titular enable row level security;
alter table public.equipe_suporte enable row level security;

revoke all on public.termo_versao, public.consentimento, public.acesso_excepcional,
  public.solicitacao_titular, public.equipe_suporte from anon, authenticated;
grant select, insert on public.termo_versao, public.acesso_excepcional to authenticated;
grant select, insert, update on public.consentimento, public.solicitacao_titular to authenticated;

-- termo_versao: modelos da PrumoPlus para todos com login; os da academia para os membros.
create policy termo_ler on public.termo_versao for select to authenticated
  using (organizacao_id is null or app.membro(organizacao_id));
create policy termo_criar on public.termo_versao for insert to authenticated
  with check (organizacao_id is not null and app.administra(organizacao_id));

-- consentimento: leem quem administra, o profissional que atende, o aluno e o responsável.
-- Registram o aluno ou o responsável no app, ou o profissional na coleta presencial.
-- Revogam o aluno e o responsável.
create policy consentimento_ler on public.consentimento for select to authenticated
  using (app.administra(organizacao_id) or app.atende_aluno(aluno_id) or app.e_o_aluno_ou_responsavel(aluno_id));
create policy consentimento_registrar on public.consentimento for insert to authenticated
  with check (registrado_por = auth.uid()
              and (app.e_o_aluno_ou_responsavel(aluno_id) or app.atende_aluno(aluno_id)));
create policy consentimento_revogar on public.consentimento for update to authenticated
  using (app.e_o_aluno_ou_responsavel(aluno_id)) with check (app.e_o_aluno_ou_responsavel(aluno_id));

-- acesso_excepcional: o administrador pede; ele, o profissional que atende e o aluno veem.
-- Liberação e consentimento só pelas funções acima.
create policy excepcional_ler on public.acesso_excepcional for select to authenticated
  using (administrador_id = auth.uid() or app.atende_aluno(aluno_id) or app.e_o_aluno_ou_responsavel(aluno_id));
create policy excepcional_pedir on public.acesso_excepcional for insert to authenticated
  with check (administrador_id = auth.uid() and app.administra(organizacao_id)
              and liberado_em is null and consentido_em is null and expira_em is null);

-- solicitacao_titular: o aluno e o responsável abrem e veem; quem administra vê e atende.
create policy solicitacao_ler on public.solicitacao_titular for select to authenticated
  using (app.administra(organizacao_id) or app.e_o_aluno_ou_responsavel(aluno_id));
create policy solicitacao_abrir on public.solicitacao_titular for insert to authenticated
  with check (app.e_o_aluno_ou_responsavel(aluno_id) and situacao = 'aberta');
create policy solicitacao_atender on public.solicitacao_titular for update to authenticated
  using (app.administra(organizacao_id)) with check (app.administra(organizacao_id));

-- equipe_suporte: nenhuma política; só o servidor lê e escreve.
