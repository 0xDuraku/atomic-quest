#!/usr/bin/env bash
# Database security tests on a throwaway local Postgres.
# Usage: point PGHOST/PGPORT/PGUSER at an EMPTY test server (never at production).
set -euo pipefail
cd "$(dirname "$0")/.."
DB=atomic_quest_test
dropdb --if-exists "$DB"
createdb "$DB"
args=(-f tests/stub.sql)
for m in migrations/*.sql; do args+=(-f "$m"); done
psql -q -v ON_ERROR_STOP=1 -d "$DB" "${args[@]}"
psql -q -d "$DB" -f tests/rls.sql -f tests/partners.sql -f tests/social.sql -f tests/limits.sql
dropdb "$DB"
echo "All RLS tests passed."
