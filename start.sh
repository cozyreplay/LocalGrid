#!/usr/bin/env sh
cd "$(dirname "$0")" || exit 1
command -v node >/dev/null 2>&1 || { echo "Node.js 16+ is required: https://nodejs.org"; exit 1; }
echo "Starting LocalGrid at http://127.0.0.1:${PORT:-3000}"
exec node server.js
