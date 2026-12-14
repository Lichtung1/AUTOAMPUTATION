/* Shared look for the panels: cast clinic plates, one green phosphor screen, beige keys.
   Every panel is drawn at 1 canvas pixel = 1 fat screen pixel (main.js scales it up by whole steps).
   A panel is { title, w, h, draw(g, t), tap(x, y), key(k) }. key() gets keyboard keys while it is open. */
(function () {
  const plates = {};
  // 3 x 5 block glyphs: each row is a 3-bit number. Reads at any size and needs no font.
  const GLYPH = { 0: "75557", 1: "22222", 2: "71747", 3: "71717", 4: "55711", 5: "74717", 6: "74757", 7: "71111", 8: "75757", 9: "75717", C: "74447", "-": "00700", N: "75555", O: "75557", ".": "00002" };
  const P = (window.PANEL = {
    ink: "#fff4dc", dim: "#7e998f", steel: "#cfc3ab", green: "#6dffb0", greenDim: "#1b5a3c", red: "#ff4a2a",

    // the plate: dark steel with a little grain, a bevel, a recessed line and four bolts. Drawn once per size.
    plate(g, w, h) {
      const key = w + "x" + h;
      if (!plates[key]) {
        const c = document.createElement("canvas"); c.width = w; c.height = h;
        const q = c.getContext("2d"); let s = w * 131 + h;
        const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
        q.fillStyle = "#10151d"; q.fillRect(0, 0, w, h);
        for (let k = 0; k < w * h * 0.16; k++) { q.fillStyle = r() < 0.55 ? "rgba(0,0,0,0.22)" : "rgba(150,170,205,0.06)"; q.fillRect((r() * w) | 0, (r() * h) | 0, 1, 1); }
        for (let k = 0; k < h / 5; k++) { q.fillStyle = "rgba(150,170,205,0.03)"; q.fillRect(0, (r() * h) | 0, w, 1); }       // brushed
        for (let k = 0; k < 5; k++) { const x = (r() * w) | 0, y = (r() * h) | 0; q.fillStyle = "rgba(0,0,0,0.25)"; for (let d = 0; d < 6 + r() * 14; d++) q.fillRect(x + d, y + ((d * 0.3) | 0), 1, 1); }   // scratches
        q.fillStyle = "#04060a"; q.fillRect(0, 0, w, 1); q.fillRect(0, 0, 1, h); q.fillRect(0, h - 1, w, 1); q.fillRect(w - 1, 0, 1, h);
        q.fillStyle = "#2b3546"; q.fillRect(1, 1, w - 2, 1); q.fillRect(1, 1, 1, h - 2);
        q.fillStyle = "#06080c"; q.fillRect(1, h - 2, w - 2, 1); q.fillRect(w - 2, 1, 1, h - 2);
        q.fillStyle = "#05070a"; q.fillRect(5, 5, w - 10, 1); q.fillRect(5, 5, 1, h - 10);
        q.fillStyle = "#243e39"; q.fillRect(5, h - 6, w - 10, 1); q.fillRect(w - 6, 5, 1, h - 10);
        [[8, 8], [w - 13, 8], [8, h - 13], [w - 13, h - 13]].forEach(([x, y]) => P.bolt(q, x, y));
        plates[key] = c;
      }
      g.drawImage(plates[key], 0, 0);
    },
    bolt(g, x, y) {
      g.fillStyle = "#05070a"; g.fillRect(x, y + 1, 5, 4); g.fillRect(x + 1, y, 3, 6);
      g.fillStyle = "#465164"; g.fillRect(x + 1, y + 1, 3, 3); g.fillStyle = "#6b778c"; g.fillRect(x + 1, y + 1, 2, 1);
      g.fillStyle = "#0a0d12"; g.fillRect(x + 1, y + 2, 3, 1);
    },
    frame(g, w, h, caption) { P.plate(g, w, h); if (caption) P.label(g, caption, w / 2, 15, { align: "center" }); },
    label(g, s, x, y, o) { return PX.text(g, s, x, y, Object.assign({ font: PX.LABEL, size: 10, color: P.dim }, o || {})); },
    // block glyphs; px = size of one block. Returns the width drawn.
    glyphs(g, str, x, y, px, color) {
      g.fillStyle = color;
      [...String(str)].forEach((ch, n) => { const rows = GLYPH[ch]; if (rows) [...rows].forEach((row, j) => { for (let i = 0; i < 3; i++) if (+row & (4 >> i)) g.fillRect(x + n * px * 4 + i * px, y + j * px, px, px); }); });
      return String(str).length * px * 4 - px;
    },
    // a recessed window. kind "screen" = green phosphor, anything else = a dark instrument well
    well(g, x, y, w, h, kind) {
      g.fillStyle = "#020304"; g.fillRect(x - 2, y - 2, w + 4, h + 4);
      g.fillStyle = "#2b3546"; g.fillRect(x - 2, y + h + 1, w + 4, 1); g.fillRect(x + w + 1, y - 2, 1, h + 4);
      if (kind === "screen") {
        const gr = g.createRadialGradient(x + w / 2, y + h / 2, 2, x + w / 2, y + h / 2, Math.max(w, h) * 0.65);
        gr.addColorStop(0, "#0b3320"); gr.addColorStop(1, "#020b07"); g.fillStyle = gr;
      } else g.fillStyle = "#070a0f";
      g.fillRect(x, y, w, h);
    },
    // over a screen once its picture is drawn: scan lines, a soft reflection, dark corners
    glass(g, x, y, w, h) {
      g.fillStyle = "rgba(0,0,0,0.3)"; for (let j = y + 1; j < y + h; j += 2) g.fillRect(x, j, w, 1);
      g.fillStyle = "rgba(190,255,225,0.05)"; for (let j = 0; j < Math.min(h, 14); j++) g.fillRect(x + 3 + j, y + 2 + j, Math.max(0, w * 0.35 - j * 2), 1);
      g.fillStyle = "#020304"; [[x, y], [x + w - 1, y], [x, y + h - 1], [x + w - 1, y + h - 1]].forEach(([a, b]) => g.fillRect(a, b, 1, 1));
    },
    // a keycap, standing proud of the plate; pressed, it sinks and its edge lights green
    key(g, x, y, w, h, down) {
      g.fillStyle = "#04060a"; g.fillRect(x - 1, y - 1, w + 2, h + 3);
      if (down) {
        g.fillStyle = "#1a212c"; g.fillRect(x, y + 2, w, h);
        g.fillStyle = P.greenDim; g.fillRect(x, y + h + 1, w, 1);
        return 2;
      }
      g.fillStyle = "#2a3341"; g.fillRect(x, y, w, h);
      g.fillStyle = "#465164"; g.fillRect(x, y, w, 1); g.fillStyle = "#394354"; g.fillRect(x, y + 1, 1, h - 1);
      g.fillStyle = "#1b222d"; g.fillRect(x + w - 1, y + 1, 1, h - 1); g.fillRect(x, y + h - 2, w, 2);
      g.fillStyle = "#11161e"; g.fillRect(x, y + h, w, 2);
      return 0;
    },
    button(g, x, y, w, h, down) { return P.key(g, x, y, w, h, down); },
    led(g, x, y, on, color) {
      g.fillStyle = "#020304"; g.fillRect(x - 1, y - 1, 7, 6);
      g.fillStyle = on ? color || P.green : "#18202a"; g.fillRect(x, y, 5, 4);
      if (on) { g.fillStyle = "rgba(255,255,255,0.55)"; g.fillRect(x + 1, y + 1, 2, 1); }
    },
    // the mark: an inverted cross
    cross(g, x, y, s, color, tail = s) { g.fillStyle = color; g.fillRect(x + s, y, s, s * 4 + tail); g.fillRect(x, y + s * 3, s * 3, s); },
    // air slots, for the bottom of a plate
    vents(g, x, y, n) { for (let i = 0; i < n; i++) { g.fillStyle = "#04060a"; g.fillRect(x + i * 5, y, 3, 8); g.fillStyle = "#243e39"; g.fillRect(x + i * 5 + 3, y, 1, 8); } },
  });
})();
