import { timingSafeEqual } from "node:crypto";
import { FieldPath } from "@google-cloud/firestore";
import { del } from "@vercel/blob";
import { database } from "../lib/store.mjs";

export async function clean(db, remove, now = Date.now()) {
  const cutoff = new Date(now - 30 * 86400000);
  // Resume beyond skipped or failing records, then wrap at end of scan.
  const cursor = db.doc("maintenance/trashCursor");
  const after = (await cursor.get()).data();
  let query = db.collectionGroup("trashedPhotos")
    .where("deletedAt", "<", cutoff).orderBy("deletedAt").orderBy(FieldPath.documentId());
  if (after) query = query.startAfter(after.time, db.doc(after.path));
  const expired = await query.limit(100).get();
  let deleted = 0, failed = 0;
  for (const item of expired.docs) {
    const match = /^profiles\/([\w-]{1,128})\/trashedPhotos\/([\w-]{16,64})$/.exec(item.ref.path);
    if (!match) continue;
    const [,uid,id] = match;
    try {
      // A durable claim prevents a concurrent restore even if Blob deletion
      // succeeds but Firestore is unavailable. Repeating del is safe.
      const claimed = await db.runTransaction(async tx => {
        const current = await tx.get(item.ref);
        if (!current.exists || !(current.get("deletedAt")?.toMillis() < cutoff.getTime())) return false;
        if ((await tx.get(db.doc("profiles/"+uid+"/photos/"+id))).exists) return false;
        tx.update(item.ref, {cleaning:true});
        return true;
      });
      if (!claimed) continue;
      await remove("memories/"+uid+"/"+id);
      await item.ref.delete();
      deleted++;
    } catch { failed++; }
  }
  if (expired.size === 100) {
    const last = expired.docs.at(-1);
    await cursor.set({time:last.get("deletedAt"), path:last.ref.path});
  } else if (after) await cursor.delete();
  return {deleted,failed};
}

export default {
  async fetch(request) {
    const secret = process.env.CRON_SECRET;
    const expected = Buffer.from("Bearer " + secret);
    const actual = Buffer.from(request.headers.get("authorization") || "");
    if (!secret || request.method !== "GET" || actual.length !== expected.length || !timingSafeEqual(actual,expected))
      return new Response(null,{status:401});
    const result = await clean(database(), del);
    return Response.json(result,{status:result.failed ? 503 : 200,headers:{"Cache-Control":"no-store"}});
  },
};
