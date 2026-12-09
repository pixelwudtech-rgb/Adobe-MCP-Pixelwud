import { mkdirSync, writeFileSync, readFileSync, unlinkSync, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

const DEFAULT_TEMP_DIR = join(tmpdir(), "photoshop-mcp-bridge");
const POLL_INTERVAL_MS = 100;
const DEFAULT_TIMEOUT_MS = 30000;

export interface BridgeOptions {
  tempDir?: string;
  timeoutMs?: number;
}

export interface CommandResult {
  success: boolean;
  data?: unknown;
  error?: string;
}

let commandCounter = 0;

function ensureDir(dir: string): void {
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true, mode: 0o700 });
  }
}

export function getTempDir(options?: BridgeOptions): string {
  return options?.tempDir || process.env.PHOTOSHOP_TEMP_DIR || DEFAULT_TEMP_DIR;
}

function validateScript(script: string, allowUnsafe = false): void {
  const MAX_SCRIPT_SIZE = 500 * 1024;
  if (Buffer.byteLength(script, "utf-8") > MAX_SCRIPT_SIZE) {
    throw new Error("Script exceeds 500KB size limit");
  }
  if (allowUnsafe) return;

  const dangerousPatterns = [
    /\beval\s*\(/,
    /\bnew\s+Function\s*\(/,
    /\bSystem\s*\.\s*callSystem\s*\(/,
  ];
  for (const pattern of dangerousPatterns) {
    if (pattern.test(script)) {
      throw new Error(`Script contains blocked pattern: ${pattern.source}`);
    }
  }
}

async function dispatchScript(
  script: string,
  allowUnsafe: boolean,
  options?: BridgeOptions
): Promise<CommandResult> {
  const tempDir = getTempDir(options);
  const timeoutMs = options?.timeoutMs || DEFAULT_TIMEOUT_MS;
  ensureDir(tempDir);

  const id = `${Date.now()}_${++commandCounter}`;
  const cmdFile = join(tempDir, `cmd_${id}.jsx`);
  const resFile = join(tempDir, `res_${id}.json`);

  validateScript(script, allowUnsafe);
  writeFileSync(cmdFile, script, "utf-8");

  const result = await pollForResponse(resFile, timeoutMs);
  safeUnlink(cmdFile);
  safeUnlink(resFile);
  return result;
}

export async function sendCommand(
  script: string,
  options?: BridgeOptions
): Promise<CommandResult> {
  return dispatchScript(script, false, options);
}

export async function sendRawCommand(
  script: string,
  options?: BridgeOptions
): Promise<CommandResult> {
  return dispatchScript(script, true, options);
}

async function pollForResponse(
  resFile: string,
  timeoutMs: number
): Promise<CommandResult> {
  const start = Date.now();

  return new Promise((resolve) => {
    const check = () => {
      if (existsSync(resFile)) {
        try {
          const raw = readFileSync(resFile, "utf-8");
          resolve(JSON.parse(raw) as CommandResult);
        } catch (e) {
          resolve({
            success: false,
            error: `Failed to parse response: ${e instanceof Error ? e.message : String(e)}`,
          });
        }
        return;
      }

      if (Date.now() - start > timeoutMs) {
        resolve({
          success: false,
          error: `Command timed out after ${timeoutMs}ms. Is the Photoshop MCP Bridge CEP plugin running in Photoshop?`,
        });
        return;
      }

      setTimeout(check, POLL_INTERVAL_MS);
    };

    check();
  });
}

function safeUnlink(path: string): void {
  try {
    if (existsSync(path)) {
      unlinkSync(path);
    }
  } catch {
    // Ignore cleanup errors
  }
}

export function cleanupTempDir(options?: BridgeOptions): void {
  const tempDir = getTempDir(options);
  if (!existsSync(tempDir)) return;

  try {
    const files = readdirSync(tempDir);
    for (const file of files) {
      if (file.startsWith("cmd_") || file.startsWith("res_")) {
        safeUnlink(join(tempDir, file));
      }
    }
  } catch {
    // Ignore cleanup errors
  }
}
