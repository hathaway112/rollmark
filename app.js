"use strict";
(() => {
  const $ = id => document.getElementById(id);
  const all = selector => document.querySelectorAll(selector);
  const { pad, LIMIT, layout, pixels, exposure, ratios, themes, move, readExif } = Rollmark;
  const text = {
    studio: ["Contact Sheet Studio", "摄影接触印样"],
    add: ["Add photos", "添加照片"], export: ["Export", "导出"],
    demo: ["Sample roll", "示例胶卷"], local: ["My roll", "我的胶卷"],
    preview: ["Contact sheet preview", "接触印样预览"], zoom: ["Enlarge preview", "放大预览"],
    frames: ["Frames", "底片"], frame: ["Frame", "底片"],
    hint: ["Drag to reorder · Click to edit", "拖动排序 · 点击调整"],
    undo: ["Undo last frame change", "撤销上次底片操作"], clear: ["Clear roll", "清空胶卷"],
    settings: ["Sheet settings", "印样设置"], reset: ["Reset layout", "重置版式"],
    title: ["Title", "标题"], note: ["Subtitle", "副标题"], theme: ["Paper", "相纸"],
    paper: ["Ivory", "象牙白"], noir: ["Noir", "暗房黑"], mist: ["Mist", "雾青"],
    columns: ["Columns", "列数"], plus: ["More columns", "增加列数"], minus: ["Fewer columns", "减少列数"],
    ratio: ["Aspect ratio", "画幅比例"], fit: ["Image fit", "照片适配"], cover: ["Fill", "裁切填满"],
    contain: ["Fit inside", "完整显示"], labels: ["Caption", "照片标签"], exif: ["Exposure", "拍摄参数"],
    file: ["Filename", "文件名"], number: ["Number", "仅序号"], none: ["None", "无"],
    footer: ["Rollmark footer", "显示 Rollmark 页脚"],
    gap: ["Spacing", "间距"], privacy: ["Your photos stay on this device.", "照片仅在本机处理，不会上传。"],
    close: ["Close", "关闭"], left: ["Move earlier", "前移一位"], right: ["Move later", "后移一位"],
    focusX: ["Horizontal crop", "水平取景"], focusY: ["Vertical crop", "垂直取景"],
    rotate: ["Rotate clockwise", "顺时针旋转"], remove: ["Remove frame", "移除此张"], done: ["Done", "完成"],
    exportSheet: ["Export sheet", "导出印样"], format: ["Format", "图片格式"], width: ["Target width (px)", "目标宽度 (px)"],
    limit: ["Width reduced to fit the canvas limit. Use more columns for larger frames.", "为适应画布上限已缩小宽度，增加列数可导出更大的照片。"],
    download: ["Download image", "下载图片"], confirm: ["Clear this roll?", "清空当前胶卷？"],
    originals: ["Original files will stay untouched.", "只清空当前排版，原始照片不会改变。"],
    cancel: ["Cancel", "取消"], drop: ["Drop photos here", "松开以导入照片"],
    importing: ["Adding photos", "正在导入"], rendering: ["Rendering", "正在绘制"],
    skipped: ["Skipped unreadable or unsupported files", "已跳过无法读取或不支持的文件"],
    full: ["36 frames maximum. Extra files skipped.", "每卷最多 36 张，已跳过多余文件。"],
    error: ["Export failed. Try a smaller width or fewer photos.", "导出失败，请减小宽度或减少照片数量。"],
    sampleError: ["Sample unavailable. Add your own photos to start.", "示例加载失败，可直接添加照片。"],
    sampleData: ["Sample settings", "示例参数"], language: ["中文", "EN"],
    untitled: ["Untitled roll", "未命名胶卷"], noData: ["No exposure data", "没有可用的拍摄参数"]
  };
  const icons = {
    globe: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2c-5 5-5 15 0 20 5-5 5-15 0-20",
    plus: "M5 12h14M12 5v14", minus: "M5 12h14", close: "M6 6l12 12M18 6 6 18",
    download: "M12 3v12M7 10l5 5 5-5M4 15v5h16v-5",
    zoom: "M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0M15 15l6 6M7 10h6M10 7v6",
    undo: "M9 4 4 9l5 5M4 9h10a6 6 0 0 1 0 12h-3",
    trash: "M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7",
    reset: "M3 4v6h6M3 10a9 9 0 1 1 2 8",
    shield: "M12 2 4 5v6q0 7 8 11 8-4 8-11V5zM8 12l3 3 5-6",
    left: "M20 12H4l7-7M4 12l7 7", right: "M4 12h16l-7-7M20 12l-7 7",
    rotate: "M21 4v6h-6M21 10a9 9 0 1 0-2 8"
  };
  function icon(name) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + icons[name] + '"/></svg>';
  }
  all("[data-icon]").forEach(el => el.innerHTML = icon(el.dataset.icon));

  let lang = navigator.language.startsWith("zh") ? 1 : 0;
  const t = key => text[key][lang];
  const defaults = { theme: "paper", columns: 3, ratio: "classic", fit: "cover", labels: "exif", gap: 20, footer: true };
  const sampleTitle = "Summer Tide";
  const sampleNote = "PACIFIC COAST  /  JUL 2026";
  const settings = { ...defaults, title: sampleTitle, note: sampleNote };
  let frames = [], previous, sample = true, busy = false, current, toastTimer, dragged;
  const copy = () => frames.map(f => ({ ...f }));
  // One undo step keeps a bounded number of preview images alive.
  function remember() {
    previous = { frames: copy(), sample, title: settings.title, note: settings.note };
  }
  function notify(message, sticky = false) {
    clearTimeout(toastTimer);
    $("toast").textContent = message;
    $("toast").hidden = !message;
    if (!sticky) toastTimer = setTimeout(() => $("toast").hidden = true, 4300);
  }
  function translate() {
    document.documentElement.lang = lang ? "zh-CN" : "en";
    document.title = "Rollmark · " + t("studio");
    all("[data-t]").forEach(el => el.textContent = t(el.dataset.t));
    all("[data-label]").forEach(el => {
      el.title = t(el.dataset.label);
      el.setAttribute("aria-label", el.title);
    });
    $("language").querySelector("span").textContent = t("language");
    $("title").placeholder = t("title");
    $("note").placeholder = t("note");
    refresh();
  }
  $("language").onclick = () => { lang = 1 - lang; translate(); };

  function paint() {
    $("columns").value = settings.columns;
    $("minus").disabled = settings.columns <= 1;
    $("plus").disabled = settings.columns >= 6;
    $("gapValue").value = settings.gap;
    const sheet = $("sheet");
    sheet.hidden = !frames.length;
    $("empty").hidden = !!frames.length;
    $("dimensions").textContent = "";
    if (!frames.length) return;
    const plan = layout(frames.length, settings);
    const size = pixels(plan, 2200, 4096, 6000000);
    const draw = Painter.page(sheet, frames, settings, size);
    frames.forEach((frame, i) => draw(i, frame.preview));
    const output = pixels(plan, Number($("width").value));
    $("dimensions").textContent = output.width + " × " + output.height + " px";
  }

  function thumbnail(frame, i) {
    const el = document.createElement("button");
    el.className = "thumb";
    el.draggable = true;
    el.title = pad(i + 1) + " · " + frame.name;
    el.setAttribute("aria-label", el.title);
    const canvas = document.createElement("canvas");
    canvas.width = 170;
    canvas.height = 124;
    Painter.drawPhoto(canvas.getContext("2d"), frame.preview, frame, { x: 0, y: 0, width: 170, height: 124 }, "cover");
    const label = document.createElement("b");
    label.textContent = pad(i + 1);
    el.append(canvas, label);
    el.onclick = () => edit(frame);
    el.ondragstart = event => {
      dragged = i;
      event.dataTransfer.setData("text/plain", String(i));
      event.dataTransfer.effectAllowed = "move";
    };
    el.ondragend = () => { dragged = undefined; };
    el.ondragover = event => {
      if (dragged === undefined) return;
      event.preventDefault();
      el.classList.add("over");
    };
    el.ondragleave = () => el.classList.remove("over");
    el.ondrop = event => {
      el.classList.remove("over");
      if (dragged === undefined) return;
      event.preventDefault();
      if (dragged !== i) {
        remember();
        move(frames, dragged, i);
        refresh();
      }
      dragged = undefined;
    };
    return el;
  }

  function refresh() {
    $("title").value = settings.title;
    $("note").value = settings.note;
    for (const id of ["fit", "ratio", "labels", "gap"]) $(id).value = settings[id];
    $("footer").checked = settings.footer;
    all("[name=theme]").forEach(input => input.checked = settings.theme === input.value);
    $("mode").textContent = t(sample ? "demo" : "local");
    $("mode").classList.toggle("local", !sample);
    $("count").textContent = pad(frames.length);
    $("undo").disabled = !previous;
    for (const id of ["save", "expand", "clear"]) $(id).disabled = !frames.length;
    const add = document.createElement("button");
    add.id = "append";
    add.title = t("add");
    add.setAttribute("aria-label", t("add"));
    add.innerHTML = icon("plus");
    add.onclick = choose;
    add.hidden = frames.length === LIMIT;
    $("frames").replaceChildren(...frames.map(thumbnail), add);
    paint();
  }

  for (const id of ["title", "note", "fit", "ratio", "labels", "gap"]) {
    $(id).oninput = event => {
      settings[id] = id === "gap" ? +event.target.value : event.target.value;
      paint();
    };
  }
  all("[name=theme]").forEach(input => input.onchange = () => {
    settings.theme = input.value;
    paint();
  });
  $("footer").onchange = event => { settings.footer = event.target.checked; paint(); };
  $("minus").onclick = () => { settings.columns--; paint(); };
  $("plus").onclick = () => { settings.columns++; paint(); };
  $("reset").onclick = () => { Object.assign(settings, defaults); refresh(); };
  $("undo").onclick = () => {
    frames = previous.frames;
    if (previous.sample !== sample || !settings.title && !settings.note) {
      settings.title = previous.title;
      settings.note = previous.note;
    }
    sample = previous.sample;
    previous = null;
    refresh();
  };
  $("clear").onclick = () => $("confirm").showModal();
  $("newRoll").onclick = () => {
    remember();
    frames = [];
    sample = false;
    settings.title = settings.note = "";
    $("confirm").close();
    refresh();
  };
  all("[data-close]").forEach(el => el.onclick = () => el.closest("dialog").close());

  $("expand").onclick = $("sheet").onclick = () => {
    $("full").append($("sheet"));
    $("viewer").showModal();
    $("viewer").scrollTop = $("viewer").scrollLeft = 0;
  };
  $("viewer").onclose = () => $("stage").prepend($("sheet"));
  $("viewer").onclick = () => $("viewer").close();

  function showFrame() {
    const i = frames.indexOf(current);
    $("editHeading").textContent = t("frame") + " " + pad(i + 1);
    $("left").disabled = !i;
    $("right").disabled = i === frames.length - 1;
    $("filename").textContent = current.name;
    $("metadata").textContent = (sample ? t("sampleData") + " · " : "") + (exposure(current.meta) || t("noData"));
    const canvas = $("single");
    canvas.width = 800;
    canvas.height = Math.round(800 / ratios[settings.ratio]);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = themes[settings.theme][0];
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    Painter.drawPhoto(ctx, current.preview, current, { x: 0, y: 0, width: canvas.width, height: canvas.height }, settings.fit);
    const ratio = current.source ? current.source[2] / current.source[3] : current.preview.width / current.preview.height;
    const relative = (current.turn % 2 ? 1 / ratio : ratio) / ratios[settings.ratio];
    $("focusX").parentNode.hidden = settings.fit === "contain" || relative <= 1.001;
    $("focusY").parentNode.hidden = settings.fit === "contain" || relative >= 0.999;
    $("focusX").value = current.x * 100;
    $("focusY").value = current.y * 100;
  }
  let edited;
  function edit(frame) {
    current = frame;
    edited = false;
    showFrame();
    $("editor").showModal();
  }
  function trackEdit() {
    if (!edited) remember();
    edited = true;
  }
  for (const axis of ["x", "y"]) {
    $("focus" + axis.toUpperCase()).oninput = event => {
      trackEdit();
      current[axis] = event.target.value / 100;
      showFrame();
    };
  }
  function shift(delta) {
    trackEdit();
    const i = frames.indexOf(current);
    move(frames, i, i + delta);
    showFrame();
  }
  $("left").onclick = () => shift(-1);
  $("right").onclick = () => shift(1);
  $("rotate").onclick = () => {
    trackEdit();
    current.turn = (current.turn + 1) % 4;
    [current.x, current.y] = [1 - current.y, current.x];
    showFrame();
  };
  $("remove").onclick = () => {
    trackEdit();
    frames.splice(frames.indexOf(current), 1);
    $("editor").close();
  };
  $("editor").onclose = () => {
    current = null;
    if (edited) refresh();
  };

  async function withImage(file, draw) {
    if (typeof createImageBitmap === "function") {
      let image;
      try { image = await createImageBitmap(file); } catch { /* Try native image decoding below. */ }
      if (image) {
        try { return draw(image); } finally { image.close(); }
      }
    }
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return draw(img);
    } finally { URL.revokeObjectURL(url); }
  }

  function frameData(name, preview, meta) {
    return { name, preview, meta, turn: 0, x: 0.5, y: 0.5 };
  }
  async function readFrame(file) {
    // Check the actual signature, not the extension or the picker MIME type.
    const buffer = await file.slice(0, 512 * 1024).arrayBuffer();
    const d = new DataView(buffer);
    if (d.byteLength < 12) return null;
    const jpg = d.getUint16(0) === 0xffd8;
    const png = d.getUint32(0) === 0x89504e47 && d.getUint32(4) === 0x0d0a1a0a;
    const webp = d.getUint32(0) === 0x52494646 && d.getUint32(8) === 0x57454250;
    if (!jpg && !png && !webp) return null;
    const meta = jpg ? readExif(buffer) : {};
    return withImage(file, image => {
      const preview = document.createElement("canvas");
      const scale = Math.min(1, 768 / Math.max(image.width, image.height));
      preview.width = Math.max(1, Math.round(image.width * scale));
      preview.height = Math.max(1, Math.round(image.height * scale));
      preview.getContext("2d").drawImage(image, 0, 0, preview.width, preview.height);
      return { ...frameData(file.name, preview, meta), file };
    });
  }
  function lock(value) {
    busy = value;
    document.querySelector("main").inert = value;
    document.querySelector("header").inert = value;
  }
  async function addPhotos(files) {
    if (busy || !files.length || document.querySelector("dialog[open]")) return;
    lock(true);
    const added = [];
    const room = sample ? LIMIT : LIMIT - frames.length;
    let failed = 0, overflow = false;
    try {
      for (const file of files) {
        if (added.length >= room) { overflow = true; break; }
        notify(t("importing") + " · " + (added.length + failed + 1) + " / " + files.length, true);
        const frame = await readFrame(file).catch(() => null);
        if (frame) added.push(frame);
        else failed++;
      }
      if (added.length) {
        remember();
        if (sample) {
          frames = [];
          sample = false;
          if (settings.title === sampleTitle) settings.title = t("untitled");
          if (settings.note === sampleNote) settings.note = "";
        }
        frames.push(...added);
        refresh();
        $("frames").scrollLeft = $("frames").scrollWidth;
      }
      notify([failed ? t("skipped") + " · " + failed : "", overflow ? t("full") : ""].filter(Boolean).join(" · "));
    } finally { lock(false); }
  }
  function choose() {
    if (frames.length >= LIMIT) return notify(t("full"));
    $("picker").click();
  }
  $("add").onclick = $("empty").onclick = choose;
  $("picker").onchange = event => {
    const files = Array.from(event.target.files);
    event.target.value = "";
    addPhotos(files);
  };
  let depth = 0;
  window.addEventListener("dragenter", event => {
    if (!event.dataTransfer.types.includes("Files")) return;
    depth++;
    if (!busy && !document.querySelector("dialog[open]")) $("drop").hidden = false;
  });
  window.addEventListener("dragover", event => {
    if (event.dataTransfer.types.includes("Files")) event.preventDefault();
  });
  window.addEventListener("dragleave", event => {
    if (!event.dataTransfer.types.includes("Files")) return;
    if (--depth <= 0) { depth = 0; $("drop").hidden = true; }
  });
  window.addEventListener("drop", event => {
    event.preventDefault();
    depth = 0;
    $("drop").hidden = true;
    addPhotos(Array.from(event.dataTransfer.files));
  });

  function outputSize() {
    const target = Number($("width").value);
    const size = pixels(layout(frames.length, settings), target);
    $("size").textContent = size.width + " × " + size.height + " px";
    $("capped").hidden = size.width === target;
    return size;
  }
  $("save").onclick = () => { outputSize(); $("exporter").showModal(); };
  $("width").onchange = () => { outputSize(); paint(); };
  $("exporter").oncancel = event => { if (busy) event.preventDefault(); };
  $("download").onclick = async () => {
    lock(true);
    const modal = $("exporter");
    const label = $("download").querySelector("span");
    const inputs = modal.querySelectorAll("select,button");
    inputs.forEach(el => el.disabled = true);
    const canvas = document.createElement("canvas");
    try {
      const format = $("format").value;
      const draw = Painter.page(canvas, frames, settings, outputSize());
      for (const [i, frame] of frames.entries()) {
        label.textContent = t("rendering") + " · " + (i + 1) + " / " + frames.length;
        if (frame.file) await withImage(frame.file, image => draw(i, image));
        else draw(i, frame.preview);
      }
      const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/" + format, 0.95));
      if (!blob) throw new Error("Encoding failed");
      const link = document.createElement("a");
      const url = URL.createObjectURL(blob);
      link.href = url;
      const name = settings.title.replace(/[\\/:*?"<>|]/g, "-").trim() || "sheet";
      link.download = "Rollmark-" + name + (format === "jpeg" ? ".jpg" : ".png");
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      modal.close();
    } catch {
      modal.close();
      notify(t("error"));
    } finally {
      canvas.width = canvas.height = 1;
      inputs.forEach(el => el.disabled = false);
      label.textContent = t("download");
      lock(false);
    }
  };

  async function start() {
    lock(true);
    translate();
    try {
      const atlas = new Image();
      atlas.src = sampleURL;
      await atlas.decode();
      const data = [
        ["Beacon", 35, 8, 500], ["Local train", 50, 2.8, 1000], ["Breakers", 85, 5.6, 1600],
        ["Downhill", 28, 8, 320], ["Parasol", 50, 4, 800], ["Afterglow", 85, 2.8, 250]
      ];
      const w = atlas.width / 3, h = atlas.height / 2;
      frames = data.map(([name, focal, aperture, speed], i) => ({
        ...frameData(name + ".jpg", atlas, { focal, aperture, time: 1 / speed, iso: i === 5 ? 400 : 100 }),
        y: [0, 0.5, 0.5, 0.4, 0, 0.63][i],
        source: [i % 3 * w + 3, Math.floor(i / 3) * h + 3, w - 6, h - 6]
      }));
    } catch {
      sample = false;
      settings.title = settings.note = "";
      notify(t("sampleError"));
    } finally {
      refresh();
      lock(false);
    }
  }
  start();
})();
