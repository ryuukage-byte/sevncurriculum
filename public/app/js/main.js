import { MODULES, RECORDS } from './modules.js';
import { draft, icon, leaveOk, naikkanJudul, toast } from './ui.js';
import { createStore } from './store.js';
import { call } from './api.js';
import { createPages } from './pages.js';
import { accountPage, loginPage } from './account.js';
import { esc } from './word.js';

const demo = new URLSearchParams(location.search).get('demo') === '1';
const view = document.getElementById('view'); const nav = document.getElementById('nav');
document.getElementById('demo').hidden = !demo;
const config = await call('/config.json').catch(() => ({}));
if (config.brand) document.querySelector('[data-brand]').textContent = config.brand;

function start(me) {
  const store = createStore({ demo, storage: demo ? null : localStorage, userId: me.user?.id });
  const pages = createPages({ view, store, demo, ai: me.ai, rerender: () => render() });

  const HALAMAN = [['', 'home', 'Beranda'], ['data', 'data', 'Data Kelas'], ['dokumen', 'dokumen', 'Dokumen'], ['rpp', 'rpp', 'Asisten RPP'], ['presensi', 'presensi', 'Presensi'], ['jurnal', 'jurnal', 'Jurnal'], ['nilai', 'nilai', 'Daftar Nilai'], ['rapor', 'rapor', 'Rapor'], ...(demo ? [] : [['akun', 'akun', 'Akun dan cadangan']])];
  const TIPS = ['Simpan presensi dulu sebelum menulis jurnal, supaya kehadiran ikut tercatat.', 'Di Daftar Nilai, tekan Enter untuk turun ke murid berikutnya.', 'Daftar murid bisa ditempel langsung dari Excel, satu nama per baris.', 'Setelah Data Kelas berubah, cek dokumen yang bertanda perlu ditinjau.', demo ? 'Semua dokumen bisa diunduh sebagai Word dan diedit lagi.' : 'Unduh cadangan secara berkala. Data kelas hanya ada di browser ini.'];
  const pilih = document.getElementById('pilih'); const sub = document.getElementById('papan-sub'); const bar = document.getElementById('bar');
  document.getElementById('kelas').hidden = false; bar.classList.remove('off');
  const tip = document.getElementById('tip'); tip.hidden = false; tip.querySelector('p').textContent = TIPS[new Date().getDate() % TIPS.length];
  const waktu = document.getElementById('waktu'); waktu.hidden = false;
  const jam = () => { const d = new Date(); const smt = store.get().kelas?.semester; const baris = [['presensi', 'Tanggal', d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })], ...(smt ? [['rapor', 'Semester', `Semester ${smt}`]] : []), ['jam', 'Jam', d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })]]; waktu.innerHTML = baris.map(([i, t, v]) => `<div><dt>${icon(i)}<span class="sr">${t}</span></dt><dd>${esc(v)}</dd></div>`).join(''); };
  setInterval(jam, 15_000);
  let current = location.hash; let shown = null;

  const act = (fn, to) => { if (!leaveOk()) return; draft.dirty = false; try { fn(); } catch (error) { toast(error.message); } if (to && location.hash !== to) location.hash = to; else render(); };
  const pilihan = document.getElementById('pilihan');
  const buka = (open) => { pilihan.hidden = !open; pilih.setAttribute('aria-expanded', String(open)); if (open) (pilihan.querySelector('[aria-current]') ?? pilihan.firstElementChild).focus(); };
  pilih.onclick = () => buka(pilihan.hidden);
  pilihan.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; buka(false); pilih.focus(); if (b.dataset.id) act(() => store.select(b.dataset.id)); else act(() => store.addClass(), '#/data'); };
  const papan = document.getElementById('kelas');
  papan.addEventListener('keydown', (e) => {
    if (pilihan.hidden) return;
    if (e.key === 'Escape') { buka(false); pilih.focus(); e.stopPropagation(); }
    const arah = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!arah) return;
    e.preventDefault(); const isi = [...pilihan.children]; isi[(isi.indexOf(document.activeElement) + arah + isi.length) % isi.length].focus();
  });
  addEventListener('pointerdown', (e) => { if (!pilihan.hidden && !papan.contains(e.target)) buka(false); });
  papan.addEventListener('focusout', (e) => { if (e.relatedTarget && !papan.contains(e.relatedTarget)) buka(false); });
  const toggle = (open) => { nav.classList.toggle('open', open); if (open) nav.scrollTop = 0; bar.querySelector('button')?.setAttribute('aria-expanded', String(open)); };
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && nav.classList.contains('open')) { toggle(false); bar.querySelector('button').focus(); } });

  function drawNav(id) {
    const c = store.get(); const list = store.classes(); const aktif = MODULES.some((m) => m.id === id) ? 'dokumen' : id;
    const nama = (k) => (k.kelas?.kelas ? `${k.kelas.kelas} ${k.kelas.mapel}` : 'Kelas baru');
    pilih.innerHTML = `<b>${esc(nama(c))}</b>${icon('bawah')}`; pilihan.hidden = true; pilih.setAttribute('aria-expanded', 'false');
    pilihan.innerHTML = list.map((k) => `<button type="button" data-id="${esc(k.id)}"${k.id === c.id ? ' aria-current="true"' : ''}><span><b>${esc(nama(k))}</b><small>${k.kelas?.semester ? `Smt ${esc(k.kelas.semester)}, ${k.murid.length} murid` : 'Belum diisi'}</small></span>${k.id === c.id ? icon('check') : ''}</button>`).join('') + `<button type="button" class="baru">${icon('tambah')}Tambah kelas</button>`;
    sub.textContent = c.kelas?.semester ? `Semester ${c.kelas.semester}, ${c.kelas.tahun}` : 'Belum diisi';
    const link = ([to, i, title]) => `<a href="#/${to}"${to === aktif ? ' aria-current="page"' : ''}>${icon(i)}${title}</a>`;
    nav.innerHTML = HALAMAN.map(link).join('');
    nav.onclick = (e) => { if (e.target.closest('a')) toggle(false); };
    bar.innerHTML = [...['', 'presensi', 'jurnal'].map((x) => HALAMAN.find(([to]) => to === x)), ['nilai', 'nilai', 'Nilai']].map(link).join('') + `<button aria-expanded="false" aria-controls="nav">${icon('menu')}Menu</button>`;
    bar.querySelector('button').onclick = () => toggle(!nav.classList.contains('open'));
    nav.classList.remove('open'); jam();
  }
  function render() {
    draft.dirty = false;
    const [id, query] = location.hash.replace(/^#\/?/, '').split('?'); const mod = MODULES.find((m) => m.id === id);
    drawNav(id);
    if (id === 'akun' && !demo) accountPage(view, { me, store, rerender: render });
    else if (id === 'data') pages.data();
    else if (id === 'dokumen') pages.dokumen();
    else if (id === 'rpp') pages.rpp(new URLSearchParams(query));
    else if (mod) pages.module(mod);
    else if (RECORDS.some((r) => r.id === id)) pages[id](new URLSearchParams(query));
    else pages.home();
    document.title = `${view.querySelector('h1')?.textContent ?? 'Aplikasi'} - ${config.brand || 'Perangkat ajar'}`;
    naikkanJudul(view);
    const kunci = id === 'rpp' ? location.hash : id;
    if (shown !== null && shown !== kunci) { scrollTo(0, 0); view.focus({ preventScroll: true }); }
    shown = kunci;
  }
  addEventListener('hashchange', () => {
    if (location.hash === current) return;
    if (!leaveOk()) { history.replaceState(null, '', current || '#/'); return; }
    current = location.hash; render();
  });
  render();
}

if (demo) start({ user: null, ai: false });
else if (config.tanpaServer) start({ user: { id: 'lokal' }, ai: false }); // Versi statis: tanpa akun, data tetap di browser.
else {
  try { const me = await call('/api/me'); if (me.user) start(me); else { document.getElementById('shell').classList.add('auth'); loginPage(view); } }
  catch (error) { view.innerHTML = `<h1>Belum bisa dibuka</h1><p>${esc(error.message)}</p><a class="btn" href="/app/">Muat ulang</a>`; naikkanJudul(view); }
}
