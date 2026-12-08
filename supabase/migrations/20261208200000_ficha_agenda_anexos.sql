-- Lote 5 do banco: ficha de treino, agenda, anexos e notificações.
-- Referência: docs/especificacao/02-requisitos-mvp.md (M11, M12, M14) e entregáveis 4 e 6.
--
-- Regras deste lote:
-- - Ficha: rascunho editável pelo profissional que atende; publicar é função, que torna a ficha
--   vigente e manda a anterior para o histórico; ficha publicada não muda.
-- - Vencimento da ficha é calculado (não gravado): por semanas, a partir do início.
-- - Agendamento do aluno: dentro da disponibilidade, fora dos bloqueios, sem sobrepor outro
--   horário do profissional, seguindo a política da academia (antecedência, remarcações, aprovação).
-- - Notificação guarda só o evento e o link; o texto vem de modelo fixo, sem dado de saúde.

create schema if not exists extensions;
create extension if not exists btree_gist with schema extensions;

-- ---------------------------------------------------------------------------
-- Ficha de treino
-- ---------------------------------------------------------------------------

create table public.exercicio (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references public.organizacao (id) on delete restrict,
  nome text not null check (length(trim(nome)) > 0),
  grupo_muscular text,
  equipamento text,
  observacoes text,
  gif_anexo_id uuid,
  -- M11-01: quem envia o GIF declara ter direito de uso da imagem e da pessoa filmada.
  direito_de_uso_declarado_em timestamptz,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  check (gif_anexo_id is null or direito_de_uso_declarado_em is not null)
);
create index exercicio_organizacao_idx on public.exercicio (organizacao_id) where ativo;

create table public.ficha (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references public.organizacao (id) on delete restrict,
  aluno_id uuid not null references public.aluno (id) on delete restrict,
  profissional_id uuid not null references public.profissional (id) on delete restrict,
  objetivo text,
  inicio date not null default current_date,
  validade_semanas int check (validade_semanas between 1 and 52),
  validade_sessoes int check (validade_sessoes between 1 and 200),
  situacao text not null default 'rascunho' check (situacao in ('rascunho', 'vigente', 'substituida')),
  substitui uuid references public.ficha (id) on delete restrict,
  motivo_troca text,
  -- Formas de troca que valem para este aluno (M11-05) e aviso antes do vencimento (M11-03).
  troca_por_tempo boolean not null default true,
  troca_por_pedido boolean not null default true,
  aviso_dias int not null default 7 check (aviso_dias between 0 and 60),
  publicada_em timestamptz,
  publicada_por uuid,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  check (num_nonnulls(validade_semanas, validade_sessoes) = 1)
);
create index ficha_aluno_idx on public.ficha (aluno_id, situacao);
create unique index ficha_uma_vigente_idx on public.ficha (aluno_id) where situacao = 'vigente';

create table public.ficha_sessao (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references public.organizacao (id) on delete restrict,
  ficha_id uuid not null references public.ficha (id) on delete cascade,
  nome text not null,
  ordem int not null default 1,
  criado_em timestamptz not null default now()
);
create index ficha_sessao_ficha_idx on public.ficha_sessao (ficha_id);

create table public.ficha_item (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references public.organizacao (id) on delete restrict,
  ficha_sessao_id uuid not null references public.ficha_sessao (id) on delete cascade,
  tipo text not null check (tipo in ('forca', 'aerobio')),
  exercicio_id uuid references public.exercicio (id) on delete restrict,
  ordem int not null default 1,
  series int check (series between 1 and 20),
  repeticoes text,
  tempo_s int check (tempo_s > 0),
  carga_kg numeric check (carga_kg >= 0),
  carga_pct_1rm numeric check (carga_pct_1rm > 0 and carga_pct_1rm <= 100),
  intervalo_s int check (intervalo_s >= 0),
  cadencia text,
  pse numeric check (pse >= 0 and pse <= 20),
  rir int check (rir between 0 and 10),
  metodo text,
  modalidade text,
  duracao_min int check (duracao_min > 0),
  zona_fc text,
  observacoes text,
  criado_em timestamptz not null default now(),
  check (tipo = 'aerobio' or exercicio_id is not null),
  check (carga_kg is null or carga_pct_1rm is null)
);
create index ficha_item_sessao_idx on public.ficha_item (ficha_sessao_id);

