// A failed RPC can mean the commit succeeded but its response was lost.
// Claim the ID before removing bytes. The normal trash sweep retries failures.
export async function finishUpload(db, uid, id, activate, remove) {
  let status;
  try { status = await activate(); }
  catch { status = 502; }
  if (status === 200) return status;
  const owner = db.doc("profiles/" + uid);
  const trash = owner.collection("trashedPhotos").doc(id);
  const claimed = await db.runTransaction(async tx => {
    if ((await tx.get(owner.collection("photos").doc(id))).exists) return false;
    if ((await tx.get(trash)).exists) return false;
    tx.create(trash, {deletedAt:new Date(0), cleaning:true});
    return true;
  });
  if (claimed) {
    try {
      await remove();
      await trash.delete();
    } catch {
      console.warn("Upload cleanup deferred to trash sweep");
    }
  }
  return status;
}
