import { buildToolScript, escapeForExtendScript } from "../bridge/script-builder.js";
import { sendCommand, BridgeOptions } from "../bridge/file-bridge.js";

export function getEditingTools(bridgeOptions: BridgeOptions) {
  return {
    fill_layer_or_selection: {
      description: "Fill the active selection (or entire active layer if nothing is selected) with a hex color.",
      parameters: {
        type: "object" as const,
        properties: {
          color: { type: "string", description: "Hex color, e.g. #FF5500." },
          opacity: { type: "number", description: "Fill opacity 1-100 (default: 100)." },
        },
        required: ["color"],
      },
      handler: async (args: { color: string; opacity?: number }) => {
        const hex = escapeForExtendScript(args.color);
        const opacity = args.opacity ?? 100;
        const script = buildToolScript(`
          if (app.documents.length === 0) return __error("No active document");
          var doc = app.activeDocument;
          var c = __colorFromHex("${hex}");
          doc.selection.fill(c, ColorBlendMode.NORMAL, ${opacity}, false);
          return __result({ filled: true, color: "${hex}", opacity: ${opacity} });
        `);
        return sendCommand(script, bridgeOptions);
      },
    },

    select_rect: {
      description: "Create a rectangular selection in pixels.",
      parameters: {
        type: "object" as const,
        properties: {
          left: { type: "number" },
          top: { type: "number" },
          width: { type: "number" },
          height: { type: "number" },
        },
        required: ["left", "top", "width", "height"],
      },
      handler: async (args: { left: number; top: number; width: number; height: number }) => {
        const r = args.left + args.width;
        const b = args.top + args.height;
        const script = buildToolScript(`
          if (app.documents.length === 0) return __error("No active document");
          return __withPixelUnits(function() {
            var region = [
              [${args.left}, ${args.top}],
              [${r}, ${args.top}],
              [${r}, ${b}],
              [${args.left}, ${b}]
            ];
            app.activeDocument.selection.select(region);
            return __result({ selected: true, bounds: [${args.left}, ${args.top}, ${r}, ${b}] });
          });
        `);
        return sendCommand(script, bridgeOptions);
      },
    },

    select_all: {
      description: "Select the entire canvas in the active document.",
      parameters: {},
      handler: async () => {
        const script = buildToolScript(`
          if (app.documents.length === 0) return __error("No active document");
          app.activeDocument.selection.selectAll();
          return __result({ selectedAll: true });
        `);
        return sendCommand(script, bridgeOptions);
      },
    },

    deselect: {
      description: "Clear the active selection.",
      parameters: {},
      handler: async () => {
        const script = buildToolScript(`
          if (app.documents.length === 0) return __error("No active document");
          app.activeDocument.selection.deselect();
          return __result({ deselected: true });
        `);
        return sendCommand(script, bridgeOptions);
      },
    },

    invert_selection: {
      description: "Invert the active selection.",
      parameters: {},
      handler: async () => {
        const script = buildToolScript(`
          if (app.documents.length === 0) return __error("No active document");
          app.activeDocument.selection.invert();
          return __result({ inverted: true });
        `);
        return sendCommand(script, bridgeOptions);
      },
    },

    apply_gaussian_blur: {
      description: "Apply Gaussian Blur to the active ArtLayer (or specified layer).",
      parameters: {
        type: "object" as const,
        properties: {
          radius: { type: "number", description: "Blur radius in pixels (0.1 - 250)." },
          layer: { type: "string", description: "Optional layer name or ID (defaults to activeLayer)." },
        },
        required: ["radius"],
      },
      handler: async (args: { radius: number; layer?: string }) => {
        const layerLookup = args.layer ? `"${escapeForExtendScript(args.layer)}"` : "null";
        const script = buildToolScript(`
          if (app.documents.length === 0) return __error("No active document");
          var doc = app.activeDocument;
          var lyr = ${layerLookup} !== null ? __findLayer(${layerLookup}) : doc.activeLayer;
          if (!lyr || lyr.typename !== "ArtLayer") return __error("Valid ArtLayer required");
          doc.activeLayer = lyr;
          lyr.applyGaussianBlur(${args.radius});
          return __result({ layer: lyr.name, radius: ${args.radius} });
        `);
        return sendCommand(script, bridgeOptions);
      },
    },

    apply_unsharp_mask: {
      description: "Apply Unsharp Mask sharpening to the active ArtLayer (or specified layer).",
      parameters: {
        type: "object" as const,
        properties: {
          amount: { type: "number", description: "Amount percent (1 - 500)." },
          radius: { type: "number", description: "Radius in pixels (0.1 - 250)." },
          threshold: { type: "number", description: "Threshold levels (0 - 255, default: 0)." },
          layer: { type: "string", description: "Optional layer name or ID." },
        },
        required: ["amount", "radius"],
      },
      handler: async (args: { amount: number; radius: number; threshold?: number; layer?: string }) => {
        const layerLookup = args.layer ? `"${escapeForExtendScript(args.layer)}"` : "null";
        const threshold = args.threshold ?? 0;
        const script = buildToolScript(`
          if (app.documents.length === 0) return __error("No active document");
          var doc = app.activeDocument;
          var lyr = ${layerLookup} !== null ? __findLayer(${layerLookup}) : doc.activeLayer;
          if (!lyr || lyr.typename !== "ArtLayer") return __error("Valid ArtLayer required");
          doc.activeLayer = lyr;
          lyr.applyUnSharpMask(${args.amount}, ${args.radius}, ${threshold});
          return __result({ layer: lyr.name, amount: ${args.amount}, radius: ${args.radius}, threshold: ${threshold} });
        `);
        return sendCommand(script, bridgeOptions);
      },
    },

    adjust_brightness_contrast: {
      description: "Adjust brightness (-150 to 150) and contrast (-50 to 100) on the active ArtLayer.",
      parameters: {
        type: "object" as const,
        properties: {
          brightness: { type: "number" },
          contrast: { type: "number" },
          layer: { type: "string", description: "Optional layer name or ID." },
        },
        required: ["brightness", "contrast"],
      },
      handler: async (args: { brightness: number; contrast: number; layer?: string }) => {
        const layerLookup = args.layer ? `"${escapeForExtendScript(args.layer)}"` : "null";
        const script = buildToolScript(`
          if (app.documents.length === 0) return __error("No active document");
          var doc = app.activeDocument;
          var lyr = ${layerLookup} !== null ? __findLayer(${layerLookup}) : doc.activeLayer;
          if (!lyr || lyr.typename !== "ArtLayer") return __error("Valid ArtLayer required");
          doc.activeLayer = lyr;
          lyr.adjustBrightnessContrast(${args.brightness}, ${args.contrast});
          return __result({ layer: lyr.name, brightness: ${args.brightness}, contrast: ${args.contrast} });
        `);
        return sendCommand(script, bridgeOptions);
      },
    },

    place_image: {
      description: "Open an external image file and copy it as a new layer into the active document.",
      parameters: {
        type: "object" as const,
        properties: {
          file_path: { type: "string", description: "Absolute path to the image file." },
          layer_name: { type: "string", description: "Optional name for the placed layer." },
        },
        required: ["file_path"],
      },
      handler: async (args: { file_path: string; layer_name?: string }) => {
        const safePath = escapeForExtendScript(args.file_path);
        const layerName = args.layer_name ? escapeForExtendScript(args.layer_name) : "";
        const script = buildToolScript(`
          if (app.documents.length === 0) return __error("No active document");
          var targetDoc = app.activeDocument;
          var f = new File("${safePath}");
          if (!f.exists) return __error("File not found: ${safePath}");
          var srcDoc = app.open(f);
          srcDoc.selection.selectAll();
          srcDoc.selection.copy(srcDoc.layers.length > 1);
          srcDoc.close(SaveOptions.DONOTSAVECHANGES);
          app.activeDocument = targetDoc;
          var pasted = targetDoc.paste();
          if ("${layerName}" !== "") pasted.name = "${layerName}";
          return __result(__getLayerInfo(pasted));
        `);
        return sendCommand(script, bridgeOptions);
      },
    },
  };
}
