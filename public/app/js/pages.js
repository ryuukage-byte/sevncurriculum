import { GROUPS, MODULES, RECORDS } from './modules.js';
import { draft, icon, toast } from './ui.js';
import { findStale, missingNeeds, nextStep, snapshot } from './deps.js';
import { generateDoc } from './api.js';
import { docHtml, downloadDocx, esc, saveBlob, tableHtml } from './word.js';
import { STATUS, deskripsi, rekapNilai, rekapPresensi, ringkasHari, today, tujuanAktif } from './records.js';

const lines = (text) => text.split('\n').map((t) => t.trim()).filter(Boolean);
const titleOf = (id) => (id === 'data' ? 'Data Kelas' : MODULES.find((m) => m.id === id).title);

export function createPages({ view, store, demo, ai, rerender }) {
  const $ = (s) => view.querySelector(s);
  const say = (text, bad = false) => { const el = $('[role=status]'); if (el) { el.textContent = text; el.className = bad ? 'bad' : ''; } };
  const on = (selector, event, fn) => view.querySelectorAll(selector).forEach((el) => el.addEventListener(event, async (e) => { try { await fn(e, el); } catch (error) { say(error.message, true); } }));
  const stale = () => { const c = store.get(); return findStale(MODULES, c.docs, c.revs); };
  const name = (title) => { const k = store.get().kelas; return `${title} ${k.mapel} ${k.kelas}`; };
  const report = (title, heading, table) => downloadDocx([{ title, kelas: store.get().kelas, sections: [{ heading, table }] }], name(title));
  const saveBar = (label, note = '', extra = '') => `<div class="save"><button class="btn">${label}</button>${extra}<p role="status">${note}</p></div>`;
  const track = (form) => form.addEventListener('input', () => { draft.dirty = true; say('Belum disimpan.'); });
  const saved = (text) => { draft.dirty = false; rerender(); toast(text); };
  const needData = (title, needMurid = true) => {
    const c = store.get();
    if (c.revs.data && (!needMurid || c.murid.length)) return false;
    view.innerHTML = `<h1>${title}</h1><section class="sheet"><p>${needMurid && c.revs.data ? 'Halaman ini memakai daftar murid, yang masih kosong.' : 'Halaman ini memakai tujuan pembelajaran dan daftar murid dari Data Kelas.'}</p><a class="btn" href="#/data">Isi Data Kelas</a></section>`;
    return true;
  };

  // Menyusun yang belum ada dan yang usang dari templat. Draf AI tidak ditimpa.
  async function makeAll(button) {
    const cid = store.get().id; const hash = location.hash; let made = 0;
    const here = () => store.get().id === cid && location.hash === hash;
    button.disabled = true;
    try {
      for (const [i, mod] of MODULES.entries()) {
        const c = store.classes().find((x) => x.id === cid); if (!c) return;
        const old = findStale(MODULES, c.docs, c.revs); const doc = c.docs[mod.id];
        if ((doc && !old.includes(mod.id)) || doc?.sumber === 'ai' || missingNeeds(mod, c.revs).length || mod.needs.some((n) => old.includes(n))) continue;
        if (here()) { say(`Menyusun ${mod.title}…`); const p = $('progress'); if (p) p.value = i; }
        store.saveDoc(cid, mod.id, { ...(await generateDoc(mod.id, c.kelas, { ai: false, demo })), kelas: c.kelas }, snapshot(mod, c.revs)); made++;
      }
    } finally { button.disabled = false; }
    if (here()) rerender();
    toast(made ? `${made} dokumen selesai disusun.` : 'Draf AI yang usang perlu disusun ulang dari halamannya.');
  }

  function home() {
    const c = store.get(); const k = c.kelas;
    if (!c.revs.data) {
      view.innerHTML = `<h1>Mulai dari data kelas</h1><section class="sheet"><p>Isi kelas, mata pelajaran, dan tujuan pembelajaran. Setelah itu semua dokumen bisa disusun sekaligus.</p><p class="muted">Siapkan daftar tujuan pembelajaran dan nama murid. Keduanya bisa ditempel dari Word atau Excel.</p><a class="btn" href="#/data">Isi Data Kelas</a></section>`;
      return;
    }
    const old = stale(); const done = MODULES.filter((m) => c.docs[m.id] && !old.includes(m.id)).length; const left = MODULES.length - done; const next = nextStep(MODULES, c.revs);
    const t = today(); const hadir = !!c.presensi[t]; const catat = c.jurnal.some((j) => j.tanggal === t);
    const state = (m) => (m.needs ? (old.includes(m.id) ? `<span class="state stale">${icon('warn')}Perlu ditinjau</span>` : c.docs[m.id] ? `<span class="state done">${icon('check')}Selesai</span>` : '<span class="state">Belum disusun</span>') : icon('right'));
    const task = (ok, id, title, verb) => `<li><span>${title}</span>${ok ? `<a class="state done" href="#/${id}">${icon('check')}Sudah diisi</a>` : `<a href="#/${id}">${verb}</a>`}</li>`;
    view.innerHTML = `<h1>${esc(k.kelas)} ${esc(k.mapel)}</h1><p class="muted">Semester ${esc(k.semester)}, ${esc(k.tahun)}. ${c.murid.length} murid.</p>
      <section class="now"><div><h2>${left ? (old.length ? `${old.length} dokumen perlu ditinjau` : `${left} dokumen belum disusun`) : 'Semua dokumen selesai'}</h2><progress max="${MODULES.length}" value="${done}" aria-label="Dokumen selesai"></progress>
        <p role="status">${old.length ? 'Data Kelas atau dokumen sumbernya berubah.' : left ? 'Susun sekaligus, lalu periksa satu per satu.' : 'Unduh sebagai satu berkas Word untuk supervisi.'}</p>
        <p class="actions">${left ? `<button class="btn" data-make-all>Susun semua dari templat</button><a class="btn alt" href="#/${old[0] ?? next.id}">Mulai dari ${esc(titleOf(old[0] ?? next.id))}</a>` : '<button class="btn" data-all>Unduh paket supervisi</button>'}</p></div>
        <div class="today"><h2>Hari ini</h2><ul>${c.murid.length ? task(hadir, 'presensi', 'Presensi', 'Isi presensi') : '<li><span>Daftar murid kosong</span><a href="#/data">Isi murid</a></li>'}${task(catat, 'jurnal', 'Jurnal', 'Tulis jurnal')}</ul></div></section>
      <div class="maps">${GROUPS.map(([g, cls]) => { const list = [...MODULES, ...RECORDS].filter((m) => m.group === g); const docs = list.filter((m) => m.needs);
        return `<section class="map ${cls}"><div class="map-tab"><h2>${g}</h2>${docs.length ? `<span>${docs.filter((m) => c.docs[m.id] && !old.includes(m.id)).length} dari ${docs.length}</span>` : ''}</div><div class="map-body"><ul>${list.map((m) => `<li><a href="#/${m.id}">${esc(m.title)}${state(m)}</a></li>`).join('')}</ul></div></section>`; }).join('')}</div>`;
    on('[data-make-all]', 'click', (e, el) => makeAll(el));
    on('[data-all]', 'click', () => downloadDocx(MODULES.map((m) => c.docs[m.id]), name('Paket Supervisi')));
  }

  function data() {
    const c = store.get(); const k = c.kelas ?? {}; const join = (v, key) => esc((v ?? []).map((x) => x[key]).join('\n'));
    const input = (label, key, value, extra = 'required maxlength="80"') => `<label>${label}<input name="${key}" value="${esc(value)}" ${extra}></label>`;
    const area = (label, key, value, rows, hint) => `<label><span class="count" data-count="${key}"></span>${label}<textarea name="${key}" rows="${rows}" placeholder="${hint}">${value}</textarea></label>`;
    view.innerHTML = `<h1>Data Kelas</h1><p class="muted">Semua dokumen mengambil isinya dari halaman ini.</p><form>
      <section class="sheet"><h2>Kelas</h2><div class="grid">${input('Kelas', 'kelas', k.kelas, 'required maxlength="40" placeholder="7A"')}${input('Mata pelajaran', 'mapel', k.mapel)}<label>Semester<select name="semester"><option>1</option><option${k.semester === '2' ? ' selected' : ''}>2</option></select></label>${input('Tahun ajaran', 'tahun', k.tahun ?? '2026/2027', 'required maxlength="20"')}${input('Sekolah', 'sekolah', k.sekolah, 'maxlength="120"')}${input('Nama guru', 'guru', k.guru, 'maxlength="120"')}</div></section>
      <section class="sheet"><h2>Waktu dan ketuntasan</h2><p class="muted">Dipakai untuk membagi jam di Prota dan Promes.</p><div class="grid">${input('Minggu efektif per semester', 'minggu', k.minggu ?? 16, 'type="number" min="1" max="30" required')}${input('JP per minggu', 'jp', k.jp ?? 2, 'type="number" min="1" max="20" required')}${input('Batas tuntas', 'tuntas', k.tuntas ?? 70, 'type="number" min="10" max="95" required')}</div></section>
      <section class="sheet"><h2>Tujuan pembelajaran</h2><p class="muted">Satu tujuan per baris, urut sesuai mengajar. Maksimal 20 per semester.</p><div class="two">${area('Semester 1', 'tujuan1', join(k.tujuan1, 'teks'), 8, 'menjelaskan perubahan wujud zat')}${area('Semester 2', 'tujuan2', join(k.tujuan2, 'teks'), 8, '')}</div></section>
      <section class="sheet"><h2>Murid</h2><p class="muted">Satu nama per baris. Daftar ini hanya disimpan di browser Anda.</p>${area('Nama murid', 'murid', join(c.murid, 'nama'), 10, '')}</section>
      ${saveBar('Simpan data kelas')}</form><p class="actions"><button class="link danger" data-hapus>Hapus kelas ini</button></p>`;
    const form = $('form'); track(form);
    const count = () => view.querySelectorAll('[data-count]').forEach((el) => { const n = lines(form.elements[el.dataset.count].value).length; const over = el.dataset.count !== 'murid' && n > 20; el.textContent = over ? `${n} dari maksimal 20` : n; el.classList.toggle('bad', over); });
    form.addEventListener('input', count); count();
    on('form', 'submit', (e) => {
      e.preventDefault();
      const f = Object.fromEntries([...new FormData(form)].map(([key, v]) => [key, v.trim()])); const { murid, ...kelas } = f;
      for (const n of ['minggu', 'jp', 'tuntas']) kelas[n] = Number(f[n]);
      for (const t of ['tujuan1', 'tujuan2']) { kelas[t] = lines(f[t]); if (kelas[t].length > 20 || kelas[t].some((x) => x.length > 300)) throw new Error('Maksimal 20 tujuan per semester, 300 huruf per tujuan.'); }
      if (!kelas.kelas || !kelas.mapel) throw new Error('Isi kelas dan mata pelajaran.');
      if (!kelas['tujuan' + kelas.semester].length) { form.elements['tujuan' + kelas.semester].focus(); throw new Error(`Isi tujuan pembelajaran semester ${kelas.semester}.`); }
      const names = lines(murid); const hilang = c.murid.length - names.length;
      if (hilang > 0 && !confirm(`${hilang} murid akan hilang dari daftar, presensi, dan nilai. Lanjutkan?`)) return;
      store.saveKelas(kelas, names); draft.dirty = false; toast('Data kelas tersimpan.'); location.hash = '#/';
    });
    on('[data-hapus]', 'click', () => { if (!confirm(`Hapus ${k.kelas ? `${k.kelas} ${k.mapel}` : 'kelas ini'} beserta dokumen, presensi, dan nilainya? Ini tidak bisa dibatalkan.`)) return; store.removeClass(); draft.dirty = false; toast('Kelas dihapus.'); location.hash = '#/'; });
  }

  function module(mod) {
    const c = store.get(); const doc = c.docs[mod.id]; const missing = missingNeeds(mod, c.revs); const old = stale(); const oldNeeds = mod.needs.filter((id) => old.includes(id));
    const links = (ids) => ids.map((id) => `<a href="#/${id}">${esc(titleOf(id))}</a>`).join(', ');
    if (missing.length) { view.innerHTML = `<h1>${esc(mod.title)}</h1><section class="sheet"><p>Dokumen ini disusun dari ${esc(titleOf(missing[0]))}, yang belum ada.</p><a class="btn" href="#/${missing[0]}">Buka ${esc(titleOf(missing[0]))}</a></section>`; return; }
    const useAi = ai && mod.ai && !demo; const usang = old.includes(mod.id);
    const following = MODULES.slice(MODULES.indexOf(mod) + 1).find((m) => !c.docs[m.id] && !missingNeeds(m, c.revs).length);
    const word = doc ? `<button class="btn${usang ? ' alt' : ''}" data-word>Unduh Word</button>` : '';
    const make = `${useAi ? `<button class="btn${doc && !usang ? ' alt' : ''}" data-make="ai">${doc ? 'Susun ulang dengan AI' : 'Susun dengan AI'}</button>` : ''}<button class="btn${useAi || (doc && !usang) || oldNeeds.length ? ' alt' : ''}" data-make="templat">${doc ? 'Susun ulang' : 'Susun'}${useAi ? ' dari templat' : ''}</button>`;
    view.innerHTML = `<h1>${esc(mod.title)}</h1><p class="muted">${doc ? (doc.sumber === 'ai' ? 'Draf AI. Periksa isi dan kuncinya sebelum dipakai.' : 'Draf dari templat. Lengkapi sebelum dipakai.') : `Disusun dari ${esc(mod.needs.map(titleOf).join(' dan '))}.`}</p>
      ${usang ? `<p class="notice">${icon('warn')}<span>${oldNeeds.length ? `Sumbernya juga perlu diperbarui. Susun ulang dulu: ${links(oldNeeds)}.` : 'Sumber dokumen ini berubah setelah disusun. Susun ulang agar isinya sesuai.'}</span></p>` : ''}
      <p class="actions">${usang ? make + word : word + make}</p><p role="status"></p>${doc ? `<article class="paper">${docHtml(doc)}</article>${following ? `<p><a class="btn alt" href="#/${following.id}">Lanjut ke ${esc(following.title)}</a></p>` : ''}` : ''}`;
    on('[data-word]', 'click', () => downloadDocx([doc], name(doc.title)));
    on('[data-make]', 'click', async (e, button) => {
      const byAi = button.dataset.make === 'ai';
      if (!byAi && doc?.sumber === 'ai' && !confirm('Draf AI yang sekarang akan diganti dengan templat. Lanjutkan?')) return;
      const buttons = view.querySelectorAll('[data-make]'); const hash = location.hash; const builtFrom = snapshot(mod, c.revs);
      buttons.forEach((b) => { b.disabled = true; }); say(byAi ? 'AI sedang menyusun, bisa beberapa menit. Anda boleh membuka halaman lain.' : 'Menyusun…');
      try {
        const made = await generateDoc(mod.id, c.kelas, { ai: byAi, demo });
        store.saveDoc(c.id, mod.id, { ...made, kelas: c.kelas }, builtFrom);
        if (location.hash === hash && store.get().id === c.id) rerender();
        toast(`${mod.title} selesai disusun.`);
      } catch (error) { if (location.hash !== hash) toast(`${mod.title}: ${error.message}`); throw error; } finally { buttons.forEach((b) => { b.disabled = false; }); }
    });
  }

  function presensi(q) {
    if (needData('Presensi')) return;
    const c = store.get(); const tanggal = q.get('t') || today(); const bulan = q.get('b') || tanggal.slice(0, 7); const day = c.presensi[tanggal];
    const table = { head: ['Nama', ...Object.values(STATUS)], rows: rekapPresensi(c, bulan).map((r) => [r.nama, r.H, r.S, r.I, r.A]) };
    const shift = (n) => { const d = new Date(tanggal + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
    const hari = new Date(tanggal + 'T00:00:00Z').toLocaleDateString('id-ID', { weekday: 'long', timeZone: 'UTC' });
    view.innerHTML = `<h1>Presensi</h1><div class="datebar"><a class="btn alt icon" href="#/presensi?t=${shift(-1)}" aria-label="Hari sebelumnya">${icon('left')}</a><label>${hari}<input type="date" id="tgl" value="${esc(tanggal)}"></label><a class="btn alt icon" href="#/presensi?t=${shift(1)}" aria-label="Hari berikutnya">${icon('right')}</a></div>
      <form><section class="sheet">${day ? '' : '<p>Semua murid ditandai hadir. Ubah hanya yang tidak hadir.</p>'}${c.murid.map((m, i) => `<div class="absen" role="radiogroup" aria-labelledby="m${i}"><b id="m${i}">${esc(m.nama)}</b><div class="seg">${Object.entries(STATUS).map(([v, t]) => `<label${v === 'H' ? '' : ' class="off"'}><input type="radio" name="${esc(m.id)}" value="${v}"${(day?.[m.id] ?? 'H') === v ? ' checked' : ''}>${t}</label>`).join('')}</div></div>`).join('')}</section>
      ${saveBar('Simpan presensi', day ? 'Sudah tersimpan untuk tanggal ini.' : 'Belum disimpan untuk tanggal ini.')}</form>
      <section class="sheet"><h2>Rekap bulanan</h2><div class="datebar"><label>Bulan<input type="month" id="bln" value="${esc(bulan)}"></label><button class="btn alt" data-word>Unduh Word</button></div>${tableHtml(table)}</section>`;
    track($('form'));
    on('#tgl', 'change', (e, el) => { if (el.value) location.hash = `#/presensi?t=${el.value}`; });
    on('#bln', 'change', (e, el) => { if (el.value) location.hash = `#/presensi?t=${tanggal}&b=${el.value}`; });
    on('form', 'submit', (e, form) => { e.preventDefault(); const isi = Object.fromEntries(new FormData(form)); const absen = Object.values(isi).filter((v) => v !== 'H').length; store.savePresensi(tanggal, isi); saved(absen ? `Presensi tersimpan. ${absen} tidak hadir.` : 'Presensi tersimpan. Semua hadir.'); });
    on('[data-word]', 'click', () => report('Rekap Presensi', `Bulan ${bulan}`, table));
  }

  function jurnal() {
    if (needData('Jurnal Mengajar', false)) return;
    const c = store.get(); const tujuan = tujuanAktif(c); const used = new Set(c.jurnal.map((j) => j.tujuan)); const next = tujuan.find((t) => !used.has(t.teks)) ?? tujuan.at(-1);
    const rows = [...c.jurnal].sort((a, b) => b.tanggal.localeCompare(a.tanggal));
    const tgl = (v) => { const d = new Date(v + 'T00:00:00Z'); return isNaN(d) ? v : d.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }); };
    view.innerHTML = `<h1>Jurnal Mengajar</h1><p class="muted">Kehadiran diambil dari Presensi pada tanggal yang sama.</p><form><section class="sheet"><div class="grid"><label>Tanggal<input type="date" name="tanggal" value="${today()}" required></label><label>Tujuan yang diajarkan<select name="tujuan">${tujuan.map((t) => `<option${t === next ? ' selected' : ''}>${esc(t.teks)}</option>`).join('')}</select></label></div>
      <label>Catatan<textarea name="catatan" rows="3" maxlength="1000" placeholder="Kegiatan, kendala, atau tindak lanjut"></textarea></label><p class="actions"><button class="btn">Tambah ke jurnal</button></p><p role="status"></p></section></form>
      <section class="sheet"><h2>Catatan tersimpan</h2>${rows.length ? `<ul class="entries">${rows.map((j) => `<li><time datetime="${esc(j.tanggal)}">${esc(tgl(j.tanggal))}</time><div><b>${esc(j.tujuan)}</b>${j.catatan ? `<p>${esc(j.catatan)}</p>` : ''}<p class="muted">${esc(ringkasHari(c, j.tanggal))}</p></div><button class="link danger" data-del="${esc(j.id)}" aria-label="Hapus jurnal ${esc(j.tanggal)}">Hapus</button></li>`).join('')}</ul><button class="btn alt" data-word>Unduh Word</button>` : '<p class="muted">Jurnal yang ditambahkan akan muncul di sini.</p>'}</section>`;
    track($('form'));
    on('form', 'submit', (e, form) => { e.preventDefault(); store.addJurnal(Object.fromEntries(new FormData(form))); saved('Jurnal ditambahkan.'); });
    on('[data-del]', 'click', (e, el) => { if (confirm('Hapus jurnal ini?')) { store.removeJurnal(el.dataset.del); saved('Jurnal dihapus.'); } });
    on('[data-word]', 'click', () => report('Jurnal Mengajar', 'Catatan harian', { head: ['Tanggal', 'Tujuan', 'Catatan', 'Kehadiran'], rows: [...rows].reverse().map((j) => [j.tanggal, j.tujuan, j.catatan, ringkasHari(c, j.tanggal)]) }));
  }

  function nilai() {
    if (needData('Daftar Nilai')) return;
    const c = store.get(); const tujuan = tujuanAktif(c); const rows = rekapNilai(c);
    const table = { head: ['Nama', ...tujuan.map((t, i) => `T${i + 1}`), 'Akhir'], rows: rows.map((r) => [r.nama, ...r.isi.map((t) => t.nilai ?? ''), r.akhir ?? '']) };
    const akhir = (r) => `${r.akhir ?? '-'}${r.akhir !== null && !r.lengkap ? '*' : ''}`;
    view.innerHTML = `<h1>Daftar Nilai</h1><p class="muted">Batas tuntas ${c.kelas.tuntas}. Tekan Enter untuk turun ke murid berikutnya.</p><form><section class="sheet"><ol class="tp">${tujuan.map((t) => `<li>${esc(t.teks)}</li>`).join('')}</ol>
      <div class="scroll"><table class="nilai"><thead><tr><th>Nama</th>${tujuan.map((t, i) => `<th title="${esc(t.teks)}">T${i + 1}</th>`).join('')}<th>Akhir</th></tr></thead><tbody>${rows.map((r) => `<tr><th scope="row">${esc(r.nama)}</th>${r.isi.map((t, i) => `<td><input class="score" type="number" inputmode="numeric" min="0" max="100" step="1" data-col="${i}" data-s="${esc(r.id)}" data-t="${esc(t.id)}" value="${t.nilai ?? ''}" aria-label="${esc(r.nama)}, tujuan ${i + 1}"></td>`).join('')}<td data-akhir class="${r.akhir !== null && r.akhir < c.kelas.tuntas ? 'bad' : ''}">${akhir(r)}</td></tr>`).join('')}</tbody></table></div><p class="muted">Tanda * berarti rata-rata sementara karena belum semua tujuan dinilai.</p></section>
      ${saveBar('Simpan nilai', '', '<button type="button" class="btn alt" data-word>Unduh Word</button><button type="button" class="btn alt" data-csv>Unduh CSV</button>')}</form>`;
    track($('form'));
    on('.score', 'keydown', (e, el) => { if (e.key !== 'Enter') return; e.preventDefault(); const col = [...view.querySelectorAll(`[data-col="${el.dataset.col}"]`)]; const to = col[col.indexOf(el) + 1]; if (to) { to.focus(); to.select(); } else $('.save .btn').focus(); });
    on('.score', 'input', (e, el) => {
      const row = el.closest('tr'); const v = [...row.querySelectorAll('.score')].filter((x) => x.value !== '').map((x) => Number(x.value)); const total = v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null; const cell = row.querySelector('[data-akhir]');
      cell.textContent = akhir({ akhir: total, lengkap: v.length === tujuan.length }); cell.className = total !== null && total < c.kelas.tuntas ? 'bad' : '';
    });
    on('form', 'submit', (e) => {
      e.preventDefault(); const out = Object.fromEntries(c.murid.map((m) => [m.id, { ...c.nilai[m.id] }]));
      view.querySelectorAll('.score').forEach((el) => { if (el.value === '') delete out[el.dataset.s][el.dataset.t]; else out[el.dataset.s][el.dataset.t] = Number(el.value); });
      store.saveNilai(out); saved('Nilai tersimpan.');
    });
    // Awalan ' mencegah nama dibaca sebagai rumus oleh aplikasi spreadsheet.
    const savedFirst = () => { if (draft.dirty) throw new Error('Simpan nilai dulu sebelum mengunduh.'); };
    const csv = (v) => `"${String(v).replace(/^[=+\-@\t]/, "'$&").replaceAll('"', '""')}"`;
    on('[data-csv]', 'click', () => { savedFirst(); saveBlob(new Blob(['\ufeff' + [table.head, ...table.rows].map((r) => r.map(csv).join(';')).join('\r\n')], { type: 'text/csv' }), name('Nilai') + '.csv'); });
    on('[data-word]', 'click', () => { savedFirst(); return report('Daftar Nilai', `Semester ${c.kelas.semester}`, table); });
  }

  function rapor() {
    if (needData('Deskripsi Rapor')) return;
    const c = store.get(); const table = { head: ['Nama', 'Nilai', 'Deskripsi'], rows: rekapNilai(c).map((r) => [r.nama, r.akhir ?? '-', deskripsi(r, c.kelas.tuntas)]) };
    view.innerHTML = `<h1>Deskripsi Rapor</h1><p class="muted">Disusun dari <a href="#/nilai">Daftar Nilai</a>. Sesuaikan sebelum masuk ke rapor.</p><p class="actions"><button class="btn" data-copy>Salin ke Excel</button><button class="btn alt" data-word>Unduh Word</button></p><p role="status"></p><section class="sheet">${tableHtml(table)}</section>`;
    on('[data-copy]', 'click', async () => { try { await navigator.clipboard.writeText(table.rows.map((r) => r.join('\t')).join('\n')); } catch { throw new Error('Browser menolak akses papan klip. Pakai Unduh Word.'); } toast('Tersalin. Tempel di Excel atau e-Rapor.'); });
    on('[data-word]', 'click', () => report('Deskripsi Rapor', `Semester ${c.kelas.semester}`, table));
  }
  return { home, data, module, presensi, jurnal, nilai, rapor };
}
