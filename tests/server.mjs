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
