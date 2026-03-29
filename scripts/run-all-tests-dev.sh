#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

cd "$ROOT_DIR"
echo "[1/4] Starting DEV stack"
docker compose -f docker-compose.dev.yml --env-file .env.dev up --build -d

echo "[2/4] Running API tests (Vitest run mode)"
(
  cd tests/api-bun
  bun install
  bun run vitest run
)

echo "[3/4] Running Worker tests (pytest)"
(
  cd tests/worker-py
  PYTHONPATH="$ROOT_DIR/apps/worker-py${PYTHONPATH:+:$PYTHONPATH}" pytest
)

echo "[4/4] Running E2E tests (Playwright)"
(
  cd tests/e2e
  bun install
  bun playwright test
)

echo "All test suites completed successfully."