create table public.registro_treino (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references public.organizacao (id) on delete restrict,
  aluno_id uuid not null references public.aluno (id) on delete restrict,
  ficha_item_id uuid not null references public.ficha_item (id) on delete restrict,
  data date not null default current_date,
  carga_kg numeric check (carga_kg >= 0),
  repeticoes int check (repeticoes >= 0),
  pse_sessao numeric check (pse_sessao >= 0 and pse_sessao <= 20),
  comentario text,
  dor text,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid()
);
create index registro_treino_aluno_idx on public.registro_treino (aluno_id, data desc);

create table public.pedido_troca (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references public.organizacao (id) on delete restrict,
  aluno_id uuid not null references public.aluno (id) on delete restrict,
  ficha_id uuid not null references public.ficha (id) on delete restrict,
  motivo text not null check (length(trim(motivo)) > 0),
  situacao text not null default 'pendente' check (situacao in ('pendente', 'aprovado', 'recusado', 'agendado')),
  resposta text,
  respondido_em timestamptz,
  respondido_por uuid,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  check (situacao <> 'recusado' or resposta is not null)
);
create index pedido_troca_aluno_idx on public.pedido_troca (aluno_id, situacao);

-- ---------------------------------------------------------------------------
-- Agenda
-- ---------------------------------------------------------------------------

-- Política da academia. Nulo = sem limite.
create table public.politica_agenda (
  organizacao_id uuid primary key references public.organizacao (id) on delete restrict,
  antecedencia_min_horas int check (antecedencia_min_horas >= 0),
  limite_remarcacoes int check (limite_remarcacoes >= 0),
  exige_aprovacao boolean not null default false,
  atualizado_em timestamptz not null default now()
);

