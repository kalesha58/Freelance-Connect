#!/bin/sh
set -e
cd "$(dirname "$0")"
export NODE_ENV="${NODE_ENV:-production}"
export PORT="${PORT:-5000}"
exec node index.js
