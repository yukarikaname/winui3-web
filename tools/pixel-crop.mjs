import { PNG } from "pngjs";
import fs from "node:fs";
const [refPath, ourPath, refRect, ourRect, scale, area, out] = process.argv.slice(2);
const ref = PNG.sync.read(fs.readFileSync(refPath));
const our = PNG.sync.read(fs.readFileSync(ourPath));
const [rx, ry] = refRect.split(",").map(Number);
const [ox, oy] = ourRect.split(",").map(Number);
const f = Number(scale);
const [ax, ay, aw, ah] = area.split(",").map(Number);
const width = aw,
  height = ah * 2 + 4;
const png = new PNG({ width, height });
for (let y = 0; y < ah; y++) {
  for (let x = 0; x < aw; x++) {
    const ri = (ref.width * (ry + ay + y) + (rx + ax + x)) << 2;
    const di = (width * y + x) << 2;
    png.data[di] = ref.data[ri];
    png.data[di + 1] = ref.data[ri + 1];
    png.data[di + 2] = ref.data[ri + 2];
    png.data[di + 3] = 255;
    const oi = (our.width * (oy + (ay + y) * f) + (ox + (ax + x) * f)) << 2;
    const b = (width * (ah + 4 + y) + x) << 2;
    png.data[b] = our.data[oi];
    png.data[b + 1] = our.data[oi + 1];
    png.data[b + 2] = our.data[oi + 2];
    png.data[b + 3] = 255;
  }
}
fs.writeFileSync(out, PNG.sync.write(png));
console.log("wrote", out, width + "x" + height);
