(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.FjordAstrolabe = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const WIDTH = 960;
  const HEIGHT = 540;
  const STEP = 1 / 60;
  const TAU = Math.PI * 2;
  const COLORS = {
    navy: "#142635",
    ink: "#101d28",
    slate: "#5d7180",
    ice: "#dce9ec",
    pale: "#edf3f2",
    signal: "#e86535",
    water: "#193849",
    muted: "#8ca3ad"
  };

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const lerp = (a, b, t) => a + (b - a) * t;
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const angleDelta = (a, b) => ((a - b + 540) % 360) - 180;
  const formatTime = seconds => {
    const safe = Math.max(0, Math.ceil(seconds));
    return String(Math.floor(safe / 60)).padStart(2, "0") + ":" + String(safe % 60).padStart(2, "0");
  };

  return { WIDTH, HEIGHT, STEP, TAU, COLORS, clamp, lerp, distance, angleDelta, formatTime };
});
