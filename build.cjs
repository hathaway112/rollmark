// Optional offline one-file distribution. No bundler or npm install required.
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const read = file => fs.readFileSync(path.join(__dirname, file), "utf8");
const digest = source => "'sha256-" + createHash("sha256").update(source).digest("base64") + "'";
const style = read("style.css").replace(/\r\n/g, "\n");
const scripts = [], tags = [];
const icon = Buffer.from(read("mark.svg")).toString("base64");
const html = read("index.html")
  .replaceAll('"mark.svg"', '"data:image/svg+xml;base64,' + icon + '"')
  .replace('<link rel="stylesheet" href="style.css">', () => "<style>" + style + "</style>")
  .replace(/<script defer src="([\w.-]+)"><\/script>/g, (_, file) => {
    const source = read(file).replace(/\r\n/g, "\n");
    scripts.push(digest(source));
    tags.push("<script>" + source + "</script>");
    return "";
  })
  .replace("script-src 'self'", "script-src " + scripts.join(" "))
  .replace("style-src 'self'", "style-src " + digest(style))
  .replace("</body>", () => tags.join("\n") + "\n<!--\n" + read("LICENSE") + "-->\n</body>");
const file = process.argv[2] || "Rollmark.html";
fs.writeFileSync(file, html, { flag: "wx" });
console.log("Created " + file);
