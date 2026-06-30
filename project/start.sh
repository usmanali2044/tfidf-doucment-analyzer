#!/usr/bin/env bash
# Starts backend (8000) and frontend (5173) together.
set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"

echo "Starting backend on :8000 ..."
( cd "$ROOT/backend" && ./venv/bin/uvicorn main:app --reload --port 8000 ) &
BACK=$!

echo "Starting frontend on :5173 ..."
( cd "$ROOT/frontend/vite-project" && npm run dev ) &
FRONT=$!

trap "kill $BACK $FRONT 2>/dev/null" EXIT
wait
