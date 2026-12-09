#!/bin/bash
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
PLUGIN_SRC="$PROJECT_DIR/cep-plugin"
PLUGIN_NAME="PhotoshopMCPBridgeCEP"

if [[ "$OSTYPE" == "darwin"* ]]; then
  CEP_DIR="$HOME/Library/Application Support/Adobe/CEP/extensions"
elif [[ "$OSTYPE" == "msys" || "$OSTYPE" == "win32" ]]; then
  CEP_DIR="$APPDATA/Adobe/CEP/extensions"
else
  echo "Unsupported OS: $OSTYPE"
  exit 1
fi

mkdir -p "$CEP_DIR"
rm -rf "$CEP_DIR/$PLUGIN_NAME"
cp -r "$PLUGIN_SRC" "$CEP_DIR/$PLUGIN_NAME"
echo "Installed Photoshop CEP plugin to: $CEP_DIR/$PLUGIN_NAME"

if [[ "$OSTYPE" == "darwin"* ]]; then
  for version in 9 10 11 12 13 14 15 16; do
    defaults write com.adobe.CSXS.$version PlayerDebugMode 1 2>/dev/null || true
  done
  echo "Enabled CSXS PlayerDebugMode (CSXS.9 - CSXS.16)"
fi
