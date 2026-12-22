// firebase emulators:exec --project demo-kala --only firestore "node tests/moderation.mjs"
import { initializeTestEnvironment, assertFails } from "@firebase/rules-unit-testing";
import * as sdk from "firebase/firestore";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { gallerySocial } from "../dist/social.mjs";

const env = await initializeTestEnvironment({
  projectId: "demo-kala", firestore: {rules: readFileSync("firestore.rules","utf8")},
});
const owner = "moderation";
function actor(uid) {
  const client = env.authenticatedContext(uid).firestore();
  const currentUser = { uid, getIdTokenResult: async () => ({claims:{}}) };
  return gallerySocial(sdk,client,{currentUser});
}
try {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(ctx =>
    sdk.setDoc(sdk.doc(ctx.firestore(),"profiles",owner),{slug:"demo"}));
  const client = env.authenticatedContext(owner).firestore();
  const stats = sdk.doc(client,"gallerySocial",owner);
  async function check(count) {
    const messages = await sdk.getDocs(sdk.collection(stats,"messages"));
    assert.equal(messages.size,count);
    assert.equal((await sdk.getDoc(stats)).data().comments,count);
    return messages.docs.map(doc => doc.id);
  }
  const author = actor("author"), host = actor(owner);
  await author.comment(owner,"first");
  const [id] = await check(1);
  await assertFails(actor("other").removeComment(owner,id));
  console.log("third party denied");
  await check(1);
  await Promise.all([author.removeComment(owner,id),host.removeComment(owner,id)]);
  await check(0);
  console.log("PASS create, third party denied, concurrent same ID 1 -> 0");
  await actor("second").comment(owner,"second");
  await actor("third").comment(owner,"third");
  const [a,b] = await check(2);
  await Promise.all([host.removeComment(owner,a),host.removeComment(owner,b)]);
  await check(0);
  console.log("PASS concurrent different IDs 2 -> 0");
} finally { await env.cleanup(); }
