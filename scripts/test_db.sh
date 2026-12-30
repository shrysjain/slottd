#!/bin/bash
# Check the account tables and access rules on a temporary local Postgres.
# It uses a socket in a new folder, opens no port, and is removed afterwards.
set -euo pipefail
cd "$(dirname "$0")/.."
bin="$(ls -d /opt/homebrew/opt/postgresql@*/bin /usr/local/opt/postgresql@*/bin /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1 || true)"
[ -x "$bin/initdb" ] || { echo "Install PostgreSQL 15 or newer to run this check." >&2; exit 1; }
work="$(mktemp -d /tmp/slottd-db.XXXXXX)"
trap '"$bin/pg_ctl" -D "$work/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$work"' EXIT
"$bin/initdb" -D "$work/data" -U postgres -A trust >/dev/null
"$bin/pg_ctl" -D "$work/data" -w -l "$work/log" -o "-k '$work' -c listen_addresses=''" start >/dev/null
"$bin/psql" -h "$work" -U postgres -q -X -o /dev/null -f tests/db/shelves.sql
