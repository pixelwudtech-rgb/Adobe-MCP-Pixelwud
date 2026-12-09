# Adobe Creative MCP (`Photoshop` + `Premiere Pro`)

Connect AI assistants (**Claude Desktop**, **Claude Code**, **Cursor**, **Windsurf**, **Antigravity**, or any MCP client) directly to **Adobe Photoshop** and **Adobe Premiere Pro** using local CEP ExtendScript bridges.

No paid cloud plugins or external API keys required — both bridges run 100% locally inside Adobe's CEP panel and communicate over stdio via the [Model Context Protocol](https://modelcontextprotocol.io).

---

## What's Included

| Package | App | Tools | CEP Panel | Bridge Temp Folder |
| --- | --- | --- | --- | --- |
| [`photoshop-mcp`](./photoshop-mcp) | Adobe Photoshop (2020–2026+) | 37 tools (documents, layers, text, filters, selections, custom ExtendScript) | `PhotoshopMCPBridgeCEP` (`Photoshop MCP Bridge`) | `<OS temp>/photoshop-mcp-bridge` |
| [`premiere-pro-mcp`](./premiere-pro-mcp) | Adobe Premiere Pro (2020–2026+) | 269 tools (projects, timelines, clips, effects, transitions, keyframes, audio, export, custom ExtendScript) | `MCPBridgeCEP` (`MCP Bridge`) | `<OS temp>/premiere-mcp-bridge` |

---

## How It Works

```text
AI Client (Claude / Cursor / Windsurf / Antigravity)
   │  MCP (stdio)
   ▼
Node.js MCP Server (photoshop-mcp / premiere-pro-mcp)
   │  writes cmd_<id>.jsx  /  reads res_<id>.json
   ▼
Adobe CEP Extension Panel (runs inside Photoshop / Premiere Pro)
   │  CSInterface.evalScript()
   ▼
Adobe ExtendScript Engine (live document / timeline control)
```

Both extensions use separate bundle IDs, debug ports (`8088` for Premiere Pro, `8089/8090` for Photoshop), and temp directories so you can run **Photoshop and Premiere Pro simultaneously**.

---

## Quick Start (2 Minutes)

### Prerequisites
- **Node.js 18+**
- **Adobe Photoshop** and/or **Adobe Premiere Pro**

### 1. Clone & Run Setup

**Windows (PowerShell):**
```powershell
git clone https://github.com/pixelwudtech-rgb/Adobe-MCP-AllCodingagent.git
cd Adobe-MCP-AllCodingagent
powershell -ExecutionPolicy Bypass -File .\setup.ps1
```

**macOS:**
```bash
git clone https://github.com/pixelwudtech-rgb/Adobe-MCP-AllCodingagent.git
cd Adobe-MCP-AllCodingagent
chmod +x setup.sh
./setup.sh
```

`setup.ps1` / `setup.sh` automatically:
1. Installs npm dependencies and builds `photoshop-mcp` and `premiere-pro-mcp`.
2. Installs `PhotoshopMCPBridgeCEP` and `MCPBridgeCEP` into Adobe's CEP extensions folder.
3. Enables `PlayerDebugMode` (`CSXS.9`–`CSXS.16`) so unsigned local CEP panels load cleanly.
4. Generates a local `.mcp.json` with your exact paths.

---

### 2. Enable the Bridge Inside Adobe Apps

1. **Adobe Photoshop**:
   - Restart Photoshop.
   - Open **Window > Extensions (legacy) > Photoshop MCP Bridge** (or **Window > Extensions > Photoshop MCP Bridge**).
   - Confirm the status indicator turns green (**Running**).

2. **Adobe Premiere Pro**:
   - Restart Premiere Pro.
   - Open **Window > Extensions > MCP Bridge**.
   - Confirm the status indicator turns green (**Running**).

---

### 3. Connect Your AI Client

Add the contents of your generated `.mcp.json` (or adapt [`.mcp.json.example`](./.mcp.json.example)) to your client config:

- **Claude Code / Workspace MCP**: keep `.mcp.json` in your project root.
- **Claude Desktop**:
  - Windows: `%APPDATA%\Claude\claude_desktop_config.json`
  - macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`
- **Cursor / Windsurf**: add the `photoshop` and `premiere-pro` entries under `mcpServers` in your MCP settings.

Example:
```json
{
  "mcpServers": {
    "photoshop": {
      "command": "node",
      "args": ["/path/to/adobe-creative-mcp/photoshop-mcp/dist/index.js"]
    },
    "premiere-pro": {
      "command": "node",
      "args": ["/path/to/adobe-creative-mcp/premiere-pro-mcp/dist/index.js"]
    }
  }
}
```

Once connected, ask your AI:
> *"Ping Photoshop and list my open documents and layers."*
> *"Ping Premiere Pro and inspect my active sequence."*

---

## Troubleshooting

- **Extension doesn't appear under Window > Extensions**: Restart the Adobe app after running `setup.ps1` / `setup.sh`. On Windows, verify `HKCU\Software\Adobe\CSXS.11` (and `.10`–`.16`) has `PlayerDebugMode = "1"`. On Photoshop 2021+, look under **Window > Extensions (legacy)**.
- **Command timed out**: Make sure the CEP panel is open and says **Running**, and dismiss any open modal dialogs (missing fonts, save prompts, Smart Object notices) inside Photoshop or Premiere Pro.

---

## Credits & License

- `premiere-pro-mcp` is based on the MIT-licensed [premiere-pro-mcp](https://github.com/leancoderkavy/premiere-pro-mcp) project (`Copyright (c) 2025 Premiere Pro MCP Contributors`).
- `photoshop-mcp` and the unified repo wrapper are licensed under the [MIT License](./LICENSE).
