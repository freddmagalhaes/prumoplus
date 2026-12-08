-- Lote 3 do banco: avaliação, questionários, testes aplicados, medidas brutas,
-- resultados versionados, alertas, liberação médica e metas.
-- Referência: docs/especificacao/04-modelo-de-dados-e-arquitetura.md (domínio Avaliação)
-- e a matriz de permissões do entregável 6.
--
-- Regras deste lote:
-- - Medida bruta é imutável: corrigir é gravar outra medida que aponta para a corrigida, com motivo.
-- - Resultado nunca muda de valor: recálculo grava outro resultado e marca o anterior como não vigente.
-- - Avaliação concluída não recebe mais testes, medidas nem resultados.
-- - Lê quem atende o aluno; o administrador só com acesso excepcional válido.
--   O aluno passa a ver a avaliação quando o laudo for publicado (lote do laudo).

-- ---------------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------------

create table public.avaliacao (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references public.organizacao (id) on delete restrict,
  aluno_id uuid not null references public.aluno (id) on delete restrict,
  profissional_id uuid not null references public.profissional (id) on delete restrict,
  unidade_id uuid not null references public.unidade (id) on delete restrict,
  realizada_em timestamptz not null default now(),
  modelo text,
  situacao text not null default 'rascunho' check (situacao in ('rascunho', 'concluida')),
  concluida_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  criado_por uuid default auth.uid()
);
create index avaliacao_aluno_idx on public.avaliacao (aluno_id, realizada_em desc);

create table public.questionario_resposta (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references public.organizacao (id) on delete restrict,
  aluno_id uuid not null references public.aluno (id) on delete restrict,
  avaliacao_id uuid references public.avaliacao (id) on delete restrict,
  instrumento text not null check (instrumento in ('anamnese', 'parq_plus', 'ipaq_curto', 'triagem_acsm')),
  instrumento_versao text not null,
  respostas jsonb not null default '{}'::jsonb,
  preenchido_por uuid not null default auth.uid(),
  preenchido_em timestamptz not null default now(),
  validado_por uuid,
  validado_em timestamptz,
  atualizado_em timestamptz not null default now()
);
create index questionario_aluno_idx on public.questionario_resposta (aluno_id, instrumento);

create table public.teste_aplicado (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references public.organizacao (id) on delete restrict,
  avaliacao_id uuid not null references public.avaliacao (id) on delete restrict,
  protocolo text not null,
  protocolo_versao text not null,
  ordem int not null default 1 check (ordem >= 1),
  equipamento jsonb,
  condicoes text,
  aptidao_confirmada_em timestamptz,
  interrompido_motivo text,
  observacoes text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  criado_por uuid default auth.uid()
);
create index teste_aplicado_avaliacao_idx on public.teste_aplicado (avaliacao_id);

create table public.medida (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references public.organizacao (id) on delete restrict,
  teste_aplicado_id uuid not null references public.teste_aplicado (id) on delete restrict,
  variavel text not null,
  repeticao int not null default 1 check (repeticao >= 1),
  valor numeric not null,
  unidade text not null,
  lado text check (lado in ('direito', 'esquerdo')),
  substitui uuid references public.medida (id) on delete restrict,
  motivo_correcao text,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  check ((substitui is null) = (motivo_correcao is null)),
  check (motivo_correcao is null or length(trim(motivo_correcao)) >= 5)
);
create index medida_teste_idx on public.medida (teste_aplicado_id, variavel);

create table public.resultado (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references public.organizacao (id) on delete restrict,
  teste_aplicado_id uuid not null references public.teste_aplicado (id) on delete restrict,
  variavel text not null,
  valor numeric,
  unidade text,
  classificacao text,
  protocolo text not null,
  protocolo_versao text not null,
  calc_versao text not null,
  vigente boolean not null default true,
  calculado_em timestamptz not null default now(),
  criado_por uuid default auth.uid()
);
create index resultado_teste_idx on public.resultado (teste_aplicado_id, variavel) where vigente;

create table public.alerta (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references public.organizacao (id) on delete restrict,
  avaliacao_id uuid not null references public.avaliacao (id) on delete restrict,
  tipo text not null check (tipo in
    ('triagem', 'fora_da_populacao', 'medida_fora_da_faixa', 'medicamento_fc', 'interrupcao', 'outro')),
  mensagem text not null,
  reconhecido_em timestamptz,
  reconhecido_por uuid,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid()
);
create index alerta_avaliacao_idx on public.alerta (avaliacao_id);

