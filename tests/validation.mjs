import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { sanitize, validLocationDate } from "../lib/validation.mjs";

test("calendar and region allowlist", () => {
  assert.ok(validLocationDate("BANTEN/LEBAK","2024-02-29"));
  assert.ok(!validLocationDate("BANTEN/LEBAK","2025-02-29"));
  assert.ok(!validLocationDate("x/y",""));
});
test("strip metadata and check dimensions", async () => {
  const png = width => sharp({create:{width,height:2,channels:3,background:"red"}}).withMetadata().png().toBuffer();
  const clean = await sanitize(await png(10));
  const meta = await sharp(clean).metadata();
  assert.equal(meta.format,"webp");
  assert.equal(meta.exif,undefined);
  await sanitize(clean);
  await assert.rejects(sanitize(await png(1601)));
  await assert.rejects(sanitize(Buffer.from("RIFFjunkWEBP")));
});
