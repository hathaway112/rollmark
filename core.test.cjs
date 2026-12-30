const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readExif, exposure, layout, pixels, move, fit, ratios, LIMIT } = require("./core.js");

// A minimal JPEG segment with no actual photo or camera identifiers.
function fixture(le) {
  const data = new ArrayBuffer(128);
  const view = new DataView(data);
  const set16 = (at, v) => view.setUint16(at, v, le);
  const set32 = (at, v) => view.setUint32(at, v, le);
  const base = 12;
  view.setUint32(0, 0xffd8ffe1);
  view.setUint16(4, 124);
  view.setUint32(6, 0x45786966);
  set16(base, le ? 0x4949 : 0x4d4d);
  set16(base + 2, 42);
  set32(base + 4, 8);
  function tag(at, id, type, value) {
    set16(at, id);
    set16(at + 2, type);
    set32(at + 4, 1);
    (type === 3 ? set16 : set32)(at + 8, value);
  }
  set16(20, 1);
  tag(22, 0x8769, 4, 26);
  set16(38, 4);
  tag(40, 0x829a, 5, 80);
  tag(52, 0x829d, 5, 88);
  tag(64, 0x8827, 3, 400);
  tag(76, 0x920a, 5, 96);
  [1, 250, 28, 10, 500, 10].forEach((n, i) => set32(92 + 4 * i, n));
  return data;
}

for (const le of [true, false]) {
  test("JPEG exposure, TIFF " + (le ? "little endian" : "big endian"), () => {
    const meta = readExif(fixture(le));
    assert.deepEqual(meta, { time: 1 / 250, aperture: 2.8, iso: 400, focal: 50 });
    assert.equal(exposure(meta), "50mm  f/2.8  1/250  ISO 400");
  });
}

test("skip a non-Exif APP segment and stop at scan data", () => {
  const original = new Uint8Array(fixture(true));
  const extended = new Uint8Array(134);
  extended.set([255, 216, 255, 224, 0, 4, 1, 2]);
  extended.set(original.subarray(2), 8);
  assert.equal(readExif(extended.buffer).iso, 400);
  extended[3] = 0xda;
  assert.deepEqual(readExif(extended.buffer), {});
});

test("out-of-bounds pointers and invalid denominators do not leak through", () => {
  const data = fixture(true);
  const d = new DataView(data);
  d.setUint32(96, 0, true);
  d.setUint32(60, 0xffffffff, true);
  assert.deepEqual(readExif(data), { iso: 400, focal: 50 });
  d.setUint32(30, 0xffffffff, true);
  assert.deepEqual(readExif(data), {});
  assert.equal(exposure({}), "");
});

test("truncated and malformed inputs cannot overrun the segment", () => {
  const data = fixture(false);
  for (let i = 0; i < data.byteLength; i++) {
    assert.deepEqual(readExif(data.slice(0, i)), {});
    for (const byte of [0, 1, 254, 255]) {
      const copy = data.slice();
      new Uint8Array(copy)[i] = byte;
      assert.doesNotThrow(() => readExif(copy));
    }
  }
});

test("all roll sizes, ratios and column counts fit within paper and export limits", () => {
  for (const ratio of Object.keys(ratios)) {
    for (let columns = 1; columns <= 6; columns++) {
      for (let count = 1; count <= LIMIT; count++) {
        for (const gap of [0, 20, 48]) {
          const plan = layout(count, { ratio, columns, gap, footer: true, title: "Test" });
          assert.equal(plan.cells.length, count);
          for (const [i, cell] of plan.cells.entries()) {
            assert.ok(cell.x + cell.width <= plan.width - 47.99);
            assert.ok(cell.y + cell.height <= plan.height - 75);
            assert.ok(Math.abs(cell.width / cell.height - ratios[ratio]) < 1e-8);
            if (i >= columns) assert.ok(cell.y >= plan.cells[i - columns].y + cell.height);
          }
          const out = pixels(plan, 4800);
          assert.ok(out.width <= 4800 && out.height <= 8192 && out.width * out.height <= 16000000);
        }
      }
    }
  }
});

test("one frame uses full width, hidden captions and footer reclaim space", () => {
  const settings = { ratio: "square", columns: 6, labels: "none", gap: 20, footer: false };
  const plan = layout(1, settings);
  assert.equal(plan.width, plan.height);
  assert.equal(plan.cells[0].width, 1104);
  assert.deepEqual(pixels(plan, 1600), { width: 1600, height: 1600 });
});

test("reordering is stable even when moving to the last position", () => {
  const frames = ["a", "b", "c"];
  move(frames, 0, 2);
  move(frames, 2, 3);
  move(frames, -1, 0);
  assert.deepEqual(frames, ["b", "c", "a"]);
});

test("letterbox and pan directions preserve aspect ratio", () => {
  assert.deepEqual(fit(600, 400, 300, 300, "contain"), [0, 50, 300, 200]);
  assert.deepEqual(fit(600, 400, 300, 300, "cover", 1), [-150, 0, 450, 300]);
  assert.deepEqual(fit(400, 600, 300, 300, "cover", 0.5, 1), [0, -150, 300, 450]);
});
