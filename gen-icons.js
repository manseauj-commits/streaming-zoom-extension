// Run once: node gen-icons.js
// Generates icons/icon16.png, icon48.png, icon128.png
// Requires: npm install canvas   (or use sharp)
// If you don't want to install deps, use any image editor to create
// simple PNGs at 16x16, 48x48, and 128x128 pixels.

const { createCanvas } = require('canvas');
const fs = require('fs');
const path = require('path');

function makeIcon(size) {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const r = size / 2;

  // Background circle
  ctx.beginPath();
  ctx.arc(r, r, r, 0, Math.PI * 2);
  ctx.fillStyle = '#7c6af7';
  ctx.fill();

  // Zoom "+" symbol
  const lw = Math.max(2, size / 10);
  const arm = size * 0.28;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';

  ctx.beginPath();
  ctx.moveTo(r - arm, r);
  ctx.lineTo(r + arm, r);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(r, r - arm);
  ctx.lineTo(r, r + arm);
  ctx.stroke();

  return canvas.toBuffer('image/png');
}

const outDir = path.join(__dirname, 'icons');
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir);

for (const size of [16, 48, 128]) {
  fs.writeFileSync(path.join(outDir, `icon${size}.png`), makeIcon(size));
  console.log(`icons/icon${size}.png written`);
}
