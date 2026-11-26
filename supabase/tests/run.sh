#!/usr/bin/env bash
# Tes keamanan database di Postgres lokal sekali pakai.
# Pakai: PGHOST/PGPORT/PGUSER mengarah ke server KOSONG untuk tes (jangan ke produksi).
set -euo pipefail
cd "$(dirname "$0")/.."
DB=atomic_quest_test
dropdb --if-exists "$DB"
createdb "$DB"
psql -q -v ON_ERROR_STOP=1 -d "$DB" -f tests/stub.sql -f migrations/*.sql
psql -q -d "$DB" -f tests/rls.sql
dropdb "$DB"
echo "Semua tes RLS lulus."
