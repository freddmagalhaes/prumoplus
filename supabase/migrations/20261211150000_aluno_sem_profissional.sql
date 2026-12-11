-- Lote 10 do banco: o profissional responsável pelo aluno passa a ser opcional.
-- Decisão do responsável técnico (11/12/2026): na maioria das academias não há
-- um profissional por aluno; todos os profissionais da academia (com cadastro e
-- CREF) atendem todos os alunos dela. O responsável, quando houver, é só uma
-- referência. Quem administra continua vendo e gerindo todos.

alter table public.vinculo alter column profissional_id drop not null;

-- Coerência entre organizações: sem profissional, confere só a unidade.
create or replace function app.conferir_organizacao_do_aluno()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profissional uuid;
  v_unidade uuid;
begin
  if not exists (
    select 1 from public.aluno a
    where a.id = new.aluno_id and a.organizacao_id = new.organizacao_id
  ) then
    raise exception 'aluno de outra organização' using errcode = '23514';
  end if;
  if tg_table_name = 'vinculo' then
    v_profissional := (to_jsonb(new) ->> 'profissional_id')::uuid;
    v_unidade := (to_jsonb(new) ->> 'unidade_id')::uuid;
    if not exists (
      select 1 from public.unidade u where u.id = v_unidade and u.organizacao_id = new.organizacao_id
    ) or (v_profissional is not null and not exists (
      select 1 from public.profissional p where p.id = v_profissional and p.organizacao_id = new.organizacao_id
    )) then
      raise exception 'profissional ou unidade de outra organização' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;

-- Atende o aluno: profissional (ou autônomo) com cadastro e papel ativo na
-- academia do aluno, com segundo fator (app.tem_papel exige aal2 da equipe).
create or replace function app.atende_aluno(aluno uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.aluno a
    join public.profissional p on p.organizacao_id = a.organizacao_id
    where a.id = aluno
      and p.usuario_id = auth.uid()
      and app.tem_papel(a.organizacao_id, array['profissional', 'autonomo'])
  );
$$;

-- vinculo: os profissionais da academia leem e criam (com ou sem responsável).
drop policy vinculo_ler on public.vinculo;
create policy vinculo_ler on public.vinculo for select to authenticated
  using (app.administra(organizacao_id)
         or app.profissional_atual(organizacao_id) is not null
         or app.e_o_aluno_ou_responsavel(aluno_id));
drop policy vinculo_criar on public.vinculo;
create policy vinculo_criar on public.vinculo for insert to authenticated
  with check (app.administra(organizacao_id) or app.profissional_atual(organizacao_id) is not null);

-- agendamento: o aluno marca com qualquer profissional da academia dele.
drop policy agendamento_criar on public.agendamento;
create policy agendamento_criar on public.agendamento for insert to authenticated
  with check ((app.e_o_aluno_ou_responsavel(aluno_id) and exists (
                 select 1 from public.aluno a
                 join public.profissional p on p.organizacao_id = a.organizacao_id
                 where a.id = agendamento.aluno_id and p.id = agendamento.profissional_id))
              or (profissional_id = app.profissional_atual(organizacao_id) and app.atende_aluno(aluno_id))
              or app.administra(organizacao_id));

-- Cadastro: o profissional responsável é opcional.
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
begin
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
  values (p_organizacao, v_aluno, p_unidade, p_profissional);

  if app.idade(p_data_nascimento) < 18 then
    insert into public.responsavel_legal (organizacao_id, aluno_id, nome, parentesco)
    values (p_organizacao, v_aluno, trim(p_responsavel_nome), trim(p_responsavel_parentesco));
  end if;

  return v_aluno;
end;
$$;
