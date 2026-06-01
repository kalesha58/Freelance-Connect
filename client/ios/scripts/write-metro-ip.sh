#!/usr/bin/env bash
# Writes Mac LAN IP for Metro so physical iOS devices can load JS (see AppDelegate.swift).
# Dev workflow: `cd client && npm start`, phone + Mac on same Wi‑Fi, Debug build from Xcode.
# Fallback: Dev Menu → Configure Bundler → MacIP:8081

set -eo pipefail

IOS_ROOT="${SRCROOT:-$(cd "$(dirname "$0")/.." && pwd)}"
OUT="${IOS_ROOT}/freelance/ip.txt"
IP=""

for iface in en0 en1 awdl0; do
  candidate=$(ipconfig getifaddr "$iface" 2>/dev/null || true)
  if [[ -n "$candidate" ]]; then
    IP="$candidate"
    break
  fi
done

if [[ -z "$IP" ]]; then
  default_iface=$(route -n get default 2>/dev/null | awk '/interface: / {print $2}')
  if [[ -n "$default_iface" ]]; then
    IP=$(ipconfig getifaddr "$default_iface" 2>/dev/null || true)
  fi
fi

if [[ -z "$IP" ]]; then
  echo "warning: write-metro-ip: no LAN IP (en0/en1). Physical device may use localhost for Metro."
  echo "warning: Connect Mac to Wi‑Fi or set bundler host in Dev Menu → Configure Bundler."
  : > "$OUT"
  exit 0
fi

echo "$IP" > "$OUT"
echo "note: write-metro-ip: Metro host ${IP}:8081 → ${OUT}"