create table public.liberacao_medica (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references public.organizacao (id) on delete restrict,
  aluno_id uuid not null references public.aluno (id) on delete restrict,
  -- As 4 condutas do formulário ePARmed-X+ (PAR-Q+ Collaboration, 2024).
  conduta text not null check (conduta in
    ('sem_atividade', 'supervisao_medica', 'supervisao_profissional', 'liberado_sem_restricao')),
  medico_nome text not null,
  crm text not null,
  data_liberacao date not null,
  -- A liberação do ePARmed-X+ vale 6 meses; o profissional pode informar validade menor.
  valida_ate date not null,
  motivo text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  check (valida_ate >= data_liberacao and valida_ate <= data_liberacao + interval '6 months')
);
create index liberacao_aluno_idx on public.liberacao_medica (aluno_id, valida_ate desc);

create table public.meta (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references public.organizacao (id) on delete restrict,
  aluno_id uuid not null references public.aluno (id) on delete restrict,
  variavel text not null,
  protocolo text,
  valor_alvo numeric not null,
  unidade text not null,
  prazo date not null,
  data_reavaliacao date,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  criado_por uuid default auth.uid()
);
create index meta_aluno_idx on public.meta (aluno_id);

-- ---------------------------------------------------------------------------
-- Coerência e imutabilidade
-- ---------------------------------------------------------------------------

-- A organização das tabelas-filhas vem sempre da mãe: o app não consegue escolher outra.
create or replace function app.herdar_organizacao()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  org uuid;
begin
  if tg_table_name in ('teste_aplicado', 'alerta') then
    select a.organizacao_id into org from public.avaliacao a
    where a.id = (to_jsonb(new) ->> 'avaliacao_id')::uuid;
  elsif tg_table_name in ('medida', 'resultado') then
    select t.organizacao_id into org from public.teste_aplicado t
    where t.id = (to_jsonb(new) ->> 'teste_aplicado_id')::uuid;
  elsif tg_table_name = 'avaliacao' then
    -- avaliação: aluno, profissional e unidade da mesma organização
    select a.organizacao_id into org from public.aluno a where a.id = (to_jsonb(new) ->> 'aluno_id')::uuid;
    if not exists (
      select 1 from public.profissional p join public.unidade u on u.organizacao_id = p.organizacao_id
      where p.id = (to_jsonb(new) ->> 'profissional_id')::uuid
        and u.id = (to_jsonb(new) ->> 'unidade_id')::uuid and p.organizacao_id = org
    ) then
      raise exception 'profissional ou unidade de outra organização' using errcode = '23514';
    end if;
  else
    -- tabelas ligadas direto ao aluno
    select a.organizacao_id into org from public.aluno a
    where a.id = (to_jsonb(new) ->> 'aluno_id')::uuid;
  end if;
  if org is null then
    raise exception 'registro de origem não encontrado' using errcode = '23503';
  end if;
  new.organizacao_id := org;
  return new;
end;
$$;

-- Avaliação concluída: nada mais muda nela nem nos seus testes, medidas e resultados.
create or replace function app.avaliacao_aberta(av uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.avaliacao a where a.id = av and a.situacao = 'rascunho');
$$;

create or replace function app.conferir_avaliacao_aberta()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  av uuid;
begin
  if tg_table_name = 'avaliacao' then
    if old.situacao = 'concluida' then
      raise exception 'avaliação concluída não pode ser alterada' using errcode = '42501';
    end if;
    if new.situacao = 'concluida' then
      new.concluida_em := now();
    end if;
    return new;
  elsif tg_table_name = 'teste_aplicado' then
    av := new.avaliacao_id;
  else
    select t.avaliacao_id into av from public.teste_aplicado t
    where t.id = (to_jsonb(new) ->> 'teste_aplicado_id')::uuid;
  end if;
  if not app.avaliacao_aberta(av) then
    raise exception 'avaliação concluída não recebe alterações' using errcode = '42501';
  end if;
  return new;
end;
$$;

create or replace function app.bloquear_alteracao_medida()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'medida não pode ser alterada nem apagada; grave uma correção com motivo'
    using errcode = '42501';
end;
$$;

-- A correção aponta para uma medida do mesmo teste e variável.
create or replace function app.conferir_correcao_medida()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.substitui is not null and not exists (
    select 1 from public.medida m
    where m.id = new.substitui and m.teste_aplicado_id = new.teste_aplicado_id and m.variavel = new.variavel
  ) then
    raise exception 'a correção deve apontar para uma medida do mesmo teste e variável' using errcode = '23514';
  end if;
  return new;
end;
$$;

-- Resultado: só pode deixar de ser vigente.
create or replace function app.conferir_alteracao_resultado()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not (old.vigente and not new.vigente
          and (to_jsonb(new) - 'vigente') = (to_jsonb(old) - 'vigente')) then
    raise exception 'resultado não muda; recalcule gravando um novo e marque este como não vigente'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

