#!/usr/bin/env bash
# ローカルの PostgreSQL 16 に一時クラスタを作り、マイグレーションとテストを流す
set -euo pipefail
cd "$(dirname "$0")/../.."
BIN=/usr/lib/postgresql/16/bin
DIR=$(mktemp -d)
PORT=${PGTEST_PORT:-55432}
RUN="$BIN"
if [ "$(id -u)" = "0" ]; then chown postgres "$DIR"; AS="runuser -u postgres --"; else AS=""; fi
cleanup() { $AS $BIN/pg_ctl -D "$DIR/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$DIR"; }
trap cleanup EXIT
$AS $BIN/initdb -D "$DIR/data" -U postgres -A trust >/dev/null
$AS $BIN/pg_ctl -D "$DIR/data" -o "-p $PORT -k $DIR -c listen_addresses=''" -l "$DIR/log" start >/dev/null
export PGOPTIONS="-c client_min_messages=warning"
PSQL=(psql -h "$DIR" -p "$PORT" -U postgres -d postgres -v ON_ERROR_STOP=1 -q)
"${PSQL[@]}" -f supabase/tests/stub_supabase.sql
for f in supabase/migrations/*.sql; do "${PSQL[@]}" -f "$f" >/dev/null; done
# 2回目も通る（何度実行しても同じ）ことを確かめる
"${PSQL[@]}" -f supabase/migrations/0010_benkyo_quest.sql >/dev/null
"${PSQL[@]}" -f supabase/migrations/0011_benkyo_quest_v2.sql >/dev/null
"${PSQL[@]}" -f supabase/migrations/0012_benkyo_quest_adjust.sql >/dev/null
"${PSQL[@]}" -f supabase/migrations/0013_benkyo_quest_materials.sql >/dev/null
"${PSQL[@]}" -f supabase/migrations/0014_benkyo_quest_material_start.sql >/dev/null
"${PSQL[@]}" -f supabase/migrations/0015_benkyo_quest_material_fix.sql >/dev/null
"${PSQL[@]}" -f supabase/migrations/0020_benkyo_quest_shares.sql >/dev/null
"${PSQL[@]}" -f supabase/migrations/0021_benkyo_quest_revenge_cap.sql >/dev/null
"${PSQL[@]}" -f supabase/migrations/0022_benkyo_quest_timer_pause.sql >/dev/null
"${PSQL[@]}" -f supabase/migrations/0023_benkyo_quest_past_scores.sql >/dev/null
"${PSQL[@]}" -f supabase/migrations/0024_benkyo_quest_break.sql >/dev/null
"${PSQL[@]}" -f supabase/migrations/0025_benkyo_quest_pace.sql >/dev/null
"${PSQL[@]}" -f supabase/migrations/0026_benkyo_quest_push_owner.sql >/dev/null
"${PSQL[@]}" -f supabase/migrations/0028_kg_goal_reminder.sql >/dev/null
"${PSQL[@]}" -f supabase/migrations/0029_kg_settings_sync.sql >/dev/null
"${PSQL[@]}" -f supabase/migrations/0030_kg_sync.sql >/dev/null
"${PSQL[@]}" -f supabase/migrations/0031_kg_saves.sql >/dev/null
"${PSQL[@]}" -f supabase/migrations/0032_kg_saves_game.sql >/dev/null
for t in supabase/tests/*_test.sql; do "${PSQL[@]}" -f "$t"; done
echo "ALL OK"
