#!/bin/bash
# 사용법: bash tests/run.sh [phone|tablet|both]   (저장소 루트에서 실행)
# 사전 준비(새 세션 1회): pip install playwright --break-system-packages && playwright install chromium
#                        mkdir -p /tmp/peer && cd /tmp/peer && npm init -y && npm i peer
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
MODE="${1:-both}"
python3 "$ROOT/src/build.py"
mkdir -p /tmp/www /tmp/t && cp "$ROOT/index.html" /tmp/www/index.html
[ -d /tmp/peer/node_modules ] || { mkdir -p /tmp/peer && (cd /tmp/peer && npm init -y >/dev/null && npm i peer >/dev/null); }
cp "$ROOT/tests/peer_srv.js" /tmp/peer/srv.js
PIDS=""
(cd /tmp/peer && node srv.js >/tmp/peer/peer.log 2>&1 & echo $! >/tmp/peer/pid)
(cd /tmp/www && python3 -m http.server 8080 --bind 127.0.0.1 >/tmp/www/http.log 2>&1 & echo $! >/tmp/www/pid)
trap 'kill $(cat /tmp/peer/pid) $(cat /tmp/www/pid) 2>/dev/null' EXIT
sleep 2
if [ "$MODE" = both ]; then
  python3 "$ROOT/tests/play2.py" phone | tail -5; python3 "$ROOT/tests/play2.py" tablet | tail -5
else
  python3 "$ROOT/tests/play2.py" "$MODE" | tail -5
fi
