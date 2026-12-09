import { buildToolScript, escapeForExtendScript } from "../bridge/script-builder.js";
import { sendCommand, BridgeOptions } from "../bridge/file-bridge.js";

export function getLayerTools(bridgeOptions: BridgeOptions) {
  return {
    list_layers: {
      description: "List all layers and layer groups in the active Photoshop document.",
      parameters: {},
      handler: async () => {
        const script = buildToolScript(`
          if (app.documents.length === 0) return __error("No active document");
          return __withPixelUnits(function() {
            var doc = app.activeDocument;
            var layers = [];
            for (var i = 0; i < doc.layers.length; i++) {
              layers.push(__getLayerInfo(doc.layers[i]));
            }
            return __result({
              document: doc.name,
              activeLayerId: doc.activeLayer ? doc.activeLayer.id : null,
              layers: layers
            });
          });
        `);
        return sendCommand(script, bridgeOptions);
      },
    },

    select_layer: {
      description: "Set the active layer by layer name or numeric layer ID.",
      parameters: {
        type: "object" as const,
        properties: {
          layer: { type: "string", description: "Layer name or numeric layer ID." },
        },
        required: ["layer"],
      },
      handler: async (args: { layer: string }) => {
        const safe = escapeForExtendScript(args.layer);
        const script = buildToolScript(`
          if (app.documents.length === 0) return __error("No active document");
          var lyr = __findLayer("${safe}");
          if (!lyr) return __error("Layer not found: ${safe}");
          app.activeDocument.activeLayer = lyr;
          return __result(__getLayerInfo(lyr));
        `);
        return sendCommand(script, bridgeOptions);
      },
    },

    create_layer: {
      description: "Create a new empty pixel layer in the active document.",
      parameters: {
        type: "object" as const,
        properties: {
          name: { type: "string", description: "Optional name for the new layer." },
          opacity: { type: "number", description: "Opacity 0-100 (default: 100)." },
        },
      },
      handler: async (args: { name?: string; opacity?: number }) => {
        const name = args.name ? escapeForExtendScript(args.name) : "";
        const opacity = args.opacity ?? 100;
        const script = buildToolScript(`
          if (app.documents.length === 0) return __error("No active document");
          var lyr = app.activeDocument.artLayers.add();
          if ("${name}" !== "") lyr.name = "${name}";
          lyr.opacity = ${opacity};
          return __result(__getLayerInfo(lyr));
        `);
        return sendCommand(script, bridgeOptions);
      },
    },

    create_layer_group: {
      description: "Create a new layer group (LayerSet) in the active document.",
      parameters: {
        type: "object" as const,
        properties: {
          name: { type: "string", description: "Group name." },
        },
        required: ["name"],
      },
      handler: async (args: { name: string }) => {
        const name = escapeForExtendScript(args.name);
        const script = buildToolScript(`
          if (app.documents.length === 0) return __error("No active document");
          var grp = app.activeDocument.layerSets.add();
          grp.name = "${name}";
          return __result(__getLayerInfo(grp));
        `);
        return sendCommand(script, bridgeOptions);
      },
    },

    create_text_layer: {
      description: "Create a new text layer in the active document.",
      parameters: {
        type: "object" as const,
        properties: {
          text: { type: "string", description: "Text contents." },
          name: { type: "string", description: "Optional layer name." },
          x: { type: "number", description: "X position in pixels (default: 100)." },
          y: { type: "number", description: "Y position in pixels (default: 100)." },
          size: { type: "number", description: "Font size in points (default: 48)." },
          font: { type: "string", description: "PostScript font name (optional)." },
          color: { type: "string", description: "Hex color like #FFFFFF (default: #000000)." },
        },
        required: ["text"],
      },
      handler: async (args: {
        text: string;
        name?: string;
        x?: number;
        y?: number;
        size?: number;
        font?: string;
        color?: string;
      }) => {
        const text = escapeForExtendScript(args.text);
        const name = args.name ? escapeForExtendScript(args.name) : "";
        const x = args.x ?? 100;
        const y = args.y ?? 100;
        const size = args.size ?? 48;
        const font = args.font ? escapeForExtendScript(args.font) : "";
        const color = escapeForExtendScript(args.color ?? "#000000");
        const script = buildToolScript(`
          if (app.documents.length === 0) return __error("No active document");
          return __withPixelUnits(function() {
            var lyr = app.activeDocument.artLayers.add();
            lyr.kind = LayerKind.TEXT;
            if ("${name}" !== "") lyr.name = "${name}";
            var ti = lyr.textItem;
            ti.contents = "${text}";
            ti.position = [UnitValue(${x}, "px"), UnitValue(${y}, "px")];
            ti.size = UnitValue(${size}, "pt");
            if ("${font}" !== "") ti.font = "${font}";
            ti.color = __colorFromHex("${color}");
            return __result(__getLayerInfo(lyr));
          });
        `);
        return sendCommand(script, bridgeOptions);
      },
    },

    update_text_layer: {
      description: "Update the text, font size, position, or color of an existing text layer.",
      parameters: {
        type: "object" as const,
        properties: {
          layer: { type: "string", description: "Layer name or numeric ID." },
          text: { type: "string" },
          size: { type: "number" },
          font: { type: "string" },
          color: { type: "string", description: "Hex color like #FF0000." },
          x: { type: "number" },
          y: { type: "number" },
        },
        required: ["layer"],
      },
      handler: async (args: {
        layer: string;
        text?: string;
        size?: number;
        font?: string;
        color?: string;
        x?: number;
        y?: number;
      }) => {
        const safeLayer = escapeForExtendScript(args.layer);
        const hasText = args.text !== undefined;
        const text = hasText ? escapeForExtendScript(args.text!) : "";
        const font = args.font ? escapeForExtendScript(args.font) : "";
        const color = args.color ? escapeForExtendScript(args.color) : "";
        const script = buildToolScript(`
          if (app.documents.length === 0) return __error("No active document");
          var lyr = __findLayer("${safeLayer}");
          if (!lyr) return __error("Layer not found: ${safeLayer}");
          if (lyr.typename !== "ArtLayer" || lyr.kind !== LayerKind.TEXT) {
            return __error("Target layer is not a text layer");
          }
          return __withPixelUnits(function() {
            var ti = lyr.textItem;
            if (${hasText}) ti.contents = "${text}";
            if (${args.size !== undefined}) ti.size = UnitValue(${args.size ?? 0}, "pt");
            if ("${font}" !== "") ti.font = "${font}";
            if ("${color}" !== "") ti.color = __colorFromHex("${color}");
            if (${args.x !== undefined && args.y !== undefined}) {
              ti.position = [UnitValue(${args.x ?? 0}, "px"), UnitValue(${args.y ?? 0}, "px")];
            }
            return __result(__getLayerInfo(lyr));
          });
        `);
        return sendCommand(script, bridgeOptions);
      },
    },

    set_layer_properties: {
      description: "Update layer name, visibility, opacity, blendMode, or lock state.",
      parameters: {
        type: "object" as const,
        properties: {
          layer: { type: "string", description: "Layer name or ID." },
          name: { type: "string" },
          visible: { type: "boolean" },
          opacity: { type: "number", description: "0 to 100." },
          blend_mode: { type: "string", description: "e.g. NORMAL, MULTIPLY, SCREEN, OVERLAY, SOFTLIGHT." },
          locked: { type: "boolean" },
        },
        required: ["layer"],
      },
      handler: async (args: {
        layer: string;
        name?: string;
        visible?: boolean;
        opacity?: number;
        blend_mode?: string;
        locked?: boolean;
      }) => {
        const safeLayer = escapeForExtendScript(args.layer);
        const newName = args.name !== undefined ? escapeForExtendScript(args.name) : "";
        const blend = args.blend_mode ? escapeForExtendScript(args.blend_mode) : "";
        const script = buildToolScript(`
          if (app.documents.length === 0) return __error("No active document");
          var lyr = __findLayer("${safeLayer}");
          if (!lyr) return __error("Layer not found: ${safeLayer}");
          if (${args.name !== undefined}) lyr.name = "${newName}";
          if (${args.visible !== undefined}) lyr.visible = ${Boolean(args.visible)};
          if (${args.opacity !== undefined}) lyr.opacity = ${args.opacity ?? 100};
          if ("${blend}" !== "") {
            var bm = __parseBlendMode("${blend}");
            if (!bm) return __error("Unsupported blend mode: ${blend}");
            lyr.blendMode = bm;
          }
          if (${args.locked !== undefined}) lyr.allLocked = ${Boolean(args.locked)};
          return __result(__getLayerInfo(lyr));
        `);
        return sendCommand(script, bridgeOptions);
      },
    },

    move_layer: {
      description: "Translate a layer by deltaX and deltaY pixels.",
      parameters: {
        type: "object" as const,
        properties: {
          layer: { type: "string", description: "Layer name or ID." },
          delta_x: { type: "number", description: "Horizontal offset in pixels." },
          delta_y: { type: "number", description: "Vertical offset in pixels." },
        },
        required: ["layer", "delta_x", "delta_y"],
      },
      handler: async (args: { layer: string; delta_x: number; delta_y: number }) => {
        const safeLayer = escapeForExtendScript(args.layer);
        const script = buildToolScript(`
          if (app.documents.length === 0) return __error("No active document");
          return __withPixelUnits(function() {
            var lyr = __findLayer("${safeLayer}");
            if (!lyr) return __error("Layer not found: ${safeLayer}");
            lyr.translate(UnitValue(${args.delta_x}, "px"), UnitValue(${args.delta_y}, "px"));
            return __result(__getLayerInfo(lyr));
          });
        `);
        return sendCommand(script, bridgeOptions);
      },
    },

    resize_layer: {
      description: "Scale a layer by horizontal and vertical percentages (e.g. 50, 50).",
      parameters: {
        type: "object" as const,
        properties: {
          layer: { type: "string", description: "Layer name or ID." },
          horizontal_percent: { type: "number" },
          vertical_percent: { type: "number" },
        },
        required: ["layer", "horizontal_percent", "vertical_percent"],
      },
      handler: async (args: { layer: string; horizontal_percent: number; vertical_percent: number }) => {
        const safeLayer = escapeForExtendScript(args.layer);
        const script = buildToolScript(`
          if (app.documents.length === 0) return __error("No active document");
          var lyr = __findLayer("${safeLayer}");
          if (!lyr) return __error("Layer not found: ${safeLayer}");
          lyr.resize(${args.horizontal_percent}, ${args.vertical_percent}, AnchorPosition.MIDDLECENTER);
          return __result(__getLayerInfo(lyr));
        `);
        return sendCommand(script, bridgeOptions);
      },
    },

    duplicate_layer: {
      description: "Duplicate a layer.",
      parameters: {
        type: "object" as const,
        properties: {
          layer: { type: "string", description: "Layer name or ID." },
          new_name: { type: "string", description: "Optional name for the copy." },
        },
        required: ["layer"],
      },
      handler: async (args: { layer: string; new_name?: string }) => {
        const safeLayer = escapeForExtendScript(args.layer);
        const newName = args.new_name ? escapeForExtendScript(args.new_name) : "";
        const script = buildToolScript(`
          if (app.documents.length === 0) return __error("No active document");
          var lyr = __findLayer("${safeLayer}");
          if (!lyr) return __error("Layer not found: ${safeLayer}");
          var copy = lyr.duplicate();
          if ("${newName}" !== "") copy.name = "${newName}";
          return __result(__getLayerInfo(copy));
        `);
        return sendCommand(script, bridgeOptions);
      },
    },

    delete_layer: {
      description: "Delete a layer by name or ID.",
      parameters: {
        type: "object" as const,
        properties: {
          layer: { type: "string", description: "Layer name or ID." },
        },
        required: ["layer"],
      },
      handler: async (args: { layer: string }) => {
        const safeLayer = escapeForExtendScript(args.layer);
        const script = buildToolScript(`
          if (app.documents.length === 0) return __error("No active document");
          var lyr = __findLayer("${safeLayer}");
          if (!lyr) return __error("Layer not found: ${safeLayer}");
          var deletedName = lyr.name;
          lyr.remove();
          return __result({ deleted: true, name: deletedName });
        `);
        return sendCommand(script, bridgeOptions);
      },
    },

    flatten_image: {
      description: "Flatten all visible layers in the active document.",
      parameters: {},
      handler: async () => {
        const script = buildToolScript(`
          if (app.documents.length === 0) return __error("No active document");
          app.activeDocument.flatten();
          return __result({ flattened: true, layerCount: app.activeDocument.layers.length });
        `);
        return sendCommand(script, bridgeOptions);
      },
    },
  };
}
