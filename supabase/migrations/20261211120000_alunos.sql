-- Lote 9 do banco: cadastro básico do aluno (M3-01) e liberação do acesso do
-- aluno ao app (M1-09), com histórico de liberações para a cobrança (M2-01).
-- Decisões do responsável técnico (11/12/2026):
-- - contato obrigatório: telefone ou e-mail; o e-mail só é exigido para liberar;
-- - menores de 18 anos: cadastro com responsável legal; o acesso do menor ao app
--   só é liberado com o consentimento do responsável (Marco 2);
-- - liberação e revogação ficam registradas com data, para o relatório de dias ativos.

-- ---------------------------------------------------------------------------
-- Cadastro: pelo menos um contato
-- ---------------------------------------------------------------------------

-- not valid: vale para todo cadastro novo ou alterado; não reprocessa linhas antigas.
alter table public.aluno add constraint aluno_contato check (
  nullif(trim(coalesce(telefone, '')), '') is not null
  or nullif(trim(coalesce(email, '')), '') is not null
) not valid;

-- ---------------------------------------------------------------------------
-- Histórico de acesso do aluno ao app
-- ---------------------------------------------------------------------------

create table public.acesso_do_aluno (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references public.organizacao (id) on delete restrict,
  aluno_id uuid not null references public.aluno (id) on delete restrict,
  usuario_id uuid not null references public.usuario (id) on delete restrict,
  liberado_em timestamptz not null default now(),
  liberado_por uuid default auth.uid(),
  revogado_em timestamptz,
  revogado_por uuid,
  check (revogado_em is null or revogado_em >= liberado_em)
);
-- No máximo uma liberação em aberto por aluno.
create unique index acesso_do_aluno_aberto_idx on public.acesso_do_aluno (aluno_id) where revogado_em is null;
create index acesso_do_aluno_organizacao_idx on public.acesso_do_aluno (organizacao_id, liberado_em);

create trigger acesso_do_aluno_auditoria after insert or update or delete on public.acesso_do_aluno
  for each row execute function app.auditar();

alter table public.acesso_do_aluno enable row level security;
revoke all on public.acesso_do_aluno from anon, authenticated;
grant select on public.acesso_do_aluno to authenticated;

-- Leitura: quem administra e o profissional que atende. Gravação só pelas funções abaixo.
create policy acesso_do_aluno_ler on public.acesso_do_aluno for select to authenticated
  using (app.administra(organizacao_id) or app.atende_aluno(aluno_id));

-- ---------------------------------------------------------------------------
-- O aluno e o responsável só enxergam os próprios dados com o papel ativo
-- ---------------------------------------------------------------------------

-- Revogar a liberação (papel inativo) bloqueia o acesso sem apagar dados (M1-09).
create or replace function app.e_o_aluno_ou_responsavel(aluno uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
           select 1 from public.aluno a
           where a.id = aluno and a.usuario_id = auth.uid()
             and app.tem_papel(a.organizacao_id, array['aluno']))
      or exists (
           select 1 from public.responsavel_legal r
           where r.aluno_id = aluno and r.usuario_id = auth.uid()
             and app.tem_papel(r.organizacao_id, array['responsavel']));
$$;

-- ---------------------------------------------------------------------------
-- Cadastro do aluno com vínculo (e responsável, se menor) numa só transação
-- ---------------------------------------------------------------------------

