import { PNG } from "pngjs";
import fs from "node:fs";

const [refPath, ourPath, refRect, ourRect, scale] = process.argv.slice(2);
const ref = PNG.sync.read(fs.readFileSync(refPath));
const our = PNG.sync.read(fs.readFileSync(ourPath));
const [rx, ry, rw, rh] = refRect.split(",").map(Number);
const [ox, oy, ow, oh] = ourRect.split(",").map(Number);
const factor = Number(scale);

const refAt = (x, y) => {
  const i = (ref.width * (ry + y) + (rx + x)) << 2;
  return [ref.data[i], ref.data[i + 1], ref.data[i + 2]];
};
const ourAt = (x, y) => {
  // average the device pixels of one CSS pixel
  let r = 0,
    g = 0,
    b = 0,
    n = 0;
  for (let dy = 0; dy < factor; dy++) {
    for (let dx = 0; dx < factor; dx++) {
      const i = (our.width * (oy + y * factor + dy) + (ox + x * factor + dx)) << 2;
      r += our.data[i];
      g += our.data[i + 1];
      b += our.data[i + 2];
      n++;
    }
  }
  return [r / n, g / n, b / n];
};

const cell = 32;
const cells = [];
for (let y = 0; y + cell <= rh; y += cell) {
  for (let x = 0; x + cell <= rw; x += cell) {
    let sum = 0,
      a = [0, 0, 0],
      b = [0, 0, 0];
    for (let dy = 0; dy < cell; dy += 2) {
      for (let dx = 0; dx < cell; dx += 2) {
        const p = refAt(x + dx, y + dy);
        const q = ourAt(x + dx, y + dy);
        sum += Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]);
        a[0] += p[0];
        a[1] += p[1];
        a[2] += p[2];
        b[0] += q[0];
        b[1] += q[1];
        b[2] += q[2];
      }
    }
    const n = (cell / 2) * (cell / 2);
    cells.push({
      x,
      y,
      diff: sum / (n * 3),
      ref: a.map((v) => Math.round(v / n)),
      ours: b.map((v) => Math.round(v / n)),
    });
  }
}

cells.sort((p, q) => q.diff - p.diff);
console.log("worst cells (32px blocks, mean channel delta)");
for (const c of cells.slice(0, 14)) {
  console.log(
    `  (${String(c.x).padStart(3)},${String(c.y).padStart(3)})  d=${c.diff.toFixed(1).padStart(5)}  ref=${c.ref.join(",")}  ours=${c.ours.join(",")}`,
  );
}
const overall = cells.reduce((s, c) => s + c.diff, 0) / cells.length;
console.log(`mean over ${cells.length} cells: ${overall.toFixed(2)}`);
