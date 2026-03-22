const path = require('path');
const Jimp = require('jimp').Jimp;
const fs = require('fs');

const SHEET_PATH = path.join(__dirname, '../assets/player_sheet.jpeg');
const OUT_DIR = path.join(__dirname, '../assets/frames');

const COLS = 6;

// Pixel-scan revealed the actual green content bounds in the 1260x691 sheet:
//   X: 178..1081  (904px wide)  → 6 cells × ~150px each
//   Y:   6..690   (685px tall)  → 2 rows × ~342px each
// Row 0 (top) = walk cycle used for game animation.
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
