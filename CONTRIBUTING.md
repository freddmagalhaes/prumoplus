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

As migrações chegam ao projeto Supabase de desenvolvimento (`kjuckfjlslbnlhvrnnmh`, São Paulo) pela ação **Aplicar migrações no Supabase**, que roda depois de cada merge na `main` que mude `supabase/migrations/` e pode ser disparada à mão na aba Actions. Ela usa dois segredos do repositório (Settings → Secrets and variables → Actions):

- `SUPABASE_ACCESS_TOKEN`: token pessoal criado em supabase.com, em Account → Access Tokens.
- `SUPABASE_DB_PASSWORD`: a senha do banco definida ao criar o projeto.

Nenhum dos dois vai para o código nem para o chat.

## Testar o login

1. No Supabase, em **Authentication → URL Configuration**, use `http://localhost:8081` como Site URL e inclua em Redirect URLs `http://localhost:8081/**` e `prumoplus://**`.
2. Em **Authentication → Users → Add user**, crie uma conta da equipe (com senha, marcando "Auto Confirm User") e, se quiser, uma de aluno.
3. No **SQL Editor**, rode `supabase/dev/primeiro-acesso.sql` com os e-mails trocados. Ele cria uma academia de teste e dá os papéis.
4. Copie `apps/mobile/.env.example` para `apps/mobile/.env` e rode `pnpm --filter @prumoplus/mobile web`.
5. A conta da equipe entra com e-mail e senha e cadastra o TOTP no aplicativo autenticador; nos próximos logins, digita o código. A conta de aluno pede o link por e-mail e o abre no mesmo navegador.

O e-mail padrão do Supabase envia poucas mensagens por hora; para produção, configure um SMTP próprio.

## Sincronização offline

Decisão de 09/12/2026: o banco local criptografado (PowerSync com SQLCipher) existe só no celular e no tablet. No navegador os dados vêm direto do Supabase e nada de saúde fica salvo no computador.

- A chave do banco local é gerada no primeiro uso e guardada no Keychain (iOS) ou Keystore (Android), só com o aparelho desbloqueado e fora dos backups.
- Ao sair da conta, o app para a sincronização e apaga os dados locais.
- Alterações recusadas de vez pelo Supabase (regra de acesso ou dado inválido) não somem: ficam na tabela local `envio_recusado`.
- O servidor do PowerSync está descrito em `infra/powersync/README.md`.

O SQLCipher é um componente nativo e não roda no Expo Go. Para testar no aparelho:

1. Conta em expo.dev com um projeto chamado `prumoplus`, e o token de acesso guardado como segredo `EXPO_TOKEN` do repositório.
2. A ação **Build de teste (EAS)** roda sozinha quando ela ou o `eas.json` mudam no `main`, e pode ser disparada na aba Actions ("Run workflow"). Ela liga o app ao projeto e inicia o build no EAS; o EAS cria e guarda a assinatura Android na primeira vez.
3. Em expo.dev → projeto `prumoplus` → Builds, abra o build pronto e instale o APK no aparelho pelo QR code.
4. Abra o PrumoPlus instalado e entre com a conta de teste (o perfil `preview` já traz o código do app; o perfil `development` precisa de `pnpm --filter @prumoplus/mobile start` rodando num computador).
5. A tela de teste não tem botão no início (validada em 09/12/2026: três textos gravados no modo avião chegaram ao Supabase). Para abri-la no aparelho, use o link `prumoplus://sincronizacao`: grave textos com o modo avião ligado, desligue o modo avião e confira as linhas na tabela `sincronizacao_teste` do Supabase.

## Estrutura

- `apps/mobile`: app Expo (iOS, Android e web), com Expo Router.
- `packages/calc`: cálculos e protocolos. Só recebe código de protocolos aprovados no catálogo.
- `packages/types`: tipos compartilhados.
- `supabase/migrations`: migrações do banco, uma por lote, com RLS em todas as tabelas.
- `infra/powersync`: PowerSync autohospedado na VPS (sincronização offline); ver o README da pasta.
- `supabase/dev`: scripts manuais só para o projeto de desenvolvimento.
- `supabase/tests`: testes de banco; `00_supabase_stub.sql` imita o mínimo do Supabase para rodar num PostgreSQL comum.
- `docs/especificacao`: entregáveis aprovados.

## Dados

Nunca inclua dados reais de alunos, chaves, senhas ou tokens no repositório. Dados fictícios só para testes.
