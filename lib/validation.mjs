import { readFileSync } from "node:fs";
import sharp from "sharp";

const regions = new Set(JSON.parse(readFileSync(new URL("../dist/regions.json", import.meta.url),"utf8"))
  .features.map(feature => feature.properties.id));

export function validLocationDate(region,date) {
  if (!regions.has(region)) return false;
  if (!date) return true;
  const time = Date.parse(date + "T00:00:00Z");
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(time)
    && new Date(time).toISOString().slice(0,10) === date;
}

export async function sanitize(bytes) {
  const image = sharp(bytes,{limitInputPixels:1600*1600,failOn:"warning"});
  const meta = await image.metadata();
  if (!["webp","png"].includes(meta.format) || meta.width > 1600 || meta.height > 1600 || meta.pages > 1)
    throw Error("Format atau dimensi foto tidak didukung.");
  return image.rotate().webp({quality:90}).toBuffer();
}
