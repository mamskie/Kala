import { database } from "../lib/store.mjs";

const reply = (regions, status = 200) => Response.json(regions, {
  status, headers: { "Cache-Control": "private, no-store" },
});

// Ignore legacy galleryMaps, which can include private regions.
export async function publicRegions(db, slug) {
  return db.runTransaction(async tx => {
    const uid = (await tx.get(db.doc("galleries/" + slug))).get("uid");
    if (!uid || !/^[\w-]{1,128}$/.test(uid)) return null;
    const owner = db.doc("profiles/" + uid);
    if ((await tx.get(owner)).get("slug") !== slug) return null;
    const photos = await tx.get(owner.collection("photos").where("visibility","==","public").select("region"));
    const names = photos.docs.map(photo => photo.get("region"))
      .filter(name => typeof name === "string" && name.length <= 160 && name.includes("/"));
    return [...new Set(names)].sort().slice(0,119);
  }, { readOnly: true });
}

export default {
  async fetch(request) {
    const slug = new URL(request.url).searchParams.get("gallery");
    if (!slug || !/^[a-z0-9-]{3,30}$/.test(slug)) return reply([],404);
    try {
      const regions = await publicRegions(database(), slug);
      return regions ? reply(regions) : reply([],404);
    } catch { return reply([],503); }
  },
};
