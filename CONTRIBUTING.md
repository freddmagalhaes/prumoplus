# Como contribuir

## Fluxo obrigatório

1. Crie uma branch a partir de `main` (ex.: `docs/catalogo-protocolos`, `feat/m6-antropometria`).
2. Faça os commits na branch.
3. Abra um pull request para `main` usando o modelo de PR.
4. O CI precisa passar. PR com CI falhando não é mesclado.
5. Só depois do CI aprovado o PR é mesclado em `main`.

Nunca envie commits direto para `main`.

## O que o CI verifica

- **Documentação:** lint de todos os arquivos Markdown e links internos entre documentos.
- **App e pacotes:** tipos (TypeScript), lint, testes (incluindo os de cada cálculo) e build da versão web.
- **Banco de dados:** aplica as migrações num PostgreSQL 17 limpo e roda os testes de isolamento (RLS) de `supabase/tests`.

## Rodar localmente

Requer Node 22 e pnpm (via `corepack enable`).

```bash
pnpm install
pnpm typecheck   # tipos
pnpm lint        # lint do app
pnpm test        # testes dos pacotes
pnpm build       # exporta a versão web do app
pnpm lint:docs   # lint dos documentos
pnpm --filter @prumoplus/mobile start   # abre o app em modo de desenvolvimento
pnpm db:test     # migrações e testes de RLS (precisa de um PostgreSQL local; ver DATABASE_URL no script)
```

Para o app falar com o Supabase de desenvolvimento, copie `apps/mobile/.env.example` para `apps/mobile/.env`. Esses valores são públicos; a chave secreta (`sb_secret_...`) nunca vai para o app nem para o repositório.

## Banco no Supabase

As migrações chegam ao projeto Supabase de desenvolvimento (`pgldfznksshsdhccqzfn`, São Paulo) pela ação **Aplicar migrações no Supabase**, que roda depois de cada merge na `main` que mude `supabase/migrations/` e pode ser disparada à mão na aba Actions. Ela usa dois segredos do repositório (Settings → Secrets and variables → Actions):

- `SUPABASE_ACCESS_TOKEN`: token pessoal criado em supabase.com, em Account → Access Tokens.
- `SUPABASE_DB_PASSWORD`: a senha do banco definida ao criar o projeto.

Nenhum dos dois vai para o código nem para o chat.

## Estrutura

- `apps/mobile`: app Expo (iOS, Android e web), com Expo Router.
- `packages/calc`: cálculos e protocolos. Só recebe código de protocolos aprovados no catálogo.
- `packages/types`: tipos compartilhados.
- `supabase/migrations`: migrações do banco, uma por lote, com RLS em todas as tabelas.
- `supabase/tests`: testes de banco; `00_supabase_stub.sql` imita o mínimo do Supabase para rodar num PostgreSQL comum.
- `docs/especificacao`: entregáveis aprovados.

## Dados

Nunca inclua dados reais de alunos, chaves, senhas ou tokens no repositório. Dados fictícios só para testes.
