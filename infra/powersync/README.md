# PowerSync na VPS

Serviço de sincronização offline da PrumoPlus (Fase 0, item 6), na edição aberta do PowerSync, autohospedada na VPS da Hostinger (Ubuntu 24.04), ao lado do nginx que já atende as portas 80 e 443.

```text
App (SQLite criptografado) ⇄ HTTPS sync.… (nginx da VPS) ⇄ PowerSync 127.0.0.1:8080 ⇄ Supabase (conexão direta, IPv6)
                                                              ⇣
                                                Postgres interno do PowerSync
```

As gravações do app não passam pelo PowerSync: vão direto ao Supabase, com as regras de acesso (RLS) do banco.

## Arquivos

- `docker-compose.yml`: PowerSync e o Postgres interno dele, numa rede do Docker com IPv6.
- `config/service.yaml`: origem (Supabase), armazenamento e autenticação pelo Supabase Auth.
- `config/sync-config.yaml`: o que cada aparelho recebe. Toda consulta filtra pelo usuário do token, porque o RLS do Supabase não vale aqui.
- `nginx-sync.conf`: site do nginx que publica o serviço em HTTPS.
- `.env.example`: modelo do `.env`, que só existe na VPS.

## Instalação

Pré-requisitos já conferidos em 09/12/2026: Docker 29 com IPv6 alcançando `db.kjuckfjlslbnlhvrnnmh.supabase.co:5432`, nginx e certbot instalados, firewall liberando só 22, 80 e 443.

1. **Supabase:** a migração do lote 7 cria o papel `powersync_role` sem login. No SQL Editor, defina a senha (gerada na hora, guardada só no gerenciador de senhas):
   `alter role powersync_role with login password '<senha>';`
2. **DNS:** registro `A` (e `AAAA`) de `sync.<domínio>` para o IP da VPS.
3. **Arquivos:** em `/opt/prumoplus/powersync`, os arquivos desta pasta, com `.env` criado a partir de `.env.example` e `chmod 600 .env`.
4. **Subir:** `docker compose up -d` e `docker compose logs -f powersync` até aparecer a replicação iniciada e a linha "Configured Supabase Auth with".
5. **nginx:** copiar `nginx-sync.conf` para `/etc/nginx/sites-available/powersync`, trocar `DOMINIO_DO_SYNC`, `ln -s` para `sites-enabled`, `nginx -t` e `systemctl reload nginx`.
6. **HTTPS:** `certbot --nginx -d sync.<domínio>`.
7. **Teste:** `curl -s https://sync.<domínio>/probes/liveness` responde com sucesso.

## Manutenção

- Atualizar: trocar a versão da imagem em `docker-compose.yml` (por PR), depois `docker compose pull && docker compose up -d`.
- Mudou `sync-config.yaml`: `docker compose restart powersync`.
- Nova tabela para sincronizar: migração que a inclua na publicação `powersync` e no `grant select` do `powersync_role`, e consulta nova em `sync-config.yaml` com filtro pelo usuário.
- O Postgres interno guarda dados de saúde já filtrados por usuário: o volume `armazenamento` entra no backup da VPS e nunca é exposto fora da rede do Docker.
