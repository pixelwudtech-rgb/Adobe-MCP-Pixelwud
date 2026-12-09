# Photoshop MCP Server

A local MCP (Model Context Protocol) server and CEP bridge plugin for controlling **Adobe Photoshop** (modeled after `premiere-pro-mcp-main`).

## Architecture

1. **CEP Panel (`cep-plugin/`)**: Runs inside Adobe Photoshop (`Window > Extensions > Photoshop MCP Bridge`), polling the shared bridge temp directory for `cmd_<id>.jsx` files, executing them via `CSInterface.evalScript()`, and writing `res_<id>.json`.
2. **MCP Server (`src/`)**: Exposes Photoshop document, layer, editing, health, and custom ExtendScript tools over stdio to MCP clients.

## Setup

```powershell
cd photoshop-mcp
npm install
npm run build
npm run install-cep
```

Then restart Adobe Photoshop and open **Window > Extensions > Photoshop MCP Bridge**.
