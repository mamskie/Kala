// Serialize activations on one per-user document, including restores.
// Count existing photos too, without requiring a migration.
export async function activate(db, uid, id, upload, now = Date.now()) {
  const limit = db.doc("uploadLimits/" + uid);
  const profile = db.doc("profiles/" + uid);
  const photos = profile.collection("photos");
  const day = new Date(now + 7 * 3600000).toISOString().slice(0,10);
  return db.runTransaction(async tx => {
    const previous = (await tx.get(limit)).data();
    const used = previous?.day === day ? previous.used : 0;
    if (upload && !id && used >= 10) return 429;
    if ((await tx.get(photos.limit(100).select())).size >= 100) return 409;
    if (!upload) {
      const trash = profile.collection("trashedPhotos").doc(id);
      const record = (await tx.get(trash)).data();
      if (typeof record?.deletedAt?.toMillis !== "function" || record.cleaning || record.deletedAt.toMillis() + 30 * 86400000 <= Date.now()) return 410;
      const {deletedAt, ...photo} = record;
      tx.create(photos.doc(id), photo);
      tx.delete(trash);
    } else if (id) {
      // A cleanup claim also fences a late activation after an RPC timeout.
      if ((await tx.get(profile.collection("trashedPhotos").doc(id))).exists) return 409;
      tx.create(photos.doc(id), upload);
    }
    // An upload reserves its daily slot before writing Blob. A failed
    // transfer still counts to prevent repeated storage attempts.
    tx.set(limit, {day, used: used + (upload && !id ? 1 : 0), updated: Date.now()});
    return 200;
  });
}
