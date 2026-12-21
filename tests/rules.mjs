// npm install --no-save firebase @firebase/rules-unit-testing
// firebase emulators:exec --project demo-kala --only firestore 'node tests/rules.mjs'
import { initializeTestEnvironment, assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import { serverTimestamp, updateDoc, doc, getDoc, setDoc, writeBatch, collection, query, where, getDocs } from "firebase/firestore";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const env = await initializeTestEnvironment({projectId:"demo-kala", firestore:{rules:readFileSync("firestore.rules","utf8")}});
const db = id => id ? env.authenticatedContext(id).firestore() : env.unauthenticatedContext().firestore();
const stats = "gallerySocial/owner";
const photos = "profiles/owner/photos";
const ids = ["a".repeat(20),"b".repeat(20)];
try {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async ctx => {
    const put = (path,data) => setDoc(doc(ctx.firestore(),path),data);
    await put("profiles/owner",{slug:"test"});
    for (const status of ["approved","pending","denied"]) await put("profiles/owner/access/"+status,{status});
    for (const visibility of ["public","private"]) await put(photos+"/"+visibility,{visibility});
    await put(stats,{views:0,likes:0,comments:2,lastComment:ids[1]});
    for (const id of ids) await put(stats+"/messages/"+id,{author:"author"});
  });
  for (const actor of [null,"missing","pending","denied","approved","owner"]) {
    const client = db(actor);
    const full = actor === "approved" || actor === "owner";
    const pub = actor ? assertSucceeds : assertFails;
    await assertFails(getDoc(doc(client,"galleryMaps/owner")));
    await pub(getDoc(doc(client,photos+"/public")));
    await pub(getDocs(query(collection(client,photos),where("visibility","==","public"))));
    await (full ? assertSucceeds : assertFails)(getDoc(doc(client,photos+"/private")));
    await (full ? assertSucceeds : assertFails)(getDocs(collection(client,photos)));
  }
  function remove(actor, messages, comments) {
    const client = db(actor), batch = writeBatch(client);
    for (const id of messages) batch.delete(doc(client,stats+"/messages/"+id));
    if (comments != null) batch.update(doc(client,stats),{comments,lastComment:messages[0] || ids[0]});
    return batch.commit();
  }
  await assertFails(remove("other",[ids[0]],1));
  await assertFails(remove("owner",ids,1));
  await assertFails(remove("author",[ids[0]]));
  await assertFails(remove("owner",[],1));
  await assertSucceeds(remove("author",[ids[0]],1));
  await assertSucceeds(remove("owner",[ids[1]],0));
  assert.equal((await getDoc(doc(db("owner"),stats))).data().comments,0);
  const author = db("author");
  function comment(id, comments) {
    const batch = writeBatch(author);
    batch.set(doc(author,stats+"/messages/"+id),{author:"author",name:"Pengunjung",text:"test",createdAt:serverTimestamp()});
    batch.set(doc(author,stats+"/cooldowns/author"),{at:serverTimestamp()});
    batch.update(doc(author,stats),{comments,lastComment:id});
    return batch.commit();
  }
  await assertSucceeds(comment(ids[0],1));
  await assertFails(comment(ids[1],2));
  const access = "profiles/owner/access/author";
  const ask = () => setDoc(doc(author,access),{name:"Pengunjung",status:"pending",requestedAt:serverTimestamp()});
  await assertSucceeds(ask());
  await assertSucceeds(updateDoc(doc(db("owner"),access),{status:"denied"}));
  await assertFails(ask());
  await assertSucceeds(updateDoc(doc(db("owner"),access),{status:"approved"}));
  const owner = db("owner");
  const fake = {region:"BANTEN/LEBAK",created:Date.now(),visibility:"public"};
  await assertFails(setDoc(doc(owner,photos+"/fake"),fake));
  await assertFails(setDoc(doc(owner,"profiles/owner/trashedPhotos/fake"),{...fake,deletedAt:serverTimestamp()}));
  await env.withSecurityRulesDisabled(ctx => setDoc(doc(ctx.firestore(),photos+"/real"),fake));
  const move = writeBatch(owner);
  move.delete(doc(owner,photos+"/real"));
  move.set(doc(owner,"profiles/owner/trashedPhotos/real"),{...fake,deletedAt:serverTimestamp()});
  await assertSucceeds(move.commit());
  console.log("PASS access and moderation");
} finally { await env.cleanup(); }
