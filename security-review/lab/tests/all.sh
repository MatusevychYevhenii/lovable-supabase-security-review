#!/usr/bin/env bash
# Rebuilds both versions in the local lab and repeats every test. Takes a few seconds.
set -euo pipefail
cd "$(dirname "$0")/.."
sql() { # sql <database> <file>   prints plain rows
  if [ -n "${PGADMIN_URL:-}" ]; then psql -Atq "$PGADMIN_URL/$1" -f "$2" 2>&1; else su postgres -c "cd / && psql -Atq -d $1 -f /dev/stdin" < "$2" 2>&1; fi; }
for V in before after; do
  tests/setup.sh $V
  bun tests/run.ts lab $V > results/lab-$V.txt; tail -1 results/lab-$V.txt
  sql planpebble_$V tests/catalog-check.sql > results/catalog-$V.txt
done
tests/setup.sh before > /dev/null   # the attacks changed data; partial-fixes needs a clean copy
sql planpebble_before tests/partial-fixes.sql > results/partial-fixes.txt
