import { buildToolScript, escapeForExtendScript } from "../bridge/script-builder.js";
import { sendCommand, BridgeOptions } from "../bridge/file-bridge.js";

export function getDocumentTools(bridgeOptions: BridgeOptions) {
  return {
    get_document_info: {
      description: "Get info about the active Photoshop document (dimensions, resolution, color mode, layer count, path).",
      parameters: {},
      handler: async () => {
        const script = buildToolScript(`
          if (app.documents.length === 0) return __error("No active document");
          return __withPixelUnits(function() {
            var doc = app.activeDocument;
            var docPath = null;
            try { docPath = doc.fullName.fsName; } catch(e) {}
            return __result({
              name: doc.name,
              path: docPath,
              widthPx: Number(doc.width.as("px")),
              heightPx: Number(doc.height.as("px")),
              resolution: doc.resolution,
              mode: String(doc.mode),
              bitsPerChannel: String(doc.bitsPerChannel),
              layerCount: doc.layers.length,
              activeLayerName: doc.activeLayer ? doc.activeLayer.name : null,
              saved: doc.saved
            });
          });
        `);
        return sendCommand(script, bridgeOptions);
      },
    },

    list_documents: {
      description: "List all open documents in Photoshop.",
      parameters: {},
      handler: async () => {
        const script = buildToolScript(`
          var docs = [];
          var activeName = app.documents.length > 0 ? app.activeDocument.name : null;
          for (var i = 0; i < app.documents.length; i++) {
            var d = app.documents[i];
            docs.push({
              index: i,
              name: d.name,
              widthPx: Number(d.width.as("px")),
              heightPx: Number(d.height.as("px")),
              resolution: d.resolution,
              isActive: d.name === activeName
            });
          }
          return __result({ count: docs.length, documents: docs });
        `);
        return sendCommand(script, bridgeOptions);
      },
    },

    create_document: {
      description: "Create a new Photoshop document.",
      parameters: {
        type: "object" as const,
        properties: {
          width: { type: "number", description: "Width in pixels." },
          height: { type: "number", description: "Height in pixels." },
          resolution: { type: "number", description: "Resolution in PPI (default: 72)." },
          name: { type: "string", description: "Document name (default: Untitled)." },
          fill: {
            type: "string",
            enum: ["white", "background", "transparent"],
            description: "Initial background fill (default: white).",
          },
        },
        required: ["width", "height"],
      },
      handler: async (args: {
        width: number;
        height: number;
        resolution?: number;
        name?: string;
        fill?: "white" | "background" | "transparent";
      }) => {
        const res = args.resolution ?? 72;
        const name = escapeForExtendScript(args.name ?? "Untitled");
        const fillMap = {
          white: "DocumentFill.WHITE",
          background: "DocumentFill.BACKGROUNDCOLOR",
          transparent: "DocumentFill.TRANSPARENT",
        };
        const fillExpr = fillMap[args.fill ?? "white"];
        const script = buildToolScript(`
          return __withPixelUnits(function() {
            var doc = app.documents.add(${args.width}, ${args.height}, ${res}, "${name}", NewDocumentMode.RGB, ${fillExpr});
            return __result({
              name: doc.name,
              widthPx: Number(doc.width.as("px")),
              heightPx: Number(doc.height.as("px")),
              resolution: doc.resolution
            });
          });
        `);
        return sendCommand(script, bridgeOptions);
      },
    },

    open_document: {
      description: "Open an image or PSD file in Photoshop.",
      parameters: {
        type: "object" as const,
        properties: {
          file_path: { type: "string", description: "Absolute file path to open." },
        },
        required: ["file_path"],
      },
      handler: async (args: { file_path: string }) => {
        const safePath = escapeForExtendScript(args.file_path);
        const script = buildToolScript(`
          var f = new File("${safePath}");
          if (!f.exists) return __error("File not found: ${safePath}");
          var doc = app.open(f);
          return __result({
            name: doc.name,
            widthPx: Number(doc.width.as("px")),
            heightPx: Number(doc.height.as("px")),
            resolution: doc.resolution
          });
        `);
        return sendCommand(script, bridgeOptions);
      },
    },

    set_active_document: {
      description: "Switch the active Photoshop document by name or zero-based index.",
      parameters: {
        type: "object" as const,
        properties: {
          name_or_index: { type: "string", description: "Document name or numeric index." },
        },
        required: ["name_or_index"],
      },
      handler: async (args: { name_or_index: string }) => {
        const idx = Number(args.name_or_index);
        const lookup = Number.isInteger(idx) && args.name_or_index.trim() !== ""
          ? `${idx}`
          : `"${escapeForExtendScript(args.name_or_index)}"`;
        const script = buildToolScript(`
          var doc = __findDocument(${lookup});
          if (!doc) return __error("Document not found");
          app.activeDocument = doc;
          return __result({ activeDocument: doc.name });
        `);
        return sendCommand(script, bridgeOptions);
      },
    },

    save_document: {
      description: "Save the active document (in-place or as a new PSD file).",
      parameters: {
        type: "object" as const,
        properties: {
          file_path: { type: "string", description: "Optional PSD output path for Save As." },
        },
      },
      handler: async (args: { file_path?: string }) => {
        const safePath = args.file_path ? escapeForExtendScript(args.file_path) : "";
        const script = buildToolScript(`
          if (app.documents.length === 0) return __error("No active document");
          var doc = app.activeDocument;
          if ("${safePath}" !== "") {
            var opts = new PhotoshopSaveOptions();
            opts.layers = true;
            opts.embedColorProfile = true;
            doc.saveAs(new File("${safePath}"), opts, false);
          } else {
            doc.save();
          }
          var savedPath = null;
          try { savedPath = doc.fullName.fsName; } catch(e) {}
          return __result({ saved: true, name: doc.name, path: savedPath });
        `);
        return sendCommand(script, bridgeOptions);
      },
    },

    export_image: {
      description: "Export a copy of the active document as PNG, JPEG, or WebP/PSD.",
      parameters: {
        type: "object" as const,
        properties: {
          file_path: { type: "string", description: "Destination file path." },
          format: { type: "string", enum: ["png", "jpg", "psd"], description: "Output format (default: png)." },
          quality: { type: "number", description: "JPEG quality 1-12 (default: 10)." },
        },
        required: ["file_path"],
      },
      handler: async (args: { file_path: string; format?: "png" | "jpg" | "psd"; quality?: number }) => {
        const safePath = escapeForExtendScript(args.file_path);
        const fmt = args.format ?? "png";
        const quality = Math.min(12, Math.max(1, Math.round(args.quality ?? 10)));
        const script = buildToolScript(`
          if (app.documents.length === 0) return __error("No active document");
          var doc = app.activeDocument;
          var outFile = new File("${safePath}");
          var parent = outFile.parent;
          if (parent && !parent.exists) parent.create();
          var fmt = "${fmt}";
          if (fmt === "jpg") {
            var jpgOpts = new JPEGSaveOptions();
            jpgOpts.quality = ${quality};
            jpgOpts.embedColorProfile = true;
            doc.saveAs(outFile, jpgOpts, true);
          } else if (fmt === "psd") {
            var psdOpts = new PhotoshopSaveOptions();
            psdOpts.layers = true;
            doc.saveAs(outFile, psdOpts, true);
          } else {
            var pngOpts = new PNGSaveOptions();
            pngOpts.compression = 6;
            doc.saveAs(outFile, pngOpts, true);
          }
          return __result({ exported: true, path: outFile.fsName, format: fmt });
        `);
        return sendCommand(script, bridgeOptions);
      },
    },

    resize_document: {
      description: "Resize the active document image dimensions in pixels.",
      parameters: {
        type: "object" as const,
        properties: {
          width: { type: "number", description: "Target width in pixels." },
          height: { type: "number", description: "Target height in pixels." },
          resolution: { type: "number", description: "Optional target PPI resolution." },
        },
        required: ["width", "height"],
      },
      handler: async (args: { width: number; height: number; resolution?: number }) => {
        const resArg = args.resolution !== undefined ? String(args.resolution) : "undefined";
        const script = buildToolScript(`
          if (app.documents.length === 0) return __error("No active document");
          return __withPixelUnits(function() {
            var doc = app.activeDocument;
            doc.resizeImage(UnitValue(${args.width}, "px"), UnitValue(${args.height}, "px"), ${resArg}, ResampleMethod.BICUBIC);
            return __result({
              widthPx: Number(doc.width.as("px")),
              heightPx: Number(doc.height.as("px")),
              resolution: doc.resolution
            });
          });
        `);
        return sendCommand(script, bridgeOptions);
      },
    },

    resize_canvas: {
      description: "Resize the active document canvas in pixels without scaling layer contents.",
      parameters: {
        type: "object" as const,
        properties: {
          width: { type: "number", description: "Target canvas width in pixels." },
          height: { type: "number", description: "Target canvas height in pixels." },
          anchor: {
            type: "string",
            enum: [
              "middle_center", "top_left", "top_center", "top_right",
              "middle_left", "middle_right", "bottom_left", "bottom_center", "bottom_right"
            ],
            description: "Anchor position (default: middle_center).",
          },
        },
        required: ["width", "height"],
      },
      handler: async (args: { width: number; height: number; anchor?: string }) => {
        const anchorMap: Record<string, string> = {
          middle_center: "AnchorPosition.MIDDLECENTER",
          top_left: "AnchorPosition.TOPLEFT",
          top_center: "AnchorPosition.TOPCENTER",
          top_right: "AnchorPosition.TOPRIGHT",
          middle_left: "AnchorPosition.MIDDLELEFT",
          middle_right: "AnchorPosition.MIDDLERIGHT",
          bottom_left: "AnchorPosition.BOTTOMLEFT",
          bottom_center: "AnchorPosition.BOTTOMCENTER",
          bottom_right: "AnchorPosition.BOTTOMRIGHT",
        };
        const anchorExpr = anchorMap[args.anchor ?? "middle_center"] || "AnchorPosition.MIDDLECENTER";
        const script = buildToolScript(`
          if (app.documents.length === 0) return __error("No active document");
          return __withPixelUnits(function() {
            var doc = app.activeDocument;
            doc.resizeCanvas(UnitValue(${args.width}, "px"), UnitValue(${args.height}, "px"), ${anchorExpr});
            return __result({
              widthPx: Number(doc.width.as("px")),
              heightPx: Number(doc.height.as("px"))
            });
          });
        `);
        return sendCommand(script, bridgeOptions);
      },
    },

    crop_document: {
      description: "Crop the active document to a pixel bounding box [left, top, right, bottom].",
      parameters: {
        type: "object" as const,
        properties: {
          left: { type: "number" },
          top: { type: "number" },
          right: { type: "number" },
          bottom: { type: "number" },
        },
        required: ["left", "top", "right", "bottom"],
      },
      handler: async (args: { left: number; top: number; right: number; bottom: number }) => {
        const script = buildToolScript(`
          if (app.documents.length === 0) return __error("No active document");
          return __withPixelUnits(function() {
            var doc = app.activeDocument;
            doc.crop([${args.left}, ${args.top}, ${args.right}, ${args.bottom}]);
            return __result({
              widthPx: Number(doc.width.as("px")),
              heightPx: Number(doc.height.as("px"))
            });
          });
        `);
        return sendCommand(script, bridgeOptions);
      },
    },

    undo: {
      description: "Step backward one history state in the active Photoshop document.",
      parameters: {},
      handler: async () => {
        const script = buildToolScript(`
          if (app.documents.length === 0) return __error("No active document");
          var doc = app.activeDocument;
          if (doc.historyStates.length < 2) return __error("Nothing to undo");
          var idx = 0;
          for (var i = 0; i < doc.historyStates.length; i++) {
            if (doc.historyStates[i] === doc.activeHistoryState) { idx = i; break; }
          }
          if (idx <= 0) return __error("Already at earliest history state");
          doc.activeHistoryState = doc.historyStates[idx - 1];
          return __result({ activeHistoryState: doc.activeHistoryState.name });
        `);
        return sendCommand(script, bridgeOptions);
      },
    },

    redo: {
      description: "Step forward one history state in the active Photoshop document.",
      parameters: {},
      handler: async () => {
        const script = buildToolScript(`
          if (app.documents.length === 0) return __error("No active document");
          var doc = app.activeDocument;
          var idx = -1;
          for (var i = 0; i < doc.historyStates.length; i++) {
            if (doc.historyStates[i] === doc.activeHistoryState) { idx = i; break; }
          }
          if (idx < 0 || idx >= doc.historyStates.length - 1) return __error("Nothing to redo");
          doc.activeHistoryState = doc.historyStates[idx + 1];
          return __result({ activeHistoryState: doc.activeHistoryState.name });
        `);
        return sendCommand(script, bridgeOptions);
      },
    },
  };
}
