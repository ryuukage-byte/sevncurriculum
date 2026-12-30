// Aplikasi menyimpan per akun di localStorage; demo hanya di memori.
const newId = () => crypto.randomUUID();
export const blankClass = () => ({ id: newId(), kelas: null, murid: [], docs: {}, revs: {}, presensi: {}, jurnal: [], nilai: {}, rpp: [] });
const isMap = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/** Menjaga id lama saat daftar diedit: teks sama dulu, lalu urutan bila jumlahnya tetap (ganti nama). */
export function reconcile(old, lines, key) {
  const rest = [...old];
  const out = lines.map((text) => {
    const i = rest.findIndex((x) => x[key] === text);
    return i < 0 ? null : rest.splice(i, 1)[0];
  });
  return out.map((x, i) => {
    if (x) return x;
    const same = old.length === lines.length && rest.includes(old[i]) ? old[i] : null;
    return { id: same?.id ?? newId(), [key]: lines[i] };
  });
}

function sample() {
  const list = (key, items) => items.map((t) => ({ id: newId(), [key]: t }));
  return { ...blankClass(), revs: { data: 1 }, murid: list('nama', ['Murid Contoh 1', 'Murid Contoh 2', 'Murid Contoh 3']),
    kelas: { sekolah: 'Sekolah Contoh', guru: 'Guru Contoh', tahun: '2026/2027', kelas: '7A', mapel: 'IPA', semester: '1', minggu: 16, jp: 5, tuntas: 70,
      tujuan1: list('teks', ['membedakan zat padat, cair, dan gas', 'menjelaskan perubahan wujud zat', 'mengukur besaran dengan alat yang tepat']), tujuan2: list('teks', ['menjelaskan tingkatan organisasi makhluk hidup']) } };
}

function checkBackup(data) {
  const list = (v, key) => Array.isArray(v) && v.every((x) => isMap(x) && typeof x.id === 'string' && typeof x[key] === 'string');
  const doc = (d) => isMap(d) && typeof d.title === 'string' && isMap(d.kelas) && isMap(d.builtFrom) && Array.isArray(d.sections) &&
    d.sections.every((s) => isMap(s) && (!s.items || Array.isArray(s.items)) && (!s.table || (Array.isArray(s.table.head) && Array.isArray(s.table.rows) && s.table.rows.every(Array.isArray))));
  const teks = (v) => Array.isArray(v) && v.every((x) => typeof x === 'string');
  const rpp = (r) => isMap(r) && typeof r.id === 'string' && typeof r.bab === 'string' && ['1', '2'].includes(r.semester) && Number.isFinite(r.jp) && Number.isFinite(r.menit) && teks(r.capaian) && teks(r.aspek) &&
    list(r.tujuan, 'teks') && r.tujuan.every((t) => teks(t.bahasan)) && Array.isArray(r.penilaian) && r.penilaian.every(isMap) &&
    Array.isArray(r.pertemuan) && r.pertemuan.every((p) => isMap(p) && typeof p.bahasan === 'string' && ['tujuan', 'pembuka', 'inti', 'penutup', 'penilaian'].every((k) => teks(p[k])));
  const good = (c) => isMap(c) && typeof c.id === 'string' && list(c.murid, 'nama') && ['docs', 'revs', 'presensi', 'nilai'].every((k) => isMap(c[k])) &&
    Object.values(c.docs).every(doc) && Object.values(c.presensi).every(isMap) && Object.values(c.nilai).every(isMap) &&
    Array.isArray(c.jurnal) && c.jurnal.every((j) => isMap(j) && typeof j.id === 'string' && typeof j.tanggal === 'string') &&
    (c.rpp === undefined || (Array.isArray(c.rpp) && c.rpp.every(rpp))) && // Data lama belum punya rpp.
    (c.kelas === null || (isMap(c.kelas) && list(c.kelas.tujuan1, 'teks') && list(c.kelas.tujuan2, 'teks')));
  if (!isMap(data) || data.versi !== 2 || !Array.isArray(data.classes) || !data.classes.length || !data.classes.every(good)) throw new Error('Berkas ini bukan cadangan yang valid.');
  return { versi: 2, active: data.classes.some((c) => c.id === data.active) ? data.active : data.classes[0].id, classes: data.classes };
}

