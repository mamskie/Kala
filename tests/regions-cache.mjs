import test from "node:test";
import assert from "node:assert/strict";
import { Firestore } from "@google-cloud/firestore";
import { regionResponse } from "../api/regions.mjs";

if (!process.env.FIRESTORE_EMULATOR_HOST) throw Error("Use Firestore emulator");
const db = new Firestore({ projectId: "demo-kala" });
test.after(() => db.terminate());
test("only successful canonical public maps permit short CDN caching", async () => {
  const request = slug => new Request("https://example.org/api/regions?gallery=" + slug);
  await db.doc("galleries/cache").set({uid:"cache"});
  await db.doc("profiles/cache").set({slug:"cache"});
  const ok = await regionResponse(request("cache"), () => db);
  assert.equal(ok.status,200);
  assert.match(ok.headers.get("Cache-Control"), /public, max-age=0, s-maxage=30, must-revalidate/);
  for (const [slug,status] of [["cache&x=1",404],["absent",404],["broken",503]]) {
    const result = await regionResponse(request(slug), () => {
      if (status === 503) throw Error();
      return db;
    });
    assert.equal(result.status,status);
    assert.equal(result.headers.get("Cache-Control"),"private, no-store");
  }
});
