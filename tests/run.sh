#!/bin/sh
# Runs every check side by side with macOS's built-in JavaScript engine. No installs needed.
cd "$(dirname "$0")/.." || exit 1
JSC=/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc
OUT=$(mktemp -d); N=9; pids=""
"$JSC" -m tests/net.test.js > "$OUT/net" 2>&1 & pids="$!"
"$JSC" -m tests/worker.test.js > "$OUT/worker" 2>&1 & pids="$pids $!"
"$JSC" -m tests/units.test.js > "$OUT/units" 2>&1 & pids="$pids $!"
"$JSC" -m tests/modern.test.js > "$OUT/modern" 2>&1 & pids="$pids $!"
for i in $(seq 1 $N); do "$JSC" -m tests/sim.test.js -- "$i/$N" > "$OUT/sim$i" 2>&1 & pids="$pids $!"; done
wait $pids
cat "$OUT"/*; P=$(cat "$OUT"/* | grep -c "ALL PASSED"); rm -r "$OUT"
[ "$P" -eq $((N + 4)) ] && echo "== all $P parts passed" || { echo "== only $P of $((N + 4)) parts passed"; exit 1; }
