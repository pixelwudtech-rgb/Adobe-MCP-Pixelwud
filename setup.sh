#!/bin/bash
set -e

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PS_DIR="$REPO_ROOT/photoshop-mcp"
PR_DIR="$REPO_ROOT/premiere-pro-mcp"

echo "=== Setting up Adobe Creative MCP (Photoshop + Premiere Pro) ==="

echo ""
echo "[1/4] Building photoshop-mcp..."
cd "$PS_DIR"
npm install
npm run build
bash "$PS_DIR/scripts/install-cep.sh"

echo ""
echo "[2/4] Building premiere-pro-mcp..."
cd "$PR_DIR"
npm install
npm run build
bash "$PR_DIR/scripts/install-cep.sh"

echo ""
echo "[3/4] Generating local .mcp.json..."
cat > "$REPO_ROOT/.mcp.json" <<EOF
{
  "mcpServers": {
    "photoshop": {
      "command": "node",
      "args": [
        "$PS_DIR/dist/index.js"
      ]
    },
    "premiere-pro": {
      "command": "node",
      "args": [
        "$PR_DIR/dist/index.js"
      ]
    }
  }
}
EOF

echo ""
echo "[4/4] Done!"
echo "Generated: $REPO_ROOT/.mcp.json"
echo ""
echo "Next steps:"
echo "  1. Restart Adobe Photoshop and open: Window > Extensions > Photoshop MCP Bridge"
echo "  2. Restart Adobe Premiere Pro and open: Window > Extensions > MCP Bridge"
echo "  3. Copy the mcpServers config from .mcp.json into your AI client"