create table public.tipo_atendimento (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references public.organizacao (id) on delete restrict,
  nome text not null,
  duracao_min int not null check (duracao_min between 5 and 480),
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

create table public.disponibilidade (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references public.organizacao (id) on delete restrict,
  profissional_id uuid not null references public.profissional (id) on delete cascade,
  unidade_id uuid not null references public.unidade (id) on delete restrict,
  dia_semana int not null check (dia_semana between 0 and 6), -- 0 = domingo
  inicio time not null,
  fim time not null,
  criado_em timestamptz not null default now(),
  check (fim > inicio)
);
create index disponibilidade_prof_idx on public.disponibilidade (profissional_id, dia_semana);

-- M12-01: bloqueios pontuais (folga, feriado) removem horários livres.
create table public.bloqueio_agenda (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references public.organizacao (id) on delete restrict,
  profissional_id uuid not null references public.profissional (id) on delete cascade,
  periodo tstzrange not null check (not isempty(periodo)),
  motivo text,
  criado_em timestamptz not null default now()
);

create table public.agendamento (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references public.organizacao (id) on delete restrict,
  aluno_id uuid not null references public.aluno (id) on delete restrict,
  profissional_id uuid not null references public.profissional (id) on delete restrict,
  unidade_id uuid not null references public.unidade (id) on delete restrict,
  tipo_atendimento_id uuid not null references public.tipo_atendimento (id) on delete restrict,
  periodo tstzrange not null check (not isempty(periodo)),
  situacao text not null default 'confirmado'
    check (situacao in ('solicitado', 'confirmado', 'cancelado', 'presente', 'falta')),
  remarcacoes int not null default 0,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  -- O mesmo profissional não tem dois atendimentos ativos ao mesmo tempo.
  constraint agendamento_sem_sobreposicao exclude using gist
    (profissional_id with =, periodo with &&) where (situacao in ('solicitado', 'confirmado'))
);
create index agendamento_aluno_idx on public.agendamento (aluno_id);

-- ---------------------------------------------------------------------------
-- Anexos e notificações
-- ---------------------------------------------------------------------------

create table public.anexo (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references public.organizacao (id) on delete restrict,
  -- Nulo para arquivos da academia (GIF de exercício); preenchido para documentos do aluno.
  aluno_id uuid references public.aluno (id) on delete restrict,
  entidade text not null check (entidade in ('exercicio', 'liberacao_medica', 'exame', 'laudo_externo', 'foto_postural', 'outro')),
  entidade_id uuid,
  caminho text not null unique,
  tipo_mime text not null,
  hash text not null check (hash ~ '^[0-9a-f]{64}$'),
  fonte text,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  check ((entidade = 'exercicio') = (aluno_id is null)),
  -- O caminho no bucket começa pela organização, para as regras do Storage.
  check (caminho like organizacao_id::text || '/%')
);
create index anexo_aluno_idx on public.anexo (aluno_id) where aluno_id is not null;

alter table public.exercicio
  add constraint exercicio_gif_fk foreign key (gif_anexo_id) references public.anexo (id) on delete set null;

-- Eventos do MVP (M14-01). O texto mostrado vem de modelo fixo por evento.
create table public.notificacao (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid references public.organizacao (id) on delete restrict,
  usuario_id uuid not null references public.usuario (id) on delete cascade,
  evento text not null check (evento in ('questionario_pendente', 'orientacoes_preparo', 'laudo_disponivel',
    'reavaliacao_proxima', 'ficha_a_vencer', 'resposta_pedido_troca', 'lembrete_agenda')),
  link text not null check (link like '/%'),
  canal text not null check (canal in ('push', 'email')),
  enviada_em timestamptz,
  lida_em timestamptz,
  criado_em timestamptz not null default now()
);
create index notificacao_usuario_idx on public.notificacao (usuario_id, criado_em desc);

create table public.preferencia_notificacao (
  usuario_id uuid not null references public.usuario (id) on delete cascade,
  evento text not null,
  ativo boolean not null default true,
  primary key (usuario_id, evento)
);

-- ---------------------------------------------------------------------------
-- Regras
-- ---------------------------------------------------------------------------

-- Organização herdada para as novas tabelas.
create or replace function app.herdar_organizacao_lote5()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  org uuid;
  j jsonb := to_jsonb(new);
begin
  if tg_table_name = 'ficha_sessao' then
    select f.organizacao_id into org from public.ficha f where f.id = (j ->> 'ficha_id')::uuid;
  elsif tg_table_name = 'ficha_item' then
    select s.organizacao_id into org from public.ficha_sessao s where s.id = (j ->> 'ficha_sessao_id')::uuid;
  elsif tg_table_name in ('disponibilidade', 'bloqueio_agenda') then
    select p.organizacao_id into org from public.profissional p where p.id = (j ->> 'profissional_id')::uuid;
  else
    select a.organizacao_id into org from public.aluno a where a.id = (j ->> 'aluno_id')::uuid;
  end if;
  if org is null then
    raise exception 'registro de origem não encontrado' using errcode = '23503';
  end if;
  new.organizacao_id := org;
  return new;
end;
$$;

-- Ficha: profissional e aluno da mesma organização; publicada não muda.
create or replace function app.conferir_ficha()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and old.situacao <> 'rascunho'
     and coalesce(current_setting('app.servidor', true), '') <> 'sim' then
    raise exception 'ficha publicada não é editada; publique uma nova' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profissional p
                 where p.id = new.profissional_id and p.organizacao_id = new.organizacao_id) then
    raise exception 'profissional de outra organização' using errcode = '23514';
  end if;
  return new;
end;
$$;

-- Sessões e itens só mudam enquanto a ficha é rascunho.
create or replace function app.conferir_ficha_rascunho()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  f uuid;
  linha jsonb := to_jsonb(coalesce(new, old));
begin
  if tg_table_name = 'ficha_sessao' then
    f := (linha ->> 'ficha_id')::uuid;
  else
    select s.ficha_id into f from public.ficha_sessao s where s.id = (linha ->> 'ficha_sessao_id')::uuid;
  end if;
  if not exists (select 1 from public.ficha x where x.id = f and x.situacao = 'rascunho') then
    raise exception 'ficha publicada não é editada; publique uma nova' using errcode = '42501';
  end if;
  return coalesce(new, old);
