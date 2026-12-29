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

  const HALAMAN = [['', 'home', 'Beranda'], ['data', 'data', 'Data Kelas'], ['dokumen', 'dokumen', 'Dokumen'], ['presensi', 'presensi', 'Presensi'], ['jurnal', 'jurnal', 'Jurnal'], ['nilai', 'nilai', 'Daftar Nilai'], ['rapor', 'rapor', 'Rapor'], ...(demo ? [] : [['akun', 'akun', 'Akun dan cadangan']])];
  const TIPS = ['Simpan presensi dulu sebelum menulis jurnal, supaya kehadiran ikut tercatat.', 'Di Daftar Nilai, tekan Enter untuk turun ke murid berikutnya.', 'Daftar murid bisa ditempel langsung dari Excel, satu nama per baris.', 'Setelah Data Kelas berubah, cek dokumen yang bertanda perlu ditinjau.', demo ? 'Semua dokumen bisa diunduh sebagai Word dan diedit lagi.' : 'Unduh cadangan secara berkala. Data kelas hanya ada di browser ini.'];
  const pilih = document.getElementById('pilih'); const sub = document.getElementById('papan-sub'); const bar = document.getElementById('bar');
  document.getElementById('kelas').hidden = false; bar.classList.remove('off');
  const tip = document.getElementById('tip'); tip.hidden = false; tip.querySelector('p').textContent = TIPS[new Date().getDate() % TIPS.length];
  const waktu = document.getElementById('waktu'); waktu.hidden = false;
  const jam = () => { const d = new Date(); const smt = store.get().kelas?.semester; const baris = [['presensi', 'Tanggal', d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })], ...(smt ? [['rapor', 'Semester', `Semester ${smt}`]] : []), ['jam', 'Jam', d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })]]; waktu.innerHTML = baris.map(([i, t, v]) => `<div><dt>${icon(i)}<span class="sr">${t}</span></dt><dd>${esc(v)}</dd></div>`).join(''); };
  setInterval(jam, 15_000);
  let current = location.hash; let shown = null;

  const act = (fn, to) => { if (!leaveOk()) return render(); draft.dirty = false; try { fn(); } catch (error) { toast(error.message); } if (to && location.hash !== to) location.hash = to; else render(); };
  pilih.onchange = () => (pilih.value === '+' ? act(() => store.addClass(), '#/data') : act(() => store.select(pilih.value)));
  const toggle = (open) => { nav.classList.toggle('open', open); if (open) nav.scrollTop = 0; bar.querySelector('button')?.setAttribute('aria-expanded', String(open)); };
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && nav.classList.contains('open')) { toggle(false); bar.querySelector('button').focus(); } });

  function drawNav(id) {
    const c = store.get(); const list = store.classes(); const aktif = MODULES.some((m) => m.id === id) ? 'dokumen' : id;
    const nama = (k) => (k.kelas?.kelas ? `${k.kelas.kelas} ${k.kelas.mapel}` : 'Kelas baru');
    const label = (k) => nama(k) + (k.kelas?.semester && list.filter((x) => nama(x) === nama(k)).length > 1 ? `, smt ${k.kelas.semester}` : '');
    pilih.innerHTML = list.map((k) => `<option value="${esc(k.id)}"${k.id === c.id ? ' selected' : ''}>${esc(label(k))}</option>`).join('') + '<option value="+">Tambah kelas…</option>';
    sub.textContent = c.kelas?.semester ? `Semester ${c.kelas.semester}, ${c.kelas.tahun}` : 'Belum diisi';
    const link = ([to, i, title]) => `<a href="#/${to}"${to === aktif ? ' aria-current="page"' : ''}>${icon(i)}${title}</a>`;
    nav.innerHTML = HALAMAN.map(link).join('');
    nav.onclick = (e) => { if (e.target.closest('a')) toggle(false); };
    bar.innerHTML = [HALAMAN[0], HALAMAN[3], HALAMAN[4], ['nilai', 'nilai', 'Nilai']].map(link).join('') + `<button aria-expanded="false" aria-controls="nav">${icon('menu')}Menu</button>`;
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
    else if (mod) pages.module(mod);
    else if (RECORDS.some((r) => r.id === id)) pages[id](new URLSearchParams(query));
    else pages.home();
    document.title = `${view.querySelector('h1')?.textContent ?? 'Aplikasi'} - Perangkat ajar`;
    naikkanJudul(view);
    if (shown !== null && shown !== id) { scrollTo(0, 0); view.focus({ preventScroll: true }); }
    shown = id;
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
