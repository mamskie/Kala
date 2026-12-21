// Keep Blob data in memory only. The renderer owns each short-lived object URL.
export function photoCache(limit = 3, maxBytes = 48 * 1024 * 1024) {
  const entries = new Map(), queue = [];
  let running = 0, bytes = 0;
  function drop(key) {
    bytes -= entries.get(key)?.size || 0;
    entries.delete(key);
  }
  function pump() {
    while (running < limit && queue.length) {
      const {key,entry,load,resolve,reject} = queue.shift();
      if (entries.get(key) !== entry) { reject(Error("Sesi berubah.")); continue; }
      running++;
      Promise.resolve().then(load).then(blob => {
        if (entries.get(key) !== entry) throw Error("Sesi berubah.");
        entry.size = blob.size;
        bytes += blob.size;
        for (const [id,value] of entries) {
          if (bytes <= maxBytes) break;
          if (value.size) drop(id);
        }
        resolve(blob);
      }).catch(error => {
        if (entries.get(key) === entry) drop(key);
        reject(error);
      }).finally(() => { running--; pump(); });
    }
  }
  return {
    get(key,load) {
      const hit = entries.get(key);
      if (hit) {
        entries.delete(key);
        entries.set(key,hit);
        return hit.promise;
      }
      const entry = {};
      entries.set(key,entry);
      entry.promise = new Promise((resolve,reject) => {
        queue.push({key,entry,load,resolve,reject});
        pump();
      });
      return entry.promise;
    },
    retain(keys) {
      for (const key of entries.keys()) if (!keys.has(key)) drop(key);
    },
    clear() { entries.clear(); bytes = 0; },
  };
}
