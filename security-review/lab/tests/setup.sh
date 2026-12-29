#!/usr/bin/env bash
# usage: tests/setup.sh before|after   Creates a fresh local database for one version of the app.
# Needs a local Postgres 15+ on port 5432. As root it uses the "postgres" system user;
# otherwise set PGADMIN_URL, e.g. PGADMIN_URL=postgresql://postgres:pw@localhost:5432
set -euo pipefail
cd "$(dirname "$0")/.."; V=$1; DB=planpebble_$V
run() { # run <database> ; SQL on stdin
  if [ -n "${PGADMIN_URL:-}" ]; then psql -q -v ON_ERROR_STOP=1 "$PGADMIN_URL/$1"; else su postgres -c "cd / && psql -q -v ON_ERROR_STOP=1 -d $1"; fi; }
export PGOPTIONS="-c client_min_messages=warning"
printf 'drop database if exists %s with (force);\ncreate database %s;\n' "$DB" "$DB" | run postgres
for f in emulator/bootstrap.sql demo-app/before/supabase/migrations/0001_schema.sql demo-app/seed.sql; do run "$DB" < $f; done
if [ "$V" = after ]; then run "$DB" < demo-app/after/supabase/migrations/0002_security_fixes.sql; fi
echo "$DB ready"
