// Shared by the offline UI and the Node test suite.
const Rollmark = (() => {
  "use strict";
  const LIMIT = 36;
  const ratios = { landscape: 1.5, classic: 4 / 3, square: 1, portrait: 4 / 5 };
  const themes = {
    paper: ["#f7f5ee", "#211f1c", "#5b5952", "#c54a1b", "#c4c1b7"],
    noir: ["#1d1d1d", "#faf7ee", "#c4c1b9", "#ff8b4c", "#555450"],
    mist: ["#dae5e3", "#173535", "#3c605e", "#076f69", "#9db5b1"]
  };
  const pad = n => String(n).padStart(2, "0");

  // Work in 1200-unit paper coordinates, scaling only at the canvas boundary.
  function layout(count, settings) {
    const cols = Math.max(1, Math.min(count, settings.columns));
    const gap = settings.gap;
    const width = (1104 - (cols - 1) * gap) / cols;
    const height = width / ratios[settings.ratio];
    const label = settings.labels === "none" ? 0 : 31;
    const top = settings.title || settings.note ? 142 : 48;
    const cells = Array.from({ length: count }, (_, i) => ({
      x: 48 + (i % cols) * (width + gap),
      y: top + Math.floor(i / cols) * (height + gap + label),
      width, height
    }));
    const last = cells.at(-1);
    return { width: 1200, height: Math.ceil((last ? last.y + height + label : top) + (settings.footer ? 75 : 48)), cells };
  }

  // Keep tall sheets within conservative canvas limits, reporting actual dimensions.
  function pixels(layout, requested, maxEdge = 8192, maxArea = 16000000) {
    const aspect = layout.height / layout.width;
    const width = Math.max(1, Math.floor(Math.min(requested, maxEdge,
      maxEdge / aspect, Math.sqrt(maxArea / aspect))));
    return { width, height: Math.max(1, Math.floor(width * aspect)) };
  }

  function fit(sw, sh, w, h, mode, x = 0.5, y = 0.5) {
    const scale = (mode === "cover" ? Math.max : Math.min)(w / sw, h / sh);
    return [(w - sw * scale) * x, (h - sh * scale) * y, sw * scale, sh * scale];
  }

  function move(items, from, to) {
    if (from === to || !items[from] || !items[to]) return;
    items.splice(to, 0, items.splice(from, 1)[0]);
  }

  // Read only the four exposure fields in JPEG APP1/Exif. Every TIFF pointer
  // must stay inside its APP1 segment, including indirect rational numbers.
  function readExif(buffer) {
    const d = new DataView(buffer);
    const size = d.byteLength;
    if (size < 4 || d.getUint16(0) !== 0xffd8) return {};
    let p = 2;
    while (p + 4 <= size && d.getUint8(p) === 255) {
      while (p < size && d.getUint8(p) === 255) p++;
      if (p + 3 > size) break;
      const marker = d.getUint8(p++);
      if (marker === 0xda || marker === 0xd9) break;
      const length = d.getUint16(p);
      const end = p + length;
      if (length < 2 || end > size) break;
      if (marker === 0xe1 && length >= 16 && d.getUint32(p + 2) === 0x45786966
          && d.getUint16(p + 6) === 0) {
        const t = p + 8;
        const order = d.getUint16(t);
        if (order !== 0x4949 && order !== 0x4d4d) return {};
        const le = order === 0x4949;
        const u16 = off => d.getUint16(off, le);
        const u32 = off => d.getUint32(off, le);
        if (u16(t + 2) !== 42) return {};
        const result = {};
        function directory(offset, root) {
          const at = t + offset;
          if (offset < 8 || at + 2 > end) return;
          const count = u16(at);
          if (at + 2 + count * 12 > end) return;
          for (let i = 0; i < count; i++) {
            const pos = at + 2 + i * 12;
            const tag = u16(pos), type = u16(pos + 2);
            if (u32(pos + 4) !== 1) continue;
            const raw = u32(pos + 8);
            if (root) {
              if (tag === 0x8769 && type === 4) return directory(raw, false);
              continue;
            }
            if (tag === 0x8827 && type === 3) result.iso = u16(pos + 8);
            const name = { 33434: "time", 33437: "aperture", 37386: "focal" }[tag];
            if (name && type === 5 && raw >= 8 && t + raw + 8 <= end) {
              const denominator = u32(t + raw + 4);
              if (denominator) result[name] = u32(t + raw) / denominator;
            }
          }
        }
        directory(u32(t + 4), true);
        return result;
      }
      p = end;
    }
    return {};
  }

  function exposure({ focal, aperture, time, iso }) {
    return [
      focal && Math.round(focal * 10) / 10 + "mm",
      aperture && "f/" + Math.round(aperture * 10) / 10,
      time && (time < 0.5 ? "1/" + Math.round(1 / time) : +time.toFixed(2) + "s"),
      iso && "ISO " + iso
    ].filter(Boolean).join("  ");
  }

  return { LIMIT, themes, ratios, pad, layout, pixels, fit, move, readExif, exposure };
})();
if (typeof module !== "undefined") module.exports = Rollmark;
