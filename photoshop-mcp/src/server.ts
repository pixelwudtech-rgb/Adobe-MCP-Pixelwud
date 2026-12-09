import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { BridgeOptions } from "./bridge/file-bridge.js";
import { getHealthTools } from "./tools/health.js";
import { getDocumentTools } from "./tools/document.js";
import { getLayerTools } from "./tools/layers.js";
import { getEditingTools } from "./tools/editing.js";
import { getScriptingTools } from "./tools/scripting.js";

const PHOTOSHOP_INSTRUCTIONS = `You are controlling Adobe Photoshop through MCP tools via the Photoshop MCP Bridge CEP plugin.

BEST PRACTICES:
1. Call ping first to confirm the CEP bridge panel is open and connected in Photoshop.
2. Call get_document_info / list_documents to inspect the current workspace before editing.
3. Call list_layers to discover layer names and numeric IDs before targeting layers.
4. For operations not covered by built-in tools (ActionManager / descriptors, layer styles, smart objects, etc.), use execute_extendscript with ES3 syntax (var, no let/const, no arrow functions).
5. Always end execute_extendscript scripts with return __result({...}) or return __error("...").
`;

interface ToolDef {
  description: string;
  parameters: Record<string, unknown>;
  handler: (args: any) => Promise<{ success: boolean; data?: unknown; error?: string }>;
}

function jsonSchemaToZodShape(params: Record<string, unknown>): Record<string, z.ZodTypeAny> {
  const shape: Record<string, z.ZodTypeAny> = {};
  const properties = (params.properties ?? {}) as Record<string, Record<string, unknown>>;
  const required = (params.required ?? []) as string[];

  for (const [key, prop] of Object.entries(properties)) {
    let zodType: z.ZodTypeAny;
    const propType = prop.type as string;

    switch (propType) {
      case "string":
        zodType = prop.enum ? z.enum(prop.enum as [string, ...string[]]) : z.string();
        break;
      case "number":
        zodType = z.number();
        break;
      case "boolean":
        zodType = z.boolean();
        break;
      case "array":
        zodType = z.array(z.any());
        break;
      case "object":
        zodType = z.record(z.any());
        break;
      default:
        zodType = z.any();
    }

    if (prop.description) {
      zodType = zodType.describe(prop.description as string);
    }
    if (!required.includes(key)) {
      zodType = zodType.optional();
    }

    shape[key] = zodType;
  }

  return shape;
}

export function createServer(bridgeOptions: BridgeOptions): McpServer {
  const server = new McpServer({
    name: "photoshop-mcp",
    version: "1.0.0",
  });

  const toolModules: Record<string, ToolDef> = {
    ...getHealthTools(bridgeOptions),
    ...getDocumentTools(bridgeOptions),
    ...getLayerTools(bridgeOptions),
    ...getEditingTools(bridgeOptions),
    ...getScriptingTools(bridgeOptions),
  };

  for (const [name, tool] of Object.entries(toolModules)) {
    const zodShape = jsonSchemaToZodShape(tool.parameters);

    server.tool(
      name,
      tool.description,
      zodShape,
      async (args: Record<string, unknown>) => {
        try {
          const result = await tool.handler(args);
          if (result.success) {
            return {
              content: [
                {
                  type: "text" as const,
                  text: JSON.stringify(result.data, null, 2),
                },
              ],
            };
          }
          return {
            content: [
              {
                type: "text" as const,
                text: `Error: ${result.error}`,
              },
            ],
            isError: true,
          };
        } catch (err) {
          return {
            content: [
              {
                type: "text" as const,
                text: `Error: ${err instanceof Error ? err.message : String(err)}`,
              },
            ],
            isError: true,
          };
        }
      }
    );
  }

  server.resource(
    "photoshop-instructions",
    "config://photoshop-instructions",
    {
      description: "Instructions and best practices for controlling Adobe Photoshop via MCP tools",
      mimeType: "text/plain",
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          text: PHOTOSHOP_INSTRUCTIONS,
        },
      ],
    })
  );

  const toolCount = Object.keys(toolModules).length;
  console.error(`[photoshop-mcp] Registered ${toolCount} tools + 1 resource`);
  return server;
}
