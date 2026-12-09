import { buildToolScript } from "../bridge/script-builder.js";
import { sendCommand, BridgeOptions } from "../bridge/file-bridge.js";

export function getHealthTools(bridgeOptions: BridgeOptions) {
  return {
    ping: {
      description:
        "Health check — verify the Photoshop MCP Bridge CEP plugin is running and connected to Adobe Photoshop. Call this first to confirm connectivity.",
      parameters: {},
      handler: async () => {
        const script = buildToolScript(`
          var docCount = app.documents.length;
          var activeDoc = docCount > 0 ? app.activeDocument.name : "None";
          return __result({
            connected: true,
            appName: app.name,
            photoshopVersion: app.version,
            openDocuments: docCount,
            activeDocument: activeDoc
          });
        `);
        return sendCommand(script, { ...bridgeOptions, timeoutMs: 5000 });
      },
    },
  };
}
