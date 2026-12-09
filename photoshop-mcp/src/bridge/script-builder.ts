/**
 * Builds ES3-compatible Photoshop ExtendScript strings with helper functions prepended.
 */

const HELPERS = `
// === Photoshop MCP Bridge Helpers (auto-prepended) ===

function __jsonStringify(obj) {
  if (typeof JSON !== "undefined" && JSON.stringify) {
    return JSON.stringify(obj);
  }
  if (obj === null) return "null";
  if (obj === undefined) return "undefined";
  if (typeof obj === "string") {
    return '"' + obj
      .replace(/\\\\/g, "\\\\\\\\")
      .replace(/"/g, '\\\\"')
      .replace(/\\n/g, "\\\\n")
      .replace(/\\r/g, "\\\\r")
      .replace(/\\t/g, "\\\\t") + '"';
  }
  if (typeof obj === "number" || typeof obj === "boolean") return String(obj);
  if (obj instanceof Array) {
    var arr = [];
    for (var i = 0; i < obj.length; i++) {
      arr.push(__jsonStringify(obj[i]));
    }
    return "[" + arr.join(",") + "]";
  }
  if (typeof obj === "object") {
    var parts = [];
    for (var k in obj) {
      if (obj.hasOwnProperty(k)) {
        parts.push(__jsonStringify(k) + ":" + __jsonStringify(obj[k]));
      }
    }
    return "{" + parts.join(",") + "}";
  }
  return String(obj);
}

function __result(data) {
  return __jsonStringify({ success: true, data: data });
}

function __error(msg) {
  return __jsonStringify({ success: false, error: String(msg) });
}

function __withPixelUnits(fn) {
  var prev = app.preferences.rulerUnits;
  app.preferences.rulerUnits = Units.PIXELS;
  try {
    return fn();
  } finally {
    app.preferences.rulerUnits = prev;
  }
}

function __findDocument(nameOrIndex) {
  if (typeof nameOrIndex === "number") {
    if (nameOrIndex >= 0 && nameOrIndex < app.documents.length) {
      return app.documents[nameOrIndex];
    }
    return null;
  }
  for (var i = 0; i < app.documents.length; i++) {
    if (app.documents[i].name === nameOrIndex) {
      return app.documents[i];
    }
  }
  return null;
}

function __findLayer(nameOrId, parent) {
  if (!parent) {
    if (app.documents.length === 0) return null;
    parent = app.activeDocument;
  }
  var key = String(nameOrId);
  for (var i = 0; i < parent.layers.length; i++) {
    var layer = parent.layers[i];
    if (String(layer.id) === key || layer.name === key) {
      return layer;
    }
    if (layer.typename === "LayerSet") {
      var found = __findLayer(nameOrId, layer);
      if (found) return found;
    }
  }
  return null;
}

function __getLayerInfo(layer) {
  var bounds = null;
  try {
    bounds = [
      Number(layer.bounds[0].as("px")),
      Number(layer.bounds[1].as("px")),
      Number(layer.bounds[2].as("px")),
      Number(layer.bounds[3].as("px"))
    ];
  } catch (e) {}
  var info = {
    id: layer.id,
    name: layer.name,
    type: layer.typename,
    kind: layer.typename === "ArtLayer" ? String(layer.kind) : "LayerSet",
    visible: layer.visible,
    opacity: layer.opacity,
    blendMode: String(layer.blendMode),
    allLocked: layer.allLocked,
    boundsPx: bounds
  };
  if (layer.typename === "ArtLayer" && layer.kind === LayerKind.TEXT) {
    try {
      info.text = layer.textItem.contents;
    } catch (e) {}
  }
  if (layer.typename === "LayerSet") {
    var children = [];
    for (var i = 0; i < layer.layers.length; i++) {
      children.push(__getLayerInfo(layer.layers[i]));
    }
    info.children = children;
  }
  return info;
}

function __colorFromHex(hex) {
  var clean = String(hex).replace(/^#/, "");
  if (clean.length === 3) {
    clean = clean.charAt(0) + clean.charAt(0) + clean.charAt(1) + clean.charAt(1) + clean.charAt(2) + clean.charAt(2);
  }
  var num = parseInt(clean, 16);
  var c = new SolidColor();
  c.rgb.red = (num >> 16) & 255;
  c.rgb.green = (num >> 8) & 255;
  c.rgb.blue = num & 255;
  return c;
}

function __parseBlendMode(name) {
  var map = {
    NORMAL: BlendMode.NORMAL,
    MULTIPLY: BlendMode.MULTIPLY,
    SCREEN: BlendMode.SCREEN,
    OVERLAY: BlendMode.OVERLAY,
    SOFTLIGHT: BlendMode.SOFTLIGHT,
    HARDLIGHT: BlendMode.HARDLIGHT,
    DARKEN: BlendMode.DARKEN,
    LIGHTEN: BlendMode.LIGHTEN,
    COLORDODGE: BlendMode.COLORDODGE,
    COLORBURN: BlendMode.COLORBURN,
    DIFFERENCE: BlendMode.DIFFERENCE,
    EXCLUSION: BlendMode.EXCLUSION,
    HUE: BlendMode.HUE,
    SATURATION: BlendMode.SATURATION,
    COLOR: BlendMode.COLORBLEND,
    LUMINOSITY: BlendMode.LUMINOSITY
  };
  var key = String(name).toUpperCase().replace(/[^A-Z]/g, "");
  return map[key] || null;
}

// === End Photoshop MCP Bridge Helpers ===
`;

export function buildScript(code: string): string {
  return `${HELPERS}
(function() {
  try {
    ${code}
  } catch(e) {
    return __error(e.toString() + (e.line ? " (line " + e.line + ")" : ""));
  }
})();`;
}

export function escapeForExtendScript(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/'/g, "\\'")
    .replace(/\n/g, "\\n")
    .replace(/\r/g, "\\r")
    .replace(/\t/g, "\\t");
}

export const buildToolScript = buildScript;
