#!/usr/bin/env node

import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createServer } from "./server.js";
import { cleanupTempDir, getTempDir } from "./bridge/file-bridge.js";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "..");

const args = process.argv.slice(2);

if (args.includes("--help") || args.includes("-h")) {
  console.log(`
photoshop-mcp — MCP server for Adobe Photoshop (CEP/ExtendScript bridge)

Usage:
  photoshop-mcp                 Start the MCP server (stdio transport)
  photoshop-mcp --install-cep   Install the CEP plugin into Adobe Photoshop
  photoshop-mcp --help          Show this help message
  photoshop-mcp --version       Show version

Environment variables:
  PHOTOSHOP_TEMP_DIR     Shared temp directory (default: OS temp + /photoshop-mcp-bridge)
  PHOTOSHOP_TIMEOUT_MS   Command timeout in ms (default: 30000)
`);
  process.exit(0);
}

if (args.includes("--version") || args.includes("-v")) {
  const pkg = await import("../package.json", { with: { type: "json" } }).catch(
    () => ({ default: { version: "unknown" } })
  );
  console.log(pkg.default.version);
  process.exit(0);
}

if (args.includes("--install-cep")) {
  console.log("Installing Photoshop CEP plugin...\n");
  if (process.platform === "win32") {
    const scriptPath = path.join(projectRoot, "scripts", "install-cep.ps1");
    execSync(`powershell -ExecutionPolicy Bypass -File "${scriptPath}"`, {
      stdio: "inherit",
      cwd: projectRoot,
    });
  } else {
    const scriptPath = path.join(projectRoot, "scripts", "install-cep.sh");
    execSync(`bash "${scriptPath}"`, {
      stdio: "inherit",
      cwd: projectRoot,
    });
  }
  process.exit(0);
}

async function main() {
  const bridgeOptions = {
    tempDir: process.env.PHOTOSHOP_TEMP_DIR,
    timeoutMs: process.env.PHOTOSHOP_TIMEOUT_MS
      ? parseInt(process.env.PHOTOSHOP_TIMEOUT_MS, 10)
      : undefined,
  };

  const tempDir = getTempDir(bridgeOptions);
  console.error(`[photoshop-mcp] Starting MCP server...`);
  console.error(`[photoshop-mcp] Temp directory: ${tempDir}`);

  cleanupTempDir(bridgeOptions);

  const server = createServer(bridgeOptions);
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(`[photoshop-mcp] Server connected and ready`);
}

main().catch((err) => {
  console.error("[photoshop-mcp] Fatal error:", err);
  process.exit(1);
});