-- Alerta: só o reconhecimento muda, uma vez.
create or replace function app.conferir_alteracao_alerta()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.reconhecido_em is not null or new.reconhecido_em is null
     or (to_jsonb(new) - 'reconhecido_em' - 'reconhecido_por')
        <> (to_jsonb(old) - 'reconhecido_em' - 'reconhecido_por') then
    raise exception 'alerta só pode ser reconhecido, uma vez' using errcode = '42501';
  end if;
  new.reconhecido_por := auth.uid();
  return new;
end;
$$;

-- Questionário: depois de validado pelo profissional, não muda mais.
create or replace function app.conferir_alteracao_questionario()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.validado_em is not null then
    raise exception 'questionário validado não pode ser alterado' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger avaliacao_organizacao before insert or update of aluno_id, profissional_id, unidade_id
  on public.avaliacao for each row execute function app.herdar_organizacao();
create trigger avaliacao_aberta before update on public.avaliacao
  for each row execute function app.conferir_avaliacao_aberta();

create trigger teste_organizacao before insert on public.teste_aplicado
  for each row execute function app.herdar_organizacao();
create trigger teste_aberta before insert or update on public.teste_aplicado
  for each row execute function app.conferir_avaliacao_aberta();

create trigger medida_organizacao before insert on public.medida
  for each row execute function app.herdar_organizacao();
create trigger medida_aberta before insert on public.medida
  for each row execute function app.conferir_avaliacao_aberta();
create trigger medida_correcao before insert on public.medida
  for each row execute function app.conferir_correcao_medida();
create trigger medida_imutavel before update or delete on public.medida
  for each row execute function app.bloquear_alteracao_medida();

create trigger resultado_organizacao before insert on public.resultado
  for each row execute function app.herdar_organizacao();
create trigger resultado_aberta before insert on public.resultado
  for each row execute function app.conferir_avaliacao_aberta();
create trigger resultado_alteracao before update on public.resultado
  for each row execute function app.conferir_alteracao_resultado();

create trigger alerta_organizacao before insert on public.alerta
  for each row execute function app.herdar_organizacao();
create trigger alerta_alteracao before update on public.alerta
  for each row execute function app.conferir_alteracao_alerta();

create trigger questionario_organizacao before insert on public.questionario_resposta
  for each row execute function app.herdar_organizacao();
create trigger questionario_alteracao before update on public.questionario_resposta
  for each row execute function app.conferir_alteracao_questionario();

create trigger liberacao_organizacao before insert on public.liberacao_medica
  for each row execute function app.herdar_organizacao();
create trigger meta_organizacao before insert on public.meta
  for each row execute function app.herdar_organizacao();

do $$
declare
  t text;