end;
$$;

-- Vence em: por semanas, a partir do início. Por sessões, depende dos registros (nulo aqui).
create or replace function app.ficha_vence_em(f public.ficha)
returns date
language sql
immutable
set search_path = ''
as $$
  select case when f.validade_semanas is not null then f.inicio + 7 * f.validade_semanas end;
$$;

-- Publicar: torna a ficha vigente e manda a anterior para o histórico (M11-04, M11-07).
create or replace function app.publicar_ficha(p_ficha uuid, p_motivo text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  f public.ficha;
  anterior uuid;
begin
  select * into f from public.ficha where id = p_ficha for update;
  if f.id is null or not app.atende_aluno(f.aluno_id)
     or f.profissional_id is distinct from app.profissional_atual(f.organizacao_id) then
    raise exception 'só o profissional que atende publica a ficha' using errcode = '42501';
  end if;
  if f.situacao <> 'rascunho' then
    raise exception 'ficha já publicada' using errcode = '42501';
  end if;
  if not exists (select 1 from public.ficha_item i join public.ficha_sessao s on s.id = i.ficha_sessao_id
                 where s.ficha_id = p_ficha) then
    raise exception 'a ficha precisa de pelo menos um exercício' using errcode = '23514';
  end if;
  select id into anterior from public.ficha where aluno_id = f.aluno_id and situacao = 'vigente' for update;
  perform set_config('app.servidor', 'sim', true);
  if anterior is not null then
    update public.ficha set situacao = 'substituida' where id = anterior;
  end if;
  update public.ficha
     set situacao = 'vigente', publicada_em = now(), publicada_por = auth.uid(),
         substitui = anterior, motivo_troca = coalesce(p_motivo, motivo_troca)
   where id = p_ficha;
  perform set_config('app.servidor', '', true);
end;
$$;

-- Pedido de troca: só para ficha vigente do aluno e se a troca por pedido vale para ele.
create or replace function app.conferir_pedido_troca()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if not exists (select 1 from public.ficha f where f.id = new.ficha_id and f.aluno_id = new.aluno_id
                   and f.situacao = 'vigente' and f.troca_por_pedido) then
      raise exception 'troca por pedido não vale para esta ficha' using errcode = '23514';
    end if;
    new.situacao := 'pendente';
    return new;
  end if;
  if old.situacao <> 'pendente' then
    raise exception 'pedido já respondido' using errcode = '42501';
  end if;
  if (to_jsonb(new) - 'situacao' - 'resposta' - 'respondido_em' - 'respondido_por')
     <> (to_jsonb(old) - 'situacao' - 'resposta' - 'respondido_em' - 'respondido_por') then
    raise exception 'só a resposta do pedido muda' using errcode = '42501';
  end if;
  new.respondido_em := now();
  new.respondido_por := auth.uid();
  return new;
end;
$$;

-- Agendamento: regras para o aluno (o profissional marca livremente na própria agenda).
create or replace function app.conferir_agendamento()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  pol public.politica_agenda;
  fuso text;
  inicio_local timestamp;
  fim_local timestamp;
  pelo_aluno boolean := app.e_o_aluno_ou_responsavel(new.aluno_id) and not app.atende_aluno(new.aluno_id);
begin
  select * into pol from public.politica_agenda where organizacao_id = new.organizacao_id;
  select u.fuso_horario into fuso from public.unidade u
   where u.id = new.unidade_id and u.organizacao_id = new.organizacao_id;
  if fuso is null then
    raise exception 'unidade de outra organização' using errcode = '23514';
  end if;
  if not exists (select 1 from public.profissional p
                 where p.id = new.profissional_id and p.organizacao_id = new.organizacao_id) then
    raise exception 'profissional de outra organização' using errcode = '23514';
  end if;

  if not pelo_aluno then
    return new;
  end if;

  -- Antecedência mínima vale para marcar, remarcar e cancelar.
  if pol.antecedencia_min_horas is not null
     and lower(coalesce(case when tg_op = 'UPDATE' then old.periodo end, new.periodo))
         < now() + make_interval(hours => pol.antecedencia_min_horas) then
    raise exception 'fora da antecedência mínima da academia' using errcode = '23514';
  end if;

  if tg_op = 'UPDATE' then
    if new.situacao not in ('cancelado', old.situacao)
       or (to_jsonb(new) - 'periodo' - 'situacao' - 'remarcacoes' - 'atualizado_em')
          <> (to_jsonb(old) - 'periodo' - 'situacao' - 'remarcacoes' - 'atualizado_em') then
      raise exception 'o aluno só remarca ou cancela' using errcode = '42501';
    end if;
    if new.periodo <> old.periodo then
      new.remarcacoes := old.remarcacoes + 1;
      if pol.limite_remarcacoes is not null and new.remarcacoes > pol.limite_remarcacoes then
        raise exception 'limite de remarcações atingido' using errcode = '23514';
      end if;
      new.situacao := case when coalesce(pol.exige_aprovacao, false) then 'solicitado' else 'confirmado' end;
    else
      return new;  -- cancelamento
    end if;
  else
    new.situacao := case when coalesce(pol.exige_aprovacao, false) then 'solicitado' else 'confirmado' end;
    new.remarcacoes := 0;
  end if;

  -- Dentro de um horário de disponibilidade do profissional, na unidade, e fora de bloqueios.
  inicio_local := lower(new.periodo) at time zone fuso;
  fim_local := upper(new.periodo) at time zone fuso;
  if inicio_local::date <> (fim_local - interval '1 microsecond')::date or not exists (
    select 1 from public.disponibilidade d
    where d.profissional_id = new.profissional_id and d.unidade_id = new.unidade_id
      and d.dia_semana = extract(dow from inicio_local)::int
      and d.inicio <= inicio_local::time and d.fim >= fim_local::time
  ) then
    raise exception 'horário fora da disponibilidade do profissional' using errcode = '23514';
  end if;
  if exists (select 1 from public.bloqueio_agenda b
             where b.profissional_id = new.profissional_id and b.periodo && new.periodo) then
    raise exception 'horário bloqueado pelo profissional' using errcode = '23514';
  end if;
  if upper(new.periodo) - lower(new.periodo) <> (
       select make_interval(mins => t.duracao_min) from public.tipo_atendimento t
       where t.id = new.tipo_atendimento_id and t.organizacao_id = new.organizacao_id) then
    raise exception 'a duração não confere com o tipo de atendimento' using errcode = '23514';
  end if;
  return new;
end;
$$;

-- Anexo do aluno: organização do aluno; GIF de exercício: organização informada, conferida pelo RLS.
create or replace function app.conferir_anexo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.aluno_id is not null then
    select a.organizacao_id into new.organizacao_id from public.aluno a where a.id = new.aluno_id;
  end if;
  return new;
end;
$$;

-- Notificação: o usuário só marca como lida.
create or replace function app.conferir_leitura_notificacao()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (to_jsonb(new) - 'lida_em') <> (to_jsonb(old) - 'lida_em') then
    raise exception 'só a leitura da notificação muda' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- Gatilhos (os de organização começam com a0_ para rodar antes das conferências)
create trigger a0_ficha_organizacao before insert on public.ficha
  for each row execute function app.herdar_organizacao_lote5();
create trigger ficha_conferir before insert or update on public.ficha
  for each row execute function app.conferir_ficha();
create trigger a0_ficha_sessao_organizacao before insert on public.ficha_sessao
  for each row execute function app.herdar_organizacao_lote5();
create trigger ficha_sessao_rascunho before insert or update or delete on public.ficha_sessao
  for each row execute function app.conferir_ficha_rascunho();
create trigger a0_ficha_item_organizacao before insert on public.ficha_item
  for each row execute function app.herdar_organizacao_lote5();
create trigger ficha_item_rascunho before insert or update or delete on public.ficha_item
  for each row execute function app.conferir_ficha_rascunho();
create trigger a0_registro_treino_organizacao before insert on public.registro_treino
  for each row execute function app.herdar_organizacao_lote5();
create trigger a0_pedido_troca_organizacao before insert on public.pedido_troca
  for each row execute function app.herdar_organizacao_lote5();
create trigger pedido_troca_conferir before insert or update on public.pedido_troca
  for each row execute function app.conferir_pedido_troca();
create trigger a0_disponibilidade_organizacao before insert on public.disponibilidade
  for each row execute function app.herdar_organizacao_lote5();
create trigger a0_bloqueio_organizacao before insert on public.bloqueio_agenda
  for each row execute function app.herdar_organizacao_lote5();
create trigger a0_agendamento_organizacao before insert on public.agendamento
  for each row execute function app.herdar_organizacao_lote5();
create trigger agendamento_conferir before insert or update on public.agendamento
  for each row execute function app.conferir_agendamento();
create trigger anexo_conferir before insert on public.anexo
  for each row execute function app.conferir_anexo();
create or replace function app.bloquear_alteracao_anexo()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'anexo não pode ser alterado; envie um novo arquivo' using errcode = '42501';
end;
$$;

create trigger anexo_imutavel before update on public.anexo
  for each row execute function app.bloquear_alteracao_anexo();
create trigger notificacao_leitura before update on public.notificacao
  for each row execute function app.conferir_leitura_notificacao();

do $$
declare
  t text;
begin
  foreach t in array array['exercicio', 'ficha', 'agendamento']
  loop
    execute format('create trigger %I_atualizado_em before update on public.%I
                    for each row execute function app.tocar_atualizado_em()', t, t);
  end loop;
  foreach t in array array['exercicio', 'ficha', 'ficha_sessao', 'ficha_item', 'registro_treino',
                           'pedido_troca', 'disponibilidade', 'bloqueio_agenda', 'agendamento', 'anexo']
  loop
    execute format('create trigger %I_auditoria after insert or update or delete on public.%I
                    for each row execute function app.auditar()', t, t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Permissões e RLS
-- ---------------------------------------------------------------------------

create or replace function app.ficha_do_aluno(f uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select x.aluno_id from public.ficha x where x.id = f;
$$;

create or replace function app.ficha_da_sessao(s uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select x.ficha_id from public.ficha_sessao x where x.id = s;
$$;

-- Lê a ficha: quem atende, o aluno e o responsável (rascunho só quem atende).
create or replace function app.le_ficha(f uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.ficha x where x.id = f
      and (app.atende_aluno(x.aluno_id)
           or (x.situacao <> 'rascunho' and app.e_o_aluno_ou_responsavel(x.aluno_id))
           or (x.situacao <> 'rascunho' and app.administra(x.organizacao_id)))
  );
$$;

create or replace function app.edita_ficha(f uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.ficha x where x.id = f and x.situacao = 'rascunho'
      and app.atende_aluno(x.aluno_id) and x.profissional_id = app.profissional_atual(x.organizacao_id)
  );
$$;

revoke all on function app.ficha_vence_em(public.ficha), app.publicar_ficha(uuid, text),
  app.ficha_do_aluno(uuid), app.ficha_da_sessao(uuid), app.le_ficha(uuid), app.edita_ficha(uuid) from public;
grant execute on function app.ficha_vence_em(public.ficha), app.publicar_ficha(uuid, text),
  app.ficha_do_aluno(uuid), app.ficha_da_sessao(uuid), app.le_ficha(uuid), app.edita_ficha(uuid) to authenticated;

alter table public.exercicio enable row level security;
alter table public.ficha enable row level security;
alter table public.ficha_sessao enable row level security;
alter table public.ficha_item enable row level security;
alter table public.registro_treino enable row level security;
alter table public.pedido_troca enable row level security;
alter table public.politica_agenda enable row level security;
alter table public.tipo_atendimento enable row level security;
alter table public.disponibilidade enable row level security;
alter table public.bloqueio_agenda enable row level security;
alter table public.agendamento enable row level security;
alter table public.anexo enable row level security;
alter table public.notificacao enable row level security;
alter table public.preferencia_notificacao enable row level security;

revoke all on public.exercicio, public.ficha, public.ficha_sessao, public.ficha_item, public.registro_treino,
  public.pedido_troca, public.politica_agenda, public.tipo_atendimento, public.disponibilidade,
  public.bloqueio_agenda, public.agendamento, public.anexo, public.notificacao,
  public.preferencia_notificacao from anon, authenticated;
grant select, insert, update on public.exercicio, public.ficha, public.registro_treino, public.pedido_troca,
  public.politica_agenda, public.tipo_atendimento, public.agendamento to authenticated;
grant select, insert, update, delete on public.ficha_sessao, public.ficha_item, public.disponibilidade,
  public.bloqueio_agenda to authenticated;
grant select, insert on public.anexo to authenticated;
grant select on public.notificacao to authenticated;
grant update (lida_em) on public.notificacao to authenticated;
grant select, insert, update on public.preferencia_notificacao to authenticated;

-- exercicio: a academia toda lê; profissionais e quem administra cadastram.
create policy exercicio_ler on public.exercicio for select to authenticated
  using (app.membro(organizacao_id));
create policy exercicio_criar on public.exercicio for insert to authenticated
  with check (app.tem_papel(organizacao_id, array['administrador', 'profissional', 'autonomo']));
create policy exercicio_editar on public.exercicio for update to authenticated
  using (app.tem_papel(organizacao_id, array['administrador', 'profissional', 'autonomo']))
  with check (app.tem_papel(organizacao_id, array['administrador', 'profissional', 'autonomo']));

-- ficha: o profissional que atende monta em seu nome; a matriz dá leitura ao administrador,
-- ao aluno e ao responsável (fichas publicadas).
create policy ficha_ler on public.ficha for select to authenticated using (app.le_ficha(id));
create policy ficha_criar on public.ficha for insert to authenticated
  with check (situacao = 'rascunho' and app.atende_aluno(aluno_id)
              and profissional_id = app.profissional_atual(organizacao_id));
create policy ficha_editar on public.ficha for update to authenticated
  using (app.edita_ficha(id)) with check (situacao = 'rascunho' and app.atende_aluno(aluno_id));

create policy ficha_sessao_ler on public.ficha_sessao for select to authenticated using (app.le_ficha(ficha_id));
create policy ficha_sessao_escrever on public.ficha_sessao for all to authenticated
  using (app.edita_ficha(ficha_id)) with check (app.edita_ficha(ficha_id));
create policy ficha_item_ler on public.ficha_item for select to authenticated
  using (app.le_ficha(app.ficha_da_sessao(ficha_sessao_id)));
create policy ficha_item_escrever on public.ficha_item for all to authenticated
  using (app.edita_ficha(app.ficha_da_sessao(ficha_sessao_id)))
  with check (app.edita_ficha(app.ficha_da_sessao(ficha_sessao_id)));

-- registro_treino: o aluno e o responsável registram e corrigem; o profissional que atende lê.
create policy registro_ler on public.registro_treino for select to authenticated
  using (app.atende_aluno(aluno_id) or app.e_o_aluno_ou_responsavel(aluno_id));
create policy registro_criar on public.registro_treino for insert to authenticated
  with check (app.e_o_aluno_ou_responsavel(aluno_id));
create policy registro_editar on public.registro_treino for update to authenticated
  using (app.e_o_aluno_ou_responsavel(aluno_id)) with check (app.e_o_aluno_ou_responsavel(aluno_id));

-- pedido_troca: o aluno e o responsável pedem; o profissional que atende responde; a academia lê.
create policy pedido_ler on public.pedido_troca for select to authenticated
  using (app.atende_aluno(aluno_id) or app.e_o_aluno_ou_responsavel(aluno_id) or app.administra(organizacao_id));
create policy pedido_criar on public.pedido_troca for insert to authenticated
  with check (app.e_o_aluno_ou_responsavel(aluno_id));
create policy pedido_responder on public.pedido_troca for update to authenticated
  using (app.atende_aluno(aluno_id)) with check (app.atende_aluno(aluno_id));

-- Agenda: política e tipos pela administração; disponibilidade e bloqueios pelo próprio profissional.
create policy politica_ler on public.politica_agenda for select to authenticated
  using (app.membro(organizacao_id));
create policy politica_criar on public.politica_agenda for insert to authenticated
  with check (app.administra(organizacao_id));
create policy politica_editar on public.politica_agenda for update to authenticated
  using (app.administra(organizacao_id)) with check (app.administra(organizacao_id));
create policy tipo_ler on public.tipo_atendimento for select to authenticated
  using (app.membro(organizacao_id));
create policy tipo_criar on public.tipo_atendimento for insert to authenticated
  with check (app.administra(organizacao_id));
create policy tipo_editar on public.tipo_atendimento for update to authenticated
  using (app.administra(organizacao_id)) with check (app.administra(organizacao_id));
create policy disponibilidade_ler on public.disponibilidade for select to authenticated
  using (app.membro(organizacao_id));
create policy disponibilidade_escrever on public.disponibilidade for all to authenticated
  using (profissional_id = app.profissional_atual(organizacao_id) or app.administra(organizacao_id))
  with check (profissional_id = app.profissional_atual(organizacao_id) or app.administra(organizacao_id));
-- Bloqueios: o motivo é do profissional; o aluno vê só os horários livres (por função, no app).
create policy bloqueio_ler on public.bloqueio_agenda for select to authenticated
  using (profissional_id = app.profissional_atual(organizacao_id) or app.administra(organizacao_id));
create policy bloqueio_escrever on public.bloqueio_agenda for all to authenticated
  using (profissional_id = app.profissional_atual(organizacao_id) or app.administra(organizacao_id))
  with check (profissional_id = app.profissional_atual(organizacao_id) or app.administra(organizacao_id));

-- agendamento: o aluno e o responsável marcam, remarcam e cancelam os seus;
-- o profissional gere os da própria agenda; a administração vê e gere todos.
create policy agendamento_ler on public.agendamento for select to authenticated
  using (app.e_o_aluno_ou_responsavel(aluno_id) or profissional_id = app.profissional_atual(organizacao_id)
         or app.administra(organizacao_id));
create policy agendamento_criar on public.agendamento for insert to authenticated
  with check ((app.e_o_aluno_ou_responsavel(aluno_id) and exists (
                 select 1 from public.vinculo v where v.aluno_id = agendamento.aluno_id
                   and v.profissional_id = agendamento.profissional_id and v.situacao = 'ativo'))
              or (profissional_id = app.profissional_atual(organizacao_id) and app.atende_aluno(aluno_id))
              or app.administra(organizacao_id));
create policy agendamento_editar on public.agendamento for update to authenticated
  using (app.e_o_aluno_ou_responsavel(aluno_id) or profissional_id = app.profissional_atual(organizacao_id)
         or app.administra(organizacao_id))
  with check (app.e_o_aluno_ou_responsavel(aluno_id) or profissional_id = app.profissional_atual(organizacao_id)
              or app.administra(organizacao_id));

-- anexo: GIF de exercício, a academia; documento do aluno, quem lê dado clínico e o próprio aluno.
create policy anexo_ler on public.anexo for select to authenticated
  using ((aluno_id is null and app.membro(organizacao_id))
         or (aluno_id is not null and (app.le_clinico(aluno_id) or app.e_o_aluno_ou_responsavel(aluno_id))));
create policy anexo_criar on public.anexo for insert to authenticated
  with check ((aluno_id is null and app.tem_papel(organizacao_id, array['administrador', 'profissional', 'autonomo']))
              or (aluno_id is not null and (app.atende_aluno(aluno_id) or app.e_o_aluno_ou_responsavel(aluno_id))));

-- notificação e preferências: cada usuário as suas. Quem cria a notificação é o servidor.
create policy notificacao_ler on public.notificacao for select to authenticated
  using (usuario_id = auth.uid());
create policy notificacao_marcar_lida on public.notificacao for update to authenticated
  using (usuario_id = auth.uid()) with check (usuario_id = auth.uid());
create policy preferencia_propria on public.preferencia_notificacao for all to authenticated
  using (usuario_id = auth.uid()) with check (usuario_id = auth.uid());
