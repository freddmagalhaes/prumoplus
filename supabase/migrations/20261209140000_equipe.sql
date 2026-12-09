-- Lote 8: equipe da academia (M1-03).
--
-- 1. O profissional convidado completa o próprio cadastro (CREF) no primeiro
--    acesso: pode criar a própria linha em profissional, só na academia em
--    que tem papel de profissional ou autônomo (com segundo fator, via tem_papel).
-- 2. O administrador não desativa um profissional que ainda tem alunos com
--    vínculo ativo: os alunos precisam ser transferidos antes (M1-03).

create policy profissional_criar_o_proprio on public.profissional for insert to authenticated
  with check (usuario_id = auth.uid() and app.tem_papel(organizacao_id, array['profissional', 'autonomo']));

create or replace function app.conferir_desativacao_de_profissional()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.ativo and not new.ativo and new.papel in ('profissional', 'autonomo')
     -- Só quando não sobra outro papel ativo de profissional nesta academia.
     and not exists (
       select 1 from public.papel_usuario p
       where p.usuario_id = new.usuario_id and p.organizacao_id = new.organizacao_id
         and p.id <> new.id and p.ativo and p.papel in ('profissional', 'autonomo'))
     and exists (
       select 1 from public.vinculo v
       join public.profissional pr on pr.id = v.profissional_id
       where pr.usuario_id = new.usuario_id and v.organizacao_id = new.organizacao_id
         and v.situacao = 'ativo')
  then
    raise exception 'profissional com alunos ativos: transfira os alunos antes de desativar'
      using errcode = 'PP001';
  end if;
  return new;
end;
$$;

revoke all on function app.conferir_desativacao_de_profissional() from public;

create trigger conferir_desativacao_de_profissional
  before update of ativo on public.papel_usuario
  for each row execute function app.conferir_desativacao_de_profissional();