begin
  foreach t in array array['avaliacao', 'questionario_resposta', 'teste_aplicado',
                           'liberacao_medica', 'meta']
  loop
    execute format('create trigger %I_atualizado_em before update on public.%I
                    for each row execute function app.tocar_atualizado_em()', t, t);
  end loop;
  foreach t in array array['avaliacao', 'questionario_resposta', 'teste_aplicado', 'medida',
                           'resultado', 'alerta', 'liberacao_medica', 'meta']
  loop
    execute format('create trigger %I_auditoria after insert or update or delete on public.%I
                    for each row execute function app.auditar()', t, t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Funções de permissão da avaliação
-- ---------------------------------------------------------------------------

-- Dado clínico do aluno: o profissional que atende, ou o administrador com acesso excepcional.
create or replace function app.le_clinico(aluno uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select app.atende_aluno(aluno) or app.acesso_excepcional_valido(aluno);
$$;

create or replace function app.le_avaliacao(av uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.avaliacao a where a.id = av and app.le_clinico(a.aluno_id));
$$;

-- Edita: o profissional responsável pela avaliação, que ainda atende o aluno.
create or replace function app.edita_avaliacao(av uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.avaliacao a
    join public.profissional p on p.id = a.profissional_id
    where a.id = av and p.usuario_id = auth.uid() and app.atende_aluno(a.aluno_id)
  );
$$;

create or replace function app.avaliacao_do_teste(teste uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select t.avaliacao_id from public.teste_aplicado t where t.id = teste;
$$;

revoke all on function app.le_clinico(uuid), app.le_avaliacao(uuid), app.edita_avaliacao(uuid),
  app.avaliacao_do_teste(uuid), app.avaliacao_aberta(uuid) from public;
grant execute on function app.le_clinico(uuid), app.le_avaliacao(uuid), app.edita_avaliacao(uuid),
  app.avaliacao_do_teste(uuid), app.avaliacao_aberta(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.avaliacao enable row level security;
alter table public.questionario_resposta enable row level security;
alter table public.teste_aplicado enable row level security;
alter table public.medida enable row level security;
alter table public.resultado enable row level security;
alter table public.alerta enable row level security;
alter table public.liberacao_medica enable row level security;
alter table public.meta enable row level security;

revoke all on public.avaliacao, public.questionario_resposta, public.teste_aplicado, public.medida,
  public.resultado, public.alerta, public.liberacao_medica, public.meta from anon, authenticated;
grant select, insert, update on public.avaliacao, public.questionario_resposta, public.teste_aplicado,
  public.resultado, public.alerta, public.liberacao_medica, public.meta to authenticated;
grant select, insert on public.medida to authenticated;

-- avaliacao: o profissional que atende cria em seu nome; lê quem pode ver dado clínico.
create policy avaliacao_ler on public.avaliacao for select to authenticated
  using (app.le_clinico(aluno_id));
create policy avaliacao_criar on public.avaliacao for insert to authenticated
  with check (app.atende_aluno(aluno_id)
              and profissional_id = app.profissional_atual(organizacao_id));
create policy avaliacao_editar on public.avaliacao for update to authenticated
  using (app.edita_avaliacao(id)) with check (app.edita_avaliacao(id));

-- teste, medida, resultado e alerta seguem a avaliação.
create policy teste_ler on public.teste_aplicado for select to authenticated
  using (app.le_avaliacao(avaliacao_id));
create policy teste_criar on public.teste_aplicado for insert to authenticated
  with check (app.edita_avaliacao(avaliacao_id));
create policy teste_editar on public.teste_aplicado for update to authenticated
  using (app.edita_avaliacao(avaliacao_id)) with check (app.edita_avaliacao(avaliacao_id));

create policy medida_ler on public.medida for select to authenticated
  using (app.le_avaliacao(app.avaliacao_do_teste(teste_aplicado_id)));
create policy medida_criar on public.medida for insert to authenticated
  with check (app.edita_avaliacao(app.avaliacao_do_teste(teste_aplicado_id)));

create policy resultado_ler on public.resultado for select to authenticated
  using (app.le_avaliacao(app.avaliacao_do_teste(teste_aplicado_id)));
create policy resultado_criar on public.resultado for insert to authenticated
  with check (app.edita_avaliacao(app.avaliacao_do_teste(teste_aplicado_id)));
create policy resultado_editar on public.resultado for update to authenticated
  using (app.edita_avaliacao(app.avaliacao_do_teste(teste_aplicado_id)))
  with check (app.edita_avaliacao(app.avaliacao_do_teste(teste_aplicado_id)));

create policy alerta_ler on public.alerta for select to authenticated
  using (app.le_avaliacao(avaliacao_id));
create policy alerta_criar on public.alerta for insert to authenticated
  with check (app.edita_avaliacao(avaliacao_id));
create policy alerta_reconhecer on public.alerta for update to authenticated
  using (app.edita_avaliacao(avaliacao_id)) with check (app.edita_avaliacao(avaliacao_id));

-- questionario_resposta: o aluno e o responsável preenchem e corrigem antes da validação;
-- o profissional que atende lê, preenche e valida.
create policy questionario_ler on public.questionario_resposta for select to authenticated
  using (app.le_clinico(aluno_id) or app.e_o_aluno_ou_responsavel(aluno_id));
create policy questionario_criar on public.questionario_resposta for insert to authenticated
  with check (preenchido_por = auth.uid() and validado_em is null
              and (app.atende_aluno(aluno_id) or app.e_o_aluno_ou_responsavel(aluno_id)));
create policy questionario_editar_aluno on public.questionario_resposta for update to authenticated
  using (app.e_o_aluno_ou_responsavel(aluno_id))
  with check (app.e_o_aluno_ou_responsavel(aluno_id) and validado_em is null);
create policy questionario_validar on public.questionario_resposta for update to authenticated
  using (app.atende_aluno(aluno_id)) with check (app.atende_aluno(aluno_id));

-- liberacao_medica e meta: o profissional que atende registra; o aluno e o responsável leem.
create policy liberacao_ler on public.liberacao_medica for select to authenticated
  using (app.le_clinico(aluno_id) or app.e_o_aluno_ou_responsavel(aluno_id));
create policy liberacao_registrar on public.liberacao_medica for insert to authenticated
  with check (app.atende_aluno(aluno_id));
create policy liberacao_editar on public.liberacao_medica for update to authenticated
  using (app.atende_aluno(aluno_id)) with check (app.atende_aluno(aluno_id));

create policy meta_ler on public.meta for select to authenticated
  using (app.le_clinico(aluno_id) or app.e_o_aluno_ou_responsavel(aluno_id));
create policy meta_criar on public.meta for insert to authenticated
  with check (app.atende_aluno(aluno_id));
create policy meta_editar on public.meta for update to authenticated
  using (app.atende_aluno(aluno_id)) with check (app.atende_aluno(aluno_id));