export function createStore({ demo, storage, userId }) {
  const key = `perangkat-ajar:v2:${userId}`;
  const first = demo ? sample() : blankClass();
  let state = { versi: 2, active: first.id, classes: [first] };
  let broken = false;
  // Dibaca ulang sebelum tiap perubahan agar dua tab tidak saling menimpa.
  const load = () => { if (demo) return; const raw = storage.getItem(key); if (raw) { try { state = checkBackup(JSON.parse(raw)); } catch { broken = true; } } };
  const commit = (next) => {
    if (broken) throw new Error('Data tersimpan rusak dan tidak ditimpa. Pulihkan dari cadangan di menu Akun.');
    if (!demo) storage.setItem(key, JSON.stringify(next));
    state = next;
  };
  load();
  const get = () => state.classes.find((c) => c.id === state.active);
  const change = (fn, id = state.active) => { load(); commit({ ...state, classes: state.classes.map((c) => (c.id === id ? { ...c, ...fn(c) } : c)) }); };
  const bump = (c, id) => ({ ...c.revs, [id]: (c.revs[id] ?? 0) + 1 });

  return {
    get, classes: () => state.classes, isBroken: () => broken, reload: load,
    select(id) { load(); commit({ ...state, active: id }); },
    addClass() { load(); const c = blankClass(); const from = get().kelas; if (from) c.kelas = { ...from, kelas: '', tujuan1: [], tujuan2: [] }; commit({ ...state, active: c.id, classes: [...state.classes, c] }); },
    removeClass() { load(); const rest = state.classes.filter((c) => c.id !== state.active); if (!rest.length) rest.push(blankClass()); commit({ ...state, active: rest[0].id, classes: rest }); },
    saveKelas(form, names) {
      change((c) => {
        const kelas = { ...form, tujuan1: reconcile(c.kelas?.tujuan1 ?? [], form.tujuan1, 'teks'), tujuan2: reconcile(c.kelas?.tujuan2 ?? [], form.tujuan2, 'teks') };
        return { kelas, murid: reconcile(c.murid, names, 'nama'), revs: !c.revs.data || JSON.stringify(kelas) !== JSON.stringify(c.kelas) ? bump(c, 'data') : c.revs };
      });
    },
    saveDoc: (classId, id, doc, builtFrom) => change((c) => ({ docs: { ...c.docs, [id]: { ...doc, builtFrom } }, revs: bump(c, id) }), classId),
    savePresensi: (tanggal, data) => change((c) => ({ presensi: { ...c.presensi, [tanggal]: data } })),
    addJurnal: (entry) => change((c) => ({ jurnal: [...c.jurnal, { id: newId(), ...entry }] })),
    removeJurnal: (id) => change((c) => ({ jurnal: c.jurnal.filter((j) => j.id !== id) })),
    saveNilai: (nilai) => change((c) => ({ nilai: { ...c.nilai, ...nilai } })),
    saveRpp(item) { const r = { ...item, id: item.id ?? newId() }; change((c) => { const l = c.rpp ?? []; return { rpp: l.some((x) => x.id === r.id) ? l.map((x) => (x.id === r.id ? r : x)) : [...l, r] }; }); return r.id; },
    removeRpp: (id) => change((c) => ({ rpp: (c.rpp ?? []).filter((r) => r.id !== id) })),
    backup: () => JSON.stringify(state, null, 2),
    restore(text) { let data; try { data = JSON.parse(text); } catch { /* ditolak di bawah */ } const next = checkBackup(data); broken = false; commit(next); },
  };
}
