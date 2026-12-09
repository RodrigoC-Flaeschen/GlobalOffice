#!/bin/bash
# =============================================================================
# seed-db.sh — Inicializa o banco de dados com os dados base do GlobalOffice
# =============================================================================
#
# Este script deve ser executado sempre que um novo ambiente de desenvolvimento
# for criado. Ele aplica todas as migrations, incluindo os seeds com os dados
# do login master (26.481.887/0001-70 — Qualidata Informática).
#
# USO:
#   cd /workspace/backend
#   ./scripts/seed-db.sh
#
# O QUE É POPULADO:
#   • Clientes (tenants): Qualidata, Rodrigo, QD Tecnologia, Eduardo, Gustavo
#   • Usuários de cada cliente (logins e senhas)
#   • Módulos contratados por cliente (define o menu de cada um)
#   • Tabelas de lookup (tipos de documento, CFOP, CST, assuntos, etc.)
#   • Dados cadastrais do master: pessoas, perfis, empresa, escritórios
#   • Configurações: SMTP, IA (ChatGPT/Gemini), WhatsApp, menu do sistema
#   • Índices de correção monetária: IGPM, IPCA, INPC, SELIC, INCCM...
#
# NOTA: O devmode já executa este processo automaticamente ao iniciar o
#       backend em um novo card. Este script existe para uso manual quando
#       necessário (ex: resetar dados de desenvolvimento).
# =============================================================================

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$(dirname "$SCRIPT_DIR")"

echo "================================================="
echo "  GlobalOffice — Setup do Banco de Dados"
echo "================================================="
echo ""
echo "Diretório: $BACKEND_DIR"
echo ""

cd "$BACKEND_DIR"

# Verificar se as dependências estão instaladas
if [ ! -d "node_modules" ]; then
  echo "→ Instalando dependências (npm ci)..."
  npm ci --silent
  echo "✓ Dependências instaladas"
else
  echo "✓ Dependências já instaladas"
fi

echo ""
echo "→ Executando migrations e seeds..."
echo ""

npm run migration:run

echo ""
echo "================================================="
echo "  ✓ Banco de dados inicializado com sucesso!"
echo "================================================="
echo ""
echo "Dados disponíveis:"
echo "  • Login master:   26.481.887/0001-70  (usuário: master)"
echo "  • Rodrigo:        003.134.461-56       (usuário: gerente)"
echo "  • QD Tecnologia:  09.324.545/0001-28   (usuário: gerente)"
echo "  • Eduardo:        468.013.407-00        (usuário: gerente)"
echo "  • Gustavo:        998.295.171-87        (usuário: gerente)"
echo ""
