#!/usr/bin/env bash
# Formata com o Prettier os arquivos .ts/.tsx do backend depois que o Claude Code os edita.
command -v npx >/dev/null 2>&1 || exit 0
entrada=$(cat)
arquivo=$(printf '%s' "$entrada" | grep -o '"file_path"[[:space:]]*:[[:space:]]*"[^"]*"' | head -1 | sed 's/.*:[[:space:]]*"//; s/"$//')
arquivo="${arquivo//\\\\//}"
case "$arquivo" in
  */backend/*.ts|*/backend/*.tsx) ;;
  *) exit 0 ;;
esac
cd "$(dirname "$0")/../../backend" 2>/dev/null || exit 0
[ -d node_modules/prettier ] || exit 0
npx --no-install prettier --write "$arquivo" >/dev/null 2>&1 || true
exit 0
