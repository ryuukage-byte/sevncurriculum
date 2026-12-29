// revs: { data: 2, atp: 1, ... } naik setiap sumber disimpan ulang.
// docs[id].builtFrom: revisi sumber langsung saat dokumen itu disusun.
export const missingNeeds = (mod, revs) => mod.needs.filter((id) => !revs[id]);

export const nextStep = (modules, revs) =>
  modules.find((mod) => !revs[mod.id] && missingNeeds(mod, revs).length === 0) ?? null;

export const snapshot = (mod, revs) =>
  Object.fromEntries(mod.needs.map((id) => [id, revs[id]]));

/** Mengembalikan array id dokumen yang perlu ditinjau karena sumbernya berubah. */
export function findStale(modules, docs, revs) {
  // Berantai: sumber yang usang membuat turunannya usang. modules harus urut dari sumber ke turunan.
  const stale = new Set();
  for (const mod of modules) {
    const doc = docs[mod.id];
    if (doc && mod.needs.some((id) => stale.has(id) || doc.builtFrom[id] !== revs[id])) stale.add(mod.id);
  }
  return [...stale];
}
