# Rollmark

**Turn a folder of photos into a film-style contact sheet.** Arrange up to 36 frames, check the exposure under each shot and save one JPEG or PNG. Everything runs in your browser, even offline.

[Download ZIP](https://github.com/hathaway112/rollmark/archive/refs/heads/main.zip) · [简体中文](README.zh-CN.md) · [MIT](LICENSE)

![Rollmark showing six coastal images on ivory paper, with a frame strip and layout controls](preview.jpg)

## Try it

1. Unzip the download and open **`index.html`** in a modern desktop browser. Keep the files together. The sample roll is ready to edit and export.
2. Drop JPEG, PNG or WebP files onto the page. The first successful import replaces the samples. Further imports append to your roll.
3. Drag thumbnails to reorder them. Click a frame to rotate, pan the crop, move or remove it. **Undo** restores the last frame edit or import.
4. Choose a paper tone, set the columns and spacing, then select **Export**. The dialog shows the exact pixel dimensions.

For a proof sheet, use **Fit inside** and **Filename** so a collaborator can pick uncropped shots by name. For a clean grid, clear both text fields, set the caption to **None** and switch off the footer.

## What stays local

- No accounts, CDN requests, telemetry, uploads or runtime dependencies. The app uses browser APIs and system fonts. Reloading clears the session.
- JPEG captions can include focal length, aperture, shutter speed and ISO. The reader looks for standard Exif fields in the first 512 KiB. Missing values are skipped. Frames without exposure data keep their numbers.
- Export draws a new image from the originals without copying source EXIF. Visible text becomes part of the image. Check filenames, captions and the photos themselves before sharing.
- The six coastal scenes in `demo.js` are AI-generated. Their exposure values are illustrative. The stripe motif is decorative.

## Output and limits

| Setting | Options |
| --- | --- |
| Paper | Ivory, Noir, Mist |
| Layout | 1–6 columns, adjustable spacing, optional footer |
| Frames | 3:2, 4:3, 1:1, 4:5 · fill or fit |
| Captions | Exposure, filename, frame number, none |
| Output | JPEG at 0.95 quality or PNG · target widths of 1600, 2400, 3600 or 4800 px |

Each roll produces one image. Very tall layouts scale down to stay within 8192 px per side and 16 megapixels. Add columns to get larger frames. Large originals can still exceed device memory. Convert RAW or HEIC files to JPEG first.

## Development

Edit the files directly. `core.js` handles geometry and EXIF, `render.js` draws both the preview and export, and `app.js` manages interactions. The embedded sample works from a local file URL.

With Node.js 20 or newer, run the unit tests or create a portable single HTML file.

```sh
node --test
node build.cjs
```

The build writes `Rollmark.html` and refuses to overwrite an existing file. Supply another output path as the first argument if needed.

The optional browser checks use Playwright and a local installation of Google Chrome. They exercise offline imports, drag sorting, undo, mobile layout and both export formats. Run these from a fresh checkout.

```sh
npm install --no-save --package-lock=false playwright@1.62.1
node --test browser-check.cjs
ROLLMARK_HTML=Rollmark.html node --test browser-check.cjs
```

Bug reports are welcome. Include the browser, OS, input format and steps to reproduce. Use synthetic or non-sensitive images for examples.

## License

[MIT](LICENSE) © 2026 hathaway112
