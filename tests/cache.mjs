import { photoCache } from "../dist/photo-cache.mjs";
import assert from "node:assert/strict";
import test from "node:test";
test("bounded downloads, reuse, invalidation and retry", async () => {
  const cache = photoCache();
  let active=0, peak=0, calls=0;
  const load = async () => {
    calls++;
    peak = Math.max(peak,++active);
    await new Promise(resolve => setTimeout(resolve,5));
    active--;
    return new Blob(["x"]);
  };
  await Promise.all([1,2,2,3,4,5].map(id => cache.get(id,load)));
  assert.equal(calls,5);
  assert.equal(peak,3);
  cache.retain(new Set([2]));
  await cache.get(2,load);
  assert.equal(calls,5);
  const stale = cache.get(1,load);
  cache.clear();
  await assert.rejects(stale);
  await assert.rejects(cache.get(1,() => Promise.reject(Error())));
  await cache.get(1,load);
  assert.equal(calls,7);
});
