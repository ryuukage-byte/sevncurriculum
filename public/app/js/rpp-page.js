import { jadwal } from '/vendor/templates.js';
import { ASPEK, MAKS_PERTEMUAN, rppDoc, saranPertemuan, susunRpp, waktu } from './rpp.js';
import { draft, icon, toast } from './ui.js';
import { docHtml, downloadDocx, esc } from './word.js';

const lines = (text) => text.split('\n').map((t) => t.trim()).filter(Boolean);
const TITLE = 'Asisten RPP';

export function createRppPage({ view, store, $, on, saveBar, needData }) {
  const semua = () => store.get().rpp ?? [];
  const daftarTujuan = (smt) => store.get().kelas[`tujuan${smt}`];
  const berubah = (r) => r.tujuan.some((t) => daftarTujuan(r.semester).find((x) => x.id === t.id)?.teks !== t.teks);
  const pergi = (hash) => { draft.dirty = false; location.hash = hash; };

  function daftar() {
    view.innerHTML = `<h1>${TITLE}</h1><p class="muted">Satu RPP untuk satu bab.</p><section class="card"><header><h2>${icon('rpp')}RPP tersimpan</h2></header><ul class="baris">${semua().map((r) => `<li><a href="#/rpp?id=${encodeURIComponent(r.id)}"><span><b>${esc(r.bab)}</b><small>Semester ${esc(r.semester)}, ${r.pertemuan.length} pertemuan</small></span>${berubah(r) ? `<span class="state stale">${icon('warn')}Perlu ditinjau</span>` : icon('right')}</a></li>`).join('')}</ul><p class="actions"><a class="btn" href="#/rpp?baru=1">Buat RPP baru</a></p></section>`;
  }

  function lihat(r) {
    const doc = rppDoc(r, store.get().kelas);
    view.innerHTML = `<h1>${esc(r.bab)}</h1><p class="muted">RPP, ${r.pertemuan.length} pertemuan. Periksa isinya sebelum dipakai.</p>
      ${berubah(r) ? `<p class="notice">${icon('warn')}<span>Tujuan pembelajaran di Data Kelas berubah setelah RPP ini dibuat. Buka Ubah, lalu susun ulang.</span></p>` : ''}
      <p class="actions"><button class="btn" data-word>Unduh Word</button><a class="btn alt" href="#/rpp?id=${encodeURIComponent(r.id)}&ubah=1">Ubah</a><a class="btn alt" href="#/rpp?baru=1">Buat RPP baru</a></p><p role="status"></p>
      <article class="paper">${docHtml(doc)}</article><p class="actions"><a href="#/rpp">Semua RPP</a><button class="link danger" data-hapus>Hapus RPP ini</button></p>`;
    on('[data-word]', 'click', () => { const k = store.get().kelas; return downloadDocx([doc], `RPP ${k.mapel} ${k.kelas} ${r.bab}`); });
    on('[data-hapus]', 'click', () => { if (!confirm(`Hapus RPP "${r.bab}"? Ini tidak bisa dibatalkan.`)) return; store.removeRpp(r.id); toast('RPP dihapus.'); pergi('#/rpp'); });
  }

  function isi(r) {
    const k = store.get().kelas; const smt = r?.semester ?? k.semester; const tujuan = jadwal(daftarTujuan(smt).map((t) => t.teks), k.minggu, k.jp).map((j, i) => ({ ...j, id: daftarTujuan(smt)[i].id }));
    const lama = new Map(r?.tujuan.map((t) => [t.id, t])); const aspek = r?.aspek ?? ASPEK;
    if (!tujuan.length) { view.innerHTML = `<h1>${TITLE}</h1><section class="sheet"><p>Tujuan pembelajaran semester ${esc(smt)} belum diisi.</p><a class="btn" href="#/data">Isi Data Kelas</a></section>`; return; }
    const cek = (attrs, text) => `<label class="cek"><input type="checkbox" ${attrs}><span>${text}</span></label>`;
    view.innerHTML = `<h1>${r ? `Ubah ${esc(r.bab)}` : TITLE}</h1><p class="muted">Isi babnya, lalu asisten membagi pertemuan, kegiatan, dan penilaian.</p><form>
      <section class="sheet"><h2>Bab</h2><div class="grid"><label>Nama bab<input name="bab" value="${esc(r?.bab)}" required maxlength="120" placeholder="Zat dan Perubahannya"></label></div>
        <fieldset><legend>Tujuan yang dicapai di bab ini</legend><p class="muted">Tulis pokok bahasannya juga supaya isi tiap pertemuan berbeda.</p>${tujuan.map((t) => `<div class="tujuan">${cek(`name="tujuan" value="${esc(t.id)}"${lama.has(t.id) ? ' checked' : ''}`, `${esc(t.teks)} <small>${t.jp} JP</small>`)}<label class="bahasan"${lama.has(t.id) ? '' : ' hidden'}>Pokok bahasan, satu per baris (boleh kosong)<textarea rows="3" data-bahasan="${esc(t.id)}">${esc(lama.get(t.id)?.bahasan.join('\n'))}</textarea></label></div>`).join('')}</fieldset></section>
      <section class="sheet"><h2>Pertemuan</h2><div class="grid"><label>JP per pertemuan<input type="number" name="jp" min="1" max="10" required value="${r?.jp ?? (k.jp > 3 ? 2 : k.jp)}"></label><label>Menit per JP<input type="number" name="menit" min="20" max="60" required value="${r?.menit ?? 40}"></label><label>Jumlah pertemuan<input type="number" name="jumlah" min="1" max="${MAKS_PERTEMUAN}" required value="${r?.pertemuan.length ?? ''}"></label></div><p class="muted" id="saran" aria-live="polite"></p>${cek(`name="ulasan"${r?.ulasan === false ? '' : ' checked'}`, 'Pertemuan terakhir untuk ulasan dan penilaian bab')}</section>
      <section class="sheet"><h2>Penilaian</h2><p class="muted">Pilih yang ingin dinilai.</p><div class="ceks">${ASPEK.map((a) => cek(`name="aspek" value="${a}"${aspek.includes(a) ? ' checked' : ''}`, a)).join('')}</div></section>
      <p class="actions"><button type="button" class="btn${r ? ' alt' : ''}" data-susun>${r ? 'Susun ulang' : 'Susun pertemuan'}</button></p><p role="status" data-atas></p><div id="hasil"></div></form>`;
    const form = $('form'); const f = form.elements; let hasil = r; let manual = !!r; let disunting = !!r;
    const kabari = (text, bad = false) => { const el = $('#hasil [role=status]') ?? $('[data-atas]'); el.textContent = text; el.className = bad ? 'bad' : ''; };
    const terpilih = () => tujuan.filter((t) => form.querySelector(`[name=tujuan][value="${CSS.escape(t.id)}"]`).checked);
    const hitung = () => {
      const p = terpilih(); const jp = Number(f.jp.value); const jatah = p.reduce((n, t) => n + t.jp, 0); const el = $('#saran');
      if (!p.length || !(jp > 0)) { if (!manual) f.jumlah.value = ''; el.textContent = 'Pilih tujuan dulu untuk mendapat saran jumlah pertemuan.'; return; }
      const saran = saranPertemuan(jatah, jp); if (!manual) f.jumlah.value = saran;
      el.textContent = `Jatah di Promes ${jatah} JP, cukup untuk ${saran} pertemuan. Rencana ini memakai ${Number(f.jumlah.value) * jp} JP.`;
    };

    const kotak = (label, name, value, rows) => `<label>${label}<textarea name="${name}" rows="${rows}">${esc(value.join('\n'))}</textarea></label>`;
    function gambar() {
      const w = waktu(Number(f.jp.value), Number(f.menit.value));
      $('#hasil').innerHTML = `<section class="sheet"><h2>Capaian bab</h2>${kotak('Satu capaian per baris', 'capaian', hasil.capaian, Math.max(3, hasil.capaian.length + 1))}</section>
        <section class="sheet"><h2>Isi tiap pertemuan</h2><p class="muted">Buka pertemuan untuk mengubah isinya. Satu kegiatan per baris.</p>${hasil.pertemuan.map((p, i) => `<details class="temu"${i ? '' : ' open'}><summary><i>${i + 1}</i><span><b data-judul="${i}">${esc(p.bahasan)}</b><small>${esc(p.tujuan.length === hasil.tujuan.length && p.tujuan.length > 1 ? 'Semua tujuan bab' : p.tujuan.join('; '))}</small></span>${icon('bawah')}</summary><div>
          <label>Bahasan<input name="bahasan-${i}" data-ke="${i}" required maxlength="300" value="${esc(p.bahasan)}"></label>${kotak(`Pembuka, <span data-menit="buka">${w.buka}</span> menit`, `pembuka-${i}`, p.pembuka, 2)}${kotak(`Inti, <span data-menit="inti">${w.inti}</span> menit`, `inti-${i}`, p.inti, 5)}${kotak(`Penutup, <span data-menit="tutup">${w.tutup}</span> menit`, `penutup-${i}`, p.penutup, 2)}${kotak('Penilaian', `penilaian-${i}`, p.penilaian, 2)}</div></details>`).join('')}</section>
        ${hasil.penilaian.length ? `<section class="sheet"><h2>Penilaian bab</h2>${hasil.penilaian.map((p, i) => `<div class="nilai-bab"><b>${esc(p.aspek)}</b><label>Yang dinilai<textarea name="dinilai-${i}" rows="2">${esc(p.dinilai)}</textarea></label><label>Teknik<textarea name="teknik-${i}" rows="2">${esc(p.teknik)}</textarea></label><label>Target<textarea name="target-${i}" rows="2">${esc(p.target)}</textarea></label></div>`).join('')}</section>` : ''}
        ${saveBar('Simpan RPP')}`;
    }
    // Isian utama yang diubah setelah draf dibuat baru berlaku setelah disusun ulang.
    const masukan = () => JSON.stringify([terpilih().map((t) => [t.id, lines($(`[data-bahasan="${CSS.escape(t.id)}"]`).value)]), Number(f.jumlah.value), f.ulasan.checked, [...form.querySelectorAll('[name=aspek]:checked')].map((x) => x.value)]);
    let dasar = null;

    form.addEventListener('input', (e) => {
      draft.dirty = true; const el = e.target;
      if (el.name === 'tujuan') el.closest('.tujuan').querySelector('.bahasan').hidden = !el.checked;
      if (el.name === 'jumlah') manual = el.value !== '';
      if (['tujuan', 'jp', 'jumlah'].includes(el.name)) hitung();
      if (['jp', 'menit'].includes(el.name) && f.jp.validity.valid && f.menit.validity.valid) { const w = waktu(Number(f.jp.value), Number(f.menit.value)); view.querySelectorAll('[data-menit]').forEach((x) => { x.textContent = w[x.dataset.menit]; }); }
      if (el.dataset.ke) $(`[data-judul="${el.dataset.ke}"]`).textContent = el.value;
      if (el.closest('#hasil')) disunting = true;
      if (hasil) kabari(masukan() !== dasar ? 'Isian bab berubah. Susun ulang sebelum menyimpan.' : 'Belum disimpan.');
    });
    // Isian wajib di pertemuan yang tertutup harus terlihat supaya pesannya muncul.
    form.addEventListener('invalid', (e) => { const d = e.target.closest('details'); if (d) d.open = true; }, true);

    on('[data-susun]', 'click', () => {
      const pilih = terpilih();
      if (!pilih.length) { form.querySelector('[name=tujuan]').focus(); throw new Error('Pilih minimal satu tujuan.'); }
      for (const n of ['bab', 'jp', 'menit', 'jumlah']) if (!f[n].reportValidity()) return;
      if (hasil && disunting && !confirm('Isi pertemuan yang sekarang akan diganti. Lanjutkan?')) return;
      const bab = { tujuan: pilih.map((t) => ({ id: t.id, teks: t.teks, jp: t.jp, bahasan: lines($(`[data-bahasan="${CSS.escape(t.id)}"]`).value) })), ulasan: f.ulasan.checked, aspek: [...form.querySelectorAll('[name=aspek]:checked')].map((x) => x.value) };
      hasil = { ...bab, ...susunRpp({ ...bab, jumlah: Number(f.jumlah.value), tuntas: k.tuntas }) };
      draft.dirty = true; disunting = false; dasar = masukan(); gambar(); $('[data-atas]').textContent = ''; kabari('Belum disimpan.');
      $('[data-susun]').textContent = 'Susun ulang'; $('[data-susun]').classList.add('alt'); $('#hasil').scrollIntoView({ block: 'start' });
    });
    on('form', 'submit', (e) => {
      e.preventDefault();
      if (!hasil) { $('[data-susun]').click(); return; }
      if (masukan() !== dasar) { kabari('Isian bab berubah. Susun ulang sebelum menyimpan.', true); return; }
      const v = (n) => f[n].value.trim();
      if (!v('bab')) { f.bab.focus(); kabari('Isi nama bab.', true); return; }
      const id = store.saveRpp({ id: r?.id, bab: v('bab'), semester: smt, jp: Number(v('jp')), menit: Number(v('menit')), ulasan: hasil.ulasan, aspek: hasil.aspek, tujuan: hasil.tujuan.map(({ id: tid, teks, bahasan }) => ({ id: tid, teks, bahasan })), capaian: lines(v('capaian')),
        pertemuan: hasil.pertemuan.map((p, i) => ({ tujuan: p.tujuan, bahasan: v(`bahasan-${i}`), ...Object.fromEntries(['pembuka', 'inti', 'penutup', 'penilaian'].map((n) => [n, lines(v(`${n}-${i}`))])) })),
        penilaian: hasil.penilaian.map((p, i) => ({ aspek: p.aspek, dinilai: v(`dinilai-${i}`), teknik: v(`teknik-${i}`), target: v(`target-${i}`) })) });
      toast('RPP tersimpan.'); pergi(`#/rpp?id=${encodeURIComponent(id)}`);
    });
    if (r) { gambar(); dasar = berubah(r) ? null : masukan(); if (berubah(r)) kabari('Tujuan di Data Kelas berubah. Susun ulang sebelum menyimpan.'); }
    hitung();
  }

  return (q) => {
    if (needData(TITLE, false)) return;
    const id = q.get('id'); const r = semua().find((x) => x.id === id);
    if (r) { if (q.get('ubah')) isi(r); else lihat(r); } else if (q.get('baru') || !semua().length) isi(); else daftar();
  };
}
