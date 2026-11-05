#!/usr/bin/env bash
# Runs every migration, then the database tests, on a throwaway Postgres
# (16 or newer) with a stand-in for Supabase's auth schema. Never point it
# at your Supabase project: it creates and drops a database.
#
#   DATABASE_URL=postgres://postgres@localhost:5432/postgres tests/database/run.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
: "${DATABASE_URL:?Set DATABASE_URL to a throwaway Postgres server (it creates and drops a test database)}"
DB=lekkerfix_test_$$
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -c "create database $DB"
trap 'psql "$DATABASE_URL" -q -c "drop database if exists $DB" >/dev/null' EXIT
# Runs psql in the test database, keeping every other connection setting.
in_db() { psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -c "\\connect $DB" "$@"; }
in_db -f tests/database/supabase-stub.sql
for f in supabase/migrations/*.sql; do
  in_db -f "$f" >/dev/null 2>&1 || { echo "Migration failed: $f"; in_db -f "$f"; exit 1; }
done
# Every migration is safe to run twice.
for f in supabase/migrations/*.sql; do in_db -f "$f" >/dev/null 2>&1 || { echo "Running again failed: $f"; exit 1; }; done
for t in tests/database/*.test.sql; do
  echo "== $t"
  in_db -f "$t"
done
