#!/usr/bin/env bash
# Publica uma versão no GitHub:  ./publicar.sh 2.3.2 "O que mudou"
set -euo pipefail
cd "$(dirname "$0")"
V="${1:?Diga a versão, por exemplo 2.3.2}"; NOTA="${2:?Diga o que mudou}"
REPO=AndreWozniack/shadow-dripper
[ "$(git branch --show-current)" = main ] || { echo "Mude para a branch main."; exit 1; }
! git rev-parse -q --verify "refs/tags/v$V" >/dev/null || { echo "A versão $V já existe."; exit 1; }
python3 - "$V" "$REPO" <<'P'
import json, sys
v, repo = sys.argv[1:]
m = json.load(open("module.json"))
m["version"] = v
m["download"] = f"https://github.com/{repo}/releases/download/v{v}/shadow-dripper.zip"
with open("module.json", "w") as f:
    json.dump(m, f, ensure_ascii=False, indent=2)
    f.write("\n")
P
for f in scripts/*.mjs; do node --check "$f"; done
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
zip -qrX "$TMP/shadow-dripper.zip" module.json scripts styles assets compendios README.md -x '*.DS_Store' '*/LOCK' '*/LOG' '*/LOG.old'
git add -A
git diff --cached --quiet || git commit -qm "Versão $V: $NOTA"
git tag "v$V"
git push -q origin main "v$V"
gh release create "v$V" "$TMP/shadow-dripper.zip" module.json --repo "$REPO" --title "v$V" --notes "$NOTA"
