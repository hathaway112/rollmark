// Optional UI regression suite. Requires Playwright and Google Chrome.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const { resolve } = require("node:path");
const { chromium } = require("playwright");

const entry = pathToFileURL(resolve(process.env.ROLLMARK_HTML || "index.html")).href;

async function open(t, mobile = false) {
  const browser = await chromium.launch({ channel: "chrome" });
  t.after(() => browser.close());
  const page = await browser.newPage({
    offline: true,
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 940 },
    locale: mobile ? "zh-CN" : "en-US"
  });
  const errors = [];
  page.setDefaultTimeout(8000);
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", msg => { if (msg.type() === "error") errors.push(msg.text()); });
  page.on("request", request => { if (/^https?:/.test(request.url())) errors.push(request.url()); });
  t.after(() => assert.deepEqual(errors, []));
  await page.goto(entry);
  await page.waitForSelector(".thumb");
  return page;
}

async function download(page, format) {
  await page.click("#save");
  await page.selectOption("#format", format);
  const size = await page.textContent("#size");
  const [event] = await Promise.all([page.waitForEvent("download"), page.click("#download")]);
  const data = [];
  for await (const chunk of await event.createReadStream()) data.push(chunk);
  const file = Buffer.concat(data);
  assert.equal(file.readUInt16BE(), format === "jpeg" ? 0xffd8 : 0x8950);
  const measured = await page.evaluate(async str => {
    const img = new Image();
    img.src = str;
    await img.decode();
    return img.width + " × " + img.height + " px";
  }, "data:image/" + format + ";base64," + file.toString("base64"));
  assert.equal(measured, size);
  return { name: event.suggestedFilename(), mimeType: "image/" + format, buffer: file };
}

test("offline sample, frame editing, undo, drag ordering and JPEG export", async t => {
  const p = await open(t);
  assert.equal(await p.locator(".thumb").count(), 6);
  await p.locator(".thumb").first().dragTo(p.locator(".thumb").nth(2));
  const first = () => p.locator(".thumb").first().getAttribute("title");
  assert.match(await first(), /Local train/);
  await p.click("#undo");
  assert.match(await first(), /Beacon/);
  await p.locator(".thumb").first().click();
  await p.click("#rotate");
  await p.click("#right");
  assert.equal(await p.textContent("#editHeading"), "Frame 02");
  await p.click("#remove");
  await p.waitForSelector("#frames .thumb:nth-child(6)", { state: "detached" });
  await p.click("#undo");
  assert.equal(await p.locator(".thumb").count(), 6);
  await p.click("#language");
  assert.equal(await p.getAttribute("html", "lang"), "zh-CN");
  await p.fill("#title", "夏日海岸");
  const jpg = await download(p, "jpeg");
  assert.equal(jpg.name, "Rollmark-夏日海岸.jpg");
});

test("failed import preserves demo, real images replace it, PNG dimensions and privacy", async t => {
  const p = await open(t);
  const bad = { name: "invalid.jpg", mimeType: "image/jpeg", buffer: Buffer.alloc(20) };
  await p.setInputFiles("#picker", bad);
  await p.waitForFunction(() => document.querySelector("#toast").textContent.includes("Skipped"));
  assert.equal(await p.locator(".thumb").count(), 6);
  const img = await download(p, "jpeg");
  img.name = "private_filename.jpg";
  await p.setInputFiles("#picker", [img, bad]);
  await p.waitForFunction(() => document.querySelector("#count").textContent === "01");
  assert.equal(await p.inputValue("#note"), "");
  assert.equal(await p.inputValue("#title"), "Untitled roll");
  await p.setInputFiles("#picker", img);
  await p.waitForFunction(() => document.querySelector("#count").textContent === "02");
  await p.selectOption("#ratio", "portrait");
  await p.selectOption("#fit", "contain");
  await p.check("[value=noir]");
  await p.uncheck("#footer");
  await p.fill("#title", "");
  await p.selectOption("#labels", "none");
  const png = await download(p, "png");
  assert.equal(png.name, "Rollmark-sheet.png");
  assert.equal(png.buffer.includes(Buffer.from(img.name)), false);
  await p.click("#clear");
  await p.click("#newRoll");
  assert.equal(await p.isDisabled("#save"), true);
  await p.click("#undo");
  assert.equal(await p.locator(".thumb").count(), 2);
});

test("mobile layout, zoom, crop, roll limits and tall exports", async t => {
  const p = await open(t, true);
  assert.equal(await p.getAttribute("html", "lang"), "zh-CN");
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await p.click("#sheet");
  assert.ok(await p.locator("#viewer").evaluate(e => e.scrollWidth > e.clientWidth));
  await p.click("#viewer button");
  await p.locator(".thumb").first().click();
  await p.locator("#focusY").fill("100");
  await p.click("#editor .primary");
  const file = await p.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 16;
    return c.toDataURL("image/webp").split(",")[1];
  });
  const photos = Array.from({ length: 37 }, (_, i) => ({
    name: i + ".webp", mimeType: "image/webp", buffer: Buffer.from(file, "base64")
  }));
  await p.setInputFiles("#picker", photos);
  await p.waitForFunction(() => document.querySelector("#count").textContent === "36");
  assert.equal(await p.locator(".thumb").count(), 36);
  await p.click("#minus");
  await p.click("#minus");
  await p.selectOption("#ratio", "portrait");
  await p.click("#save");
  assert.ok(await p.isVisible("#capped"));
  await p.click("#exporter [data-close]");
  await download(p, "png");
});
