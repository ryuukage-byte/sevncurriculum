import { GROUPS, MODULES, RECORDS } from './modules.js';
import { findStale } from './deps.js';
import { draft, icon, leaveOk, toast } from './ui.js';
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

  const all = [...MODULES, ...RECORDS];
  const pilih = document.getElementById('pilih'); const add = document.querySelector('.top [data-add]'); const bar = document.getElementById('bar');
  document.getElementById('kelas').hidden = add.hidden = false; bar.classList.remove('off');
  let current = location.hash; let shown = null;

  const act = (fn, to) => { if (!leaveOk()) return render(); draft.dirty = false; try { fn(); } catch (error) { toast(error.message); } if (to && location.hash !== to) location.hash = to; else render(); };
  const tambah = () => act(() => store.addClass(), '#/data');
  pilih.onchange = () => act(() => store.select(pilih.value));
  add.onclick = tambah;
  const toggle = (open) => { nav.classList.toggle('open', open); if (open) nav.scrollTop = 0; bar.querySelector('button')?.setAttribute('aria-expanded', String(open)); };
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && nav.classList.contains('open')) { toggle(false); bar.querySelector('button').focus(); } });

  function drawNav(id) {
    const c = store.get(); const old = findStale(MODULES, c.docs, c.revs);
    const mark = (m) => (old.includes(m) ? `<span class="stale">${icon('warn')}<span class="sr">perlu ditinjau</span></span>` : c.docs[m] ? `<span class="done">${icon('check')}<span class="sr">selesai</span></span>` : '');
    const link = (m) => `<a href="#/${m.id}"${m.id === id ? ' aria-current="page"' : ''}>${esc(m.title)}${mark(m.id)}</a>`;
    pilih.innerHTML = store.classes().map((k) => `<option value="${esc(k.id)}"${k.id === c.id ? ' selected' : ''}>${esc(k.kelas?.kelas ? `${k.kelas.kelas} ${k.kelas.mapel}, smt ${k.kelas.semester}` : 'Kelas baru')}</option>`).join('');
    nav.innerHTML = link({ id: '', title: 'Beranda' }) + link({ id: 'data', title: 'Data Kelas' }) + GROUPS.map(([g, k]) => `<h2 class="${k}">${g}</h2>${all.filter((m) => m.group === g).map(link).join('')}`).join('') + `<div class="akun">${demo ? '' : link({ id: 'akun', title: 'Akun dan cadangan' })}<button class="link" data-add>Tambah kelas</button></div>`;
    nav.querySelector('[data-add]').onclick = tambah;
    nav.onclick = (e) => { if (e.target.closest('a')) toggle(false); };
    const tab = (to, name, title) => `<a href="#/${to}"${to === id ? ' aria-current="page"' : ''}>${icon(name)}${title}</a>`;
    bar.innerHTML = tab('', 'home', 'Beranda') + tab('presensi', 'presensi', 'Presensi') + tab('jurnal', 'jurnal', 'Jurnal') + tab('nilai', 'nilai', 'Nilai') + `<button aria-expanded="false" aria-controls="nav">${icon('menu')}Menu</button>`;
    bar.querySelector('button').onclick = () => toggle(!nav.classList.contains('open'));
    nav.classList.remove('open');
  }
  function render() {
    draft.dirty = false;
    const [id, query] = location.hash.replace(/^#\/?/, '').split('?'); const mod = MODULES.find((m) => m.id === id);
    drawNav(id);
    if (id === 'akun' && !demo) accountPage(view, { me, store, rerender: render });
    else if (id === 'data') pages.data();
    else if (mod) pages.module(mod);
    else if (RECORDS.some((r) => r.id === id)) pages[id](new URLSearchParams(query));
    else pages.home();
    document.title = `${view.querySelector('h1')?.textContent ?? 'Aplikasi'} - Perangkat ajar`;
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
  catch (error) { view.innerHTML = `<h1>Belum bisa dibuka</h1><p>${esc(error.message)}</p><a class="btn" href="/app/">Muat ulang</a>`; }
}
