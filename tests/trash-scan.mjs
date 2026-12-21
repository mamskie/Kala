import test from "node:test";
import assert from "node:assert/strict";
import { Firestore } from "@google-cloud/firestore";
import cleanup, { clean } from "../api/cleanup.mjs";
import { activate } from "../lib/limits.mjs";

if (!process.env.FIRESTORE_EMULATOR_HOST) throw Error("Use emulator");
const db = new Firestore({projectId:"demo-trash-scan"});
test.after(() => db.terminate());
test("deny absent, wrong and invalid-method cron credentials", async () => {
  delete process.env.CRON_SECRET;
  const call = (method, token) => cleanup.fetch(new Request("https://example.org/api/cleanup", {
    method, headers:token ? {authorization:"Bearer "+token} : {},
  }));
  assert.equal((await call("GET")).status,401);
  process.env.CRON_SECRET = "test-value";
  assert.equal((await call("GET")).status,401);
  assert.equal((await call("GET","test-wrong")).status,401);
  assert.equal((await call("POST","test-value")).status,401);
});
test("skip malformed records without starving a valid later entry", async () => {
  const trash = db.collection("profiles/owner/trashedPhotos");
  await trash.doc("legacy").set({created:1});
  assert.equal(await activate(db,"owner","legacy",null),410);
  const batch = db.batch();
  for (let i=0; i<100; i++) batch.set(trash.doc(String(i)),{deletedAt:new Date(0)});
  const id = "z".repeat(20);
  batch.set(trash.doc(id),{deletedAt:new Date(0)});
  await batch.commit();
  const paths = [];
  await clean(db,path => paths.push(path));
  assert.deepEqual(paths,[]);
  await clean(db,path => paths.push(path));
  assert.deepEqual(paths,["memories/owner/"+id]);
});