-- security invoker: as regras de acesso (RLS) e a auditoria valem com o autor real.
-- O profissional não enxerga o aluno antes do vínculo, por isso o id é gerado
-- aqui e nenhuma gravação usa "returning".
create or replace function public.cadastrar_aluno(
  p_organizacao uuid,
  p_unidade uuid,
  p_nome text,
  p_data_nascimento date,
  p_sexo_equacoes text,
  p_telefone text default null,
  p_email text default null,
  p_nome_social text default null,
  p_identidade_genero text default null,
  p_profissional uuid default null,
  p_responsavel_nome text default null,
  p_responsavel_parentesco text default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_aluno uuid := gen_random_uuid();
  v_profissional uuid := coalesce(p_profissional, app.profissional_atual(p_organizacao));
begin
  if v_profissional is null then
    raise exception 'escolha o profissional responsável pelo aluno' using errcode = 'PP002';
  end if;
  if app.idade(p_data_nascimento) < 18
     and (nullif(trim(coalesce(p_responsavel_nome, '')), '') is null
          or nullif(trim(coalesce(p_responsavel_parentesco, '')), '') is null) then
    raise exception 'menor de 18 anos precisa de responsável legal' using errcode = 'PP003';
  end if;

  insert into public.aluno (id, organizacao_id, nome, nome_social, data_nascimento, sexo_equacoes,
                            identidade_genero, telefone, email)
  values (v_aluno, p_organizacao, trim(p_nome), nullif(trim(coalesce(p_nome_social, '')), ''),
          p_data_nascimento, p_sexo_equacoes, nullif(trim(coalesce(p_identidade_genero, '')), ''),
          nullif(trim(coalesce(p_telefone, '')), ''), nullif(lower(trim(coalesce(p_email, ''))), ''));

  insert into public.vinculo (organizacao_id, aluno_id, unidade_id, profissional_id)
  values (p_organizacao, v_aluno, p_unidade, v_profissional);

  if app.idade(p_data_nascimento) < 18 then
    insert into public.responsavel_legal (organizacao_id, aluno_id, nome, parentesco)
    values (p_organizacao, v_aluno, trim(p_responsavel_nome), trim(p_responsavel_parentesco));
  end if;

  return v_aluno;
end;
$$;

-- ---------------------------------------------------------------------------
-- Liberar e revogar o acesso do aluno ao app (M1-09)
-- ---------------------------------------------------------------------------

-- Quem administra a academia ou o profissional que atende o aluno, com segundo
-- fator (app.tem_papel exige aal2 da equipe). A conta (usuário) é criada antes
-- pela função do servidor liberar-aluno.
create or replace function public.liberar_acesso_do_aluno(p_aluno uuid, p_usuario uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_aluno public.aluno%rowtype;
begin
  select * into v_aluno from public.aluno where id = p_aluno for update;
  if not found or not (app.administra(v_aluno.organizacao_id) or app.atende_aluno(p_aluno)) then
    raise exception 'sem permissão para liberar este aluno' using errcode = '42501';
  end if;
  if app.idade(v_aluno.data_nascimento) < 18 then
    raise exception 'o acesso de menores depende do consentimento do responsável' using errcode = 'PP004';
  end if;
  if v_aluno.usuario_id is not null and v_aluno.usuario_id <> p_usuario then
    raise exception 'o aluno já está ligado a outra conta' using errcode = 'PP005';
  end if;
  if exists (select 1 from public.aluno a
             where a.organizacao_id = v_aluno.organizacao_id and a.usuario_id = p_usuario and a.id <> p_aluno) then
    raise exception 'esta conta já é de outro aluno da academia' using errcode = 'PP005';
  end if;

  update public.aluno set usuario_id = p_usuario, atualizado_em = now()
  where id = p_aluno and usuario_id is distinct from p_usuario;

  update public.papel_usuario set ativo = true, atualizado_em = now()
  where organizacao_id = v_aluno.organizacao_id and usuario_id = p_usuario
    and papel = 'aluno' and unidade_id is null;
  if not found then
    insert into public.papel_usuario (organizacao_id, usuario_id, papel)
    values (v_aluno.organizacao_id, p_usuario, 'aluno');
  end if;

  if not exists (select 1 from public.acesso_do_aluno where aluno_id = p_aluno and revogado_em is null) then
    insert into public.acesso_do_aluno (organizacao_id, aluno_id, usuario_id)
    values (v_aluno.organizacao_id, p_aluno, p_usuario);
  end if;
end;
$$;

-- Revogar bloqueia o acesso (papel inativo) sem apagar dados nem desfazer a ligação
-- da conta, para que o aluno possa ser liberado de novo.
create or replace function public.revogar_acesso_do_aluno(p_aluno uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_aluno public.aluno%rowtype;
begin
  select * into v_aluno from public.aluno where id = p_aluno for update;
  if not found or not (app.administra(v_aluno.organizacao_id) or app.atende_aluno(p_aluno)) then
    raise exception 'sem permissão para revogar este aluno' using errcode = '42501';
  end if;

  if v_aluno.usuario_id is not null then
    update public.papel_usuario set ativo = false, atualizado_em = now()
    where organizacao_id = v_aluno.organizacao_id and usuario_id = v_aluno.usuario_id
      and papel = 'aluno' and ativo;
  end if;

  update public.acesso_do_aluno set revogado_em = now(), revogado_por = auth.uid()
  where aluno_id = p_aluno and revogado_em is null;
end;
$$;

revoke all on function public.cadastrar_aluno(uuid, uuid, text, date, text, text, text, text, text, uuid, text, text),
  public.liberar_acesso_do_aluno(uuid, uuid), public.revogar_acesso_do_aluno(uuid) from public, anon;
grant execute on function public.cadastrar_aluno(uuid, uuid, text, date, text, text, text, text, text, uuid, text, text),
  public.liberar_acesso_do_aluno(uuid, uuid), public.revogar_acesso_do_aluno(uuid) to authenticated;
