#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"

echo "============================================================"
echo "  HORIZONTE LAB — Motor Híbrido (WebGL2 + Python + C11 FP64)"
echo "============================================================"

PORT="${PORT:-8765}"
(sleep 1.2 && open "http://localhost:${PORT}") &
python3 engine/server.py
