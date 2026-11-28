import { PNG } from "pngjs";
import fs from "node:fs";
const [refPath, ourPath, refRect, ourRect, scale, area] = process.argv.slice(2);
const ref = PNG.sync.read(fs.readFileSync(refPath));
const our = PNG.sync.read(fs.readFileSync(ourPath));
const [rx, ry] = refRect.split(",").map(Number);
const [ox, oy] = ourRect.split(",").map(Number);
const f = Number(scale);
const [ax, ay, aw, ah] = area.split(",").map(Number);
const refAt = (x, y) => {
  const i = (ref.width * (ry + y) + (rx + x)) << 2;
  return [ref.data[i], ref.data[i + 1], ref.data[i + 2]];
};
const ourAt = (x, y) => {
  const i = (our.width * (oy + y * f) + (ox + x * f)) << 2;
  return [our.data[i], our.data[i + 1], our.data[i + 2]];
};
let best = { dx: 0, sx: 1, diff: Infinity };
for (let sx = 0.9; sx <= 1.101; sx += 0.01) {
  for (let dx = -80; dx <= 80; dx += 2) {
    let sum = 0,
      n = 0;
    for (let y = ay; y < ay + ah; y += 8) {
      for (let x = ax; x < ax + aw; x += 8) {
        const p = refAt(Math.round(x * sx) + dx, y);
        const q = ourAt(x, y);
        sum += Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]);
        n++;
      }
    }
    const diff = sum / (n * 3);
    if (diff < best.diff) best = { dx, sx: Number(sx.toFixed(2)), diff: Number(diff.toFixed(2)) };
  }
}
console.log("best scale/offset:", best);
