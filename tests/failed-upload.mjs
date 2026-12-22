import test from "node:test";
import assert from "node:assert/strict";
import { Firestore } from "@google-cloud/firestore";
import { randomUUID } from "node:crypto";
import { activate } from "../lib/limits.mjs";
import { finishUpload } from "../lib/failed-upload.mjs";

if (!process.env.FIRESTORE_EMULATOR_HOST) throw Error("Use emulator");
const db = new Firestore({projectId:"demo-kala"});
test.after(() => db.terminate());
test("activation failure, uncertain commit and cleanup retry", async () => {
  const uid = randomUUID(), id = randomUUID();
  const trash = db.doc("profiles/"+uid+"/trashedPhotos/"+id);
  const fail = async () => { throw Error("timeout"); };
  let deleted = 0;
  const remove = async () => { deleted++; };
  assert.equal(await finishUpload(db,uid,id,fail,remove),502);
  assert.equal(deleted,1);
  assert.equal((await trash.get()).exists,false);
  assert.equal(await finishUpload(db,uid,id,async () => 409,fail),409);
  assert.equal((await trash.get()).get("cleaning"),true);
  assert.equal(await activate(db,uid,id,{created:1}),409);
  await trash.delete();
  await finishUpload(db,uid,id,async () => {
    await activate(db,uid,id,{created:1});
    throw Error("lost response");
  },remove);
  assert.equal(deleted,1);
  assert.ok((await db.doc("profiles/"+uid+"/photos/"+id).get()).exists);
});
