#!/usr/bin/env bash
# Impede o Claude Code de editar arquivos de senhas (.env) e travas de dependências.
entrada=$(cat)
arquivo=$(printf '%s' "$entrada" | grep -o '"file_path"[[:space:]]*:[[:space:]]*"[^"]*"' | head -1 | sed 's/.*:[[:space:]]*"//; s/"$//')
nome=$(basename "${arquivo//\\\\//}")
case "$nome" in
  .env.example) exit 0 ;;
  .env|.env.*|package-lock.json)
    echo "Arquivo protegido: $nome. Edite manualmente se for mesmo necessário." >&2
    exit 2 ;;
esac
exit 0
