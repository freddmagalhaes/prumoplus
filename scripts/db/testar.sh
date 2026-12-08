#!/usr/bin/env bash
# Aplica as migrações num PostgreSQL limpo e roda os testes de banco.
# Uso: DATABASE_URL=postgresql://postgres:postgres@localhost:5432/postgres scripts/db/testar.sh
set -euo pipefail

BASE_URL="${DATABASE_URL:-postgresql://postgres:postgres@localhost:5432/postgres}"
BANCO="prumoplus_teste"
URL_TESTE="${BASE_URL%/*}/${BANCO}"
RAIZ="$(cd "$(dirname "$0")/../.." && pwd)"

psql "$BASE_URL" -v ON_ERROR_STOP=1 -q -c "drop database if exists ${BANCO};" -c "create database ${BANCO};"

rodar() {
  echo "→ $1"
  psql "$URL_TESTE" -v ON_ERROR_STOP=1 -q -X -o /dev/null -f "$1"
}

rodar "$RAIZ/supabase/tests/00_supabase_stub.sql"
for arquivo in "$RAIZ"/supabase/migrations/*.sql; do
  rodar "$arquivo"
done
for arquivo in "$RAIZ"/supabase/tests/[1-9]*.sql; do
  rodar "$arquivo"
done

psql "$BASE_URL" -v ON_ERROR_STOP=1 -q -c "drop database ${BANCO};"
echo "Banco: migrações e testes OK"
