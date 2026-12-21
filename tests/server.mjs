import test from "node:test";
import assert from "node:assert/strict";
import { Firestore } from "@google-cloud/firestore";
import { publicRegions } from "../api/regions.mjs";

if (!process.env.FIRESTORE_EMULATOR_HOST) throw Error("Use Firestore emulator");
const db = new Firestore({ projectId: "demo-kala" });
test.after(() => db.terminate());
test("public regions ignore private, unset and legacy data", async () => {
  await db.doc("galleries/test").set({uid:"owner"});
  await db.doc("profiles/owner").set({slug:"test"});
  await db.doc("galleryMaps/owner").set({regions:["A/secret"]});
  const photos = db.collection("profiles/owner/photos");
  await photos.doc("hidden").set({region:"A/secret"});
  await photos.doc("shown").set({region:"B/show",visibility:"public"});
  assert.deepEqual(await publicRegions(db,"test"),["B/show"]);
  await photos.doc("shown").update({visibility:"private"});
  assert.deepEqual(await publicRegions(db,"test"),[]);
});

import { activate } from "../lib/limits.mjs";
test("daily slots and active limit including restore", async () => {
  const uid = "limits" + Date.now();
  const reserve = () => activate(db,uid,null,true);
  for (let i=0; i<10; i++) assert.equal(await reserve(),200);
  assert.equal(await reserve(),429);
  const owner = db.doc("profiles/"+uid);
  const batch = db.batch();
  for (let i=0; i<100; i++) batch.set(owner.collection("photos").doc(String(i)),{created:i});
  batch.set(owner.collection("trashedPhotos").doc("old"),{deletedAt:new Date(),created:1});
  await batch.commit();
  assert.equal(await activate(db,uid,"old",null),409);
  await owner.collection("photos").doc("0").delete();
  assert.equal(await activate(db,uid,"old",null),200);
});

import { clean } from "../api/cleanup.mjs";
test("trash retries Blob failure, skips active and recent, second run is empty", async () => {
  const owner = db.doc("profiles/garbage");
  const trash = owner.collection("trashedPhotos");
  const old = {deletedAt:new Date(0)};
  const id = "x".repeat(20), active = "y".repeat(20);
  await trash.doc(id).set(old);
  await trash.doc(active).set(old);
  await owner.collection("photos").doc(active).set({});
  await trash.doc("n".repeat(20)).set({deletedAt:new Date()});
  assert.equal((await clean(db,async () => { throw Error(); })).failed,1);
  assert.equal((await trash.doc(id).get()).exists,true);
  const paths = [];
  await clean(db,path => paths.push(path));
  await clean(db,path => paths.push(path));
  assert.deepEqual(paths,["memories/garbage/"+id]);
  assert.equal((await trash.doc(id).get()).exists,false);
  assert.equal((await trash.doc(active).get()).exists,true);
});
