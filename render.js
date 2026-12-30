"use strict";
const Painter = (() => {
  const { layout, themes, fit, pad, exposure } = Rollmark;
  const mono = 'Menlo, Consolas, "Liberation Mono", monospace';
  const serif = 'Georgia, "Times New Roman", serif';

  function caption(ctx, text, x, y, max, font, color, align = "left") {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    const chars = Array.from(text);
    const overflow = () => ctx.measureText(text).width > max;
    if (overflow()) {
      do {
        chars.pop();
        text = chars.join("") + "…";
      } while (chars.length && overflow());
    }
    ctx.fillText(text, x, y);
  }

  function drawPhoto(ctx, image, frame, cell, mode) {
    const { x, y, width, height } = cell;
    const [sx, sy, sw, sh] = frame.source || [0, 0, image.width, image.height];
    const odd = frame.turn % 2;
    const [dx, dy, dw, dh] = fit(odd ? sh : sw, odd ? sw : sh, width, height,
      mode, mode === "cover" ? frame.x : 0.5, mode === "cover" ? frame.y : 0.5);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, width, height);
    ctx.clip();
    ctx.translate(x + dx + dw / 2, y + dy + dh / 2);
    ctx.rotate(frame.turn * Math.PI / 2);
    const w = odd ? dh : dw, h = odd ? dw : dh;
    ctx.drawImage(image, sx, sy, sw, sh, -w / 2, -h / 2, w, h);
    ctx.restore();
  }

  // Both preview and export use this exact scene. Draw frames on demand so
  // export needs only one full-size image in memory at a time.
  function page(canvas, items, settings, size) {
    const { width, height, cells } = layout(items.length, settings);
    const [paper, ink, muted, accent, rule] = themes[settings.theme];
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext("2d");
    ctx.scale(size.width / width, size.height / height);
    ctx.imageSmoothingQuality = "high";
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, width, height);

    if (settings.title || settings.note) {
      const { title, note } = settings;
      if (title) caption(ctx, title, 46, note ? 61 : 74, 780, "italic 62px " + serif, ink);
      if (note) caption(ctx, note, 49, title ? 109 : 77, 790, "18px " + mono, muted);
      // A purely decorative, fixed stripe pattern. No image data is encoded.
      let pos = 977;
      ctx.fillStyle = ink;
      for (const line of [3,2,5,1,2,2,4,6,1,3,5,1,3,1,6,3,1,5,2,2,6,3,2,4,1,5,2,1,4,5]) {
        ctx.fillRect(pos, 44, line, 39);
        pos += line + 3;
      }
      caption(ctx, "CONTACT SHEET", 1152, 106, 220, "bold 20px " + mono, ink, "right");
    }

    if (settings.footer) {
      const lineY = height - 57;
      ctx.fillStyle = rule;
      ctx.fillRect(48, lineY, 1104, 1);
      caption(ctx, "R O L L M A R K", 48, height - 30, 340, "bold 16px " + mono, ink);
      const count = pad(items.length) + (items.length === 1 ? " FRAME" : " FRAMES");
      caption(ctx, count, 1152, height - 30, 240, "17px " + mono, ink, "right");
      ctx.fillStyle = accent;
      for (let i = 0; i < 3; i++) ctx.fillRect(584 + 12 * i, height - 36, 8, 12);
    }

    return (i, image) => {
      const frame = items[i], cell = cells[i];
      drawPhoto(ctx, image, frame, cell, settings.fit);
      if (settings.labels === "none") return;
      const y = cell.y + cell.height + 17;
      const fontSize = Math.min(16, Math.max(12, cell.width / 20));
      caption(ctx, pad(i + 1), cell.x, y, 28, "bold 18px " + mono, accent);
      const value = settings.labels === "exif" ? exposure(frame.meta)
        : settings.labels === "file" ? frame.name : "";
      if (value) caption(ctx, value, cell.x + cell.width, y, cell.width - 35,
        fontSize + "px " + mono, muted, "right");
    };
  }
  return { drawPhoto, page };
})();
