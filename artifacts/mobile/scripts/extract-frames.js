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
 *   exactly one character pose on a green chroma-key background (150×342 px).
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
    const outPath = path.join(OUT_DIR, `walk_${col}.png`);
    await frame.write(outPath);
    console.log(`Wrote walk_${col}.png  (${CELL_W}x${CELL_H})`);
  }

  console.log('Done!');
}

main().catch(err => { console.error(err); process.exit(1); });
