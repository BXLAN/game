/**
 * extract-frames.js  —  splits player_sheet.jpeg into individual walk-cycle PNGs.
 *
 * WHY NON-UNIFORM SOURCE BOUNDS:
 *   The raw JPEG (1260×691) was sourced from a screen photo and contains a large
 *   black outer border: ~178px on the left, ~179px on the right, ~6px on the top.
 *   A naive equal-column split (210px per cell) places frame 0 almost entirely
 *   inside the black border, producing the "black rectangle" bug in the game.
 *
 *   Pixel-scanning for the first/last green pixel revealed the actual content area:
 *     X: 178..1081  (904 px, 6 cols × 150 px each)
 *     Y:   6..690   (685 px, 2 rows × 342 px each)
 *
 *   This script crops using those corrected bounds, so each output PNG contains
 *   exactly one character pose on a transparent background (150×342 px).
 *
 * CHROMA-KEY REMOVAL:
 *   The source JPEG has a lime-green chroma-key background. After cropping, each
 *   pixel with G significantly greater than both R and B is set to alpha=0.
 *   A two-pass approach handles the source JPEG and JPEG compression fringe:
 *     Pass 1 — strict: G >= 120 && G > R*1.4 && G > B*1.4
 *     Pass 2 — fringe: G >= 60 && G > R+20 && G > B+20 AND adjacent to a
 *                       transparent pixel (catches JPEG compression artefacts)
 *
 * REGENERATING:
 *   pnpm --filter @workspace/mobile extract:frames
 *   (requires jimp installed at workspace root: `pnpm add -w -D jimp`)
 */
const path = require('path');
const Jimp = require('jimp').Jimp;
const fs = require('fs');

const SHEET_PATH = path.join(__dirname, '../assets/player_sheet.jpeg');
const OUT_DIR = path.join(__dirname, '../assets/frames');

const COLS = 6;

// Corrected content region (pixel-scanned; NOT the full 1260px / 6 = 210px naive split)
const CONTENT_X = 178;
const CONTENT_Y = 6;
const CONTENT_W = 904;   // 1081 - 178 + 1
const CONTENT_H = 685;   // 690 - 6 + 1

const CELL_W = Math.floor(CONTENT_W / COLS);   // 150
const CELL_H = Math.floor(CONTENT_H / 2);       // 342

function removeChromaKey(img) {
  const data = img.bitmap.data;
  const w = img.width;
  const h = img.height;

  // Pass 1: strict green detection — catches the solid chroma-key area
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    if (g >= 120 && g > r * 1.4 && g > b * 1.4) {
      data[i + 3] = 0; // fully transparent
    }
  }

  // Pass 2+: iterative fringe cleanup — JPEG compression creates multi-pixel blended
  // edge regions. Repeat the neighbour-flood until no new pixels are removed so that
  // even thick (2-4 px) JPEG halos are fully erased.
  let removed = 1;
  while (removed > 0) {
    removed = 0;
    // Rebuild transparency mask from current alpha channel each iteration
    const transparent = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (data[(y * w + x) * 4 + 3] === 0) transparent[y * w + x] = 1;
      }
    }
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (transparent[y * w + x]) continue;
        const idx = (y * w + x) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        if (g >= 60 && g > r + 20 && g > b + 20) {
          const hasTransparentNeighbour =
            (x > 0     && transparent[y * w + (x - 1)]) ||
            (x < w - 1 && transparent[y * w + (x + 1)]) ||
            (y > 0     && transparent[(y - 1) * w + x]) ||
            (y < h - 1 && transparent[(y + 1) * w + x]);
          if (hasTransparentNeighbour) {
            data[idx + 3] = 0;
            removed++;
          }
        }
      }
    }
  }
}

/**
 * After chroma-key removal, BFS-flood to remove dark fringe pixels that border
 * the transparent background (either the frame edge or pixels made transparent
 * by the chroma-key step). Seeds from any opaque dark pixel that has at least
 * one transparent neighbour, so the fringe between background and character is
 * fully cleaned regardless of how many pixels the chroma-key made transparent.
 *
 * maxDepth caps flood depth to avoid eating the character's own interior outlines.
 */
function removeDarkBorder(img, maxDepth = 5) {
  const data = img.bitmap.data;
  const w = img.width;
  const h = img.height;

  // Slightly relaxed threshold — catches very-dark-but-not-pure-black artifacts
  function isDark(r, g, b) {
    return r < 80 && g < 80 && b < 80;
  }

  function isTransparent(x, y) {
    return data[(y * w + x) * 4 + 3] === 0;
  }

  function hasTransparentNeighbour(x, y) {
    return (
      (x > 0     && isTransparent(x - 1, y)) ||
      (x < w - 1 && isTransparent(x + 1, y)) ||
      (y > 0     && isTransparent(x, y - 1)) ||
      (y < h - 1 && isTransparent(x, y + 1))
    );
  }

  // Seed: any opaque dark pixel that already touches a transparent neighbour
  // (the chroma-key pass creates these; the original frame edges may also be here)
  const visited = new Uint8Array(w * h);
  const queue = [];

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const pi = (y * w + x) * 4;
      if (data[pi + 3] === 0) continue; // already transparent
      if (!isDark(data[pi], data[pi + 1], data[pi + 2])) continue;
      if (!hasTransparentNeighbour(x, y)) continue;
      const idx = y * w + x;
      visited[idx] = 1;
      queue.push({ x, y, depth: 0 });
    }
  }

  let head = 0;
  while (head < queue.length) {
    const { x, y, depth } = queue[head++];
    const pi = (y * w + x) * 4;
    data[pi + 3] = 0; // make transparent

    if (depth >= maxDepth) continue;

    const neighbours = [
      { x: x - 1, y },
      { x: x + 1, y },
      { x, y: y - 1 },
      { x, y: y + 1 },
    ];
    for (const n of neighbours) {
      if (n.x < 0 || n.x >= w || n.y < 0 || n.y >= h) continue;
      const ni = n.y * w + n.x;
      if (visited[ni]) continue;
      const npi = ni * 4;
      if (data[npi + 3] === 0) continue; // already transparent
      if (isDark(data[npi], data[npi + 1], data[npi + 2])) {
        visited[ni] = 1;
        queue.push({ x: n.x, y: n.y, depth: depth + 1 });
      }
    }
  }
}

async function main() {
  if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR, { recursive: true });

  const sheet = await Jimp.read(SHEET_PATH);
  console.log(`Sheet: ${sheet.width}x${sheet.height}  cell: ${CELL_W}x${CELL_H}`);

  for (let col = 0; col < COLS; col++) {
    const frame = sheet.clone().crop({
      x: CONTENT_X + col * CELL_W,
      y: CONTENT_Y,
      w: CELL_W,
      h: CELL_H,
    });

    removeChromaKey(frame);
    removeDarkBorder(frame, 3);

    const outPath = path.join(OUT_DIR, `walk_${col}.png`);
    await frame.write(outPath);
    console.log(`Wrote walk_${col}.png  (${CELL_W}x${CELL_H}, transparent bg)`);
  }

  console.log('Done!');
}

main().catch(err => { console.error(err); process.exit(1); });
