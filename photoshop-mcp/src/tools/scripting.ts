import { buildToolScript, escapeForExtendScript } from "../bridge/script-builder.js";
import { sendRawCommand, BridgeOptions } from "../bridge/file-bridge.js";

export function getScriptingTools(bridgeOptions: BridgeOptions) {
  return {
    execute_extendscript: {
      description: `Execute custom ExtendScript (ES3) code inside Adobe Photoshop.
IMPORTANT: Use ES3 syntax only (var, no let/const, no arrow functions, no template literals).
Helpers available: __result(data), __error(msg), __withPixelUnits(fn), __findDocument(nameOrIndex), __findLayer(nameOrId), __getLayerInfo(layer), __colorFromHex(hex), __parseBlendMode(name).
Your code MUST end with: return __result({...}) or return __error("message").`,
      parameters: {
        type: "object" as const,
        properties: {
          code: {
            type: "string",
            description: "ExtendScript code (ES3 syntax) to run in Photoshop.",
          },
          timeout_ms: {
            type: "number",
            description: "Optional timeout in ms (default: 30000).",
          },
        },
        required: ["code"],
      },
      handler: async (args: { code: string; timeout_ms?: number }) => {
        const script = buildToolScript(args.code);
        const opts = args.timeout_ms ? { ...bridgeOptions, timeoutMs: args.timeout_ms } : bridgeOptions;
        return sendRawCommand(script, opts);
      },
    },

    evaluate_expression: {
      description:
        "Evaluate a single Photoshop ExtendScript expression and return its value (e.g. 'app.activeDocument.name' or 'app.version').",
      parameters: {
        type: "object" as const,
        properties: {
          expression: {
            type: "string",
            description: "ExtendScript expression to evaluate.",
          },
        },
        required: ["expression"],
      },
      handler: async (args: { expression: string }) => {
        const script = buildToolScript(`
          var val = ${args.expression};
          return __result({ value: String(val), type: typeof val });
        `);
        return sendRawCommand(script, bridgeOptions);
      },
    },

    inspect_dom_object: {
      description:
        "Inspect properties and methods of a Photoshop ExtendScript object path (e.g. 'app.activeDocument' or 'app.activeDocument.activeLayer').",
      parameters: {
        type: "object" as const,
        properties: {
          object_path: {
            type: "string",
            description: "ExtendScript expression pointing to an object to inspect.",
          },
        },
        required: ["object_path"],
      },
      handler: async (args: { object_path: string }) => {
        const safePath = escapeForExtendScript(args.object_path);
        const script = buildToolScript(`
          var target = ${args.object_path};
          if (!target) return __error("Object is null or undefined: ${safePath}");
          var props = {};
          var methods = [];
          for (var k in target) {
            try {
              var v = target[k];
              if (typeof v === "function") {
                methods.push(k);
              } else {
                props[k] = String(v).substring(0, 120);
              }
            } catch (e) {
              props[k] = "[unreadable]";
            }
          }
          return __result({
            path: "${safePath}",
            typename: target.typename || typeof target,
            properties: props,
            methods: methods
          });
        `);
        return sendRawCommand(script, bridgeOptions);
      },
    },
  };
}
