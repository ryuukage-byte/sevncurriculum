import { call } from './api.js';
import { esc, saveBlob } from './word.js';
import { naikkanJudul } from './ui.js';

const submit = (root, selector, fn) => root.querySelector(selector).addEventListener('submit', async (e) => {
  e.preventDefault(); const form = e.target; const status = form.querySelector('[role=status]'); const button = form.querySelector('button');
  button.disabled = true; status.textContent = ''; status.className = '';
  try { status.textContent = await fn(Object.fromEntries(new FormData(form)), form) ?? ''; } catch (error) { status.textContent = error.message; status.className = 'bad'; } finally { button.disabled = false; }
});

export function loginPage(view, mode = 'login') {
  const daftar = mode === 'register';
  view.innerHTML = `<h1>${daftar ? 'Buat akun' : 'Masuk'}</h1><form class="sheet"><label>Email<input name="email" type="email" autocomplete="email" required></label><label>Kata sandi<input name="password" type="password" minlength="8" autocomplete="${daftar ? 'new-password' : 'current-password'}" required></label>${daftar ? '<p class="muted">Minimal 8 karakter.</p>' : ''}
    <p class="actions"><button class="btn">${daftar ? 'Buat akun' : 'Masuk'}</button></p><p role="status"></p></form><p><button class="link" data-switch>${daftar ? 'Sudah punya akun? Masuk' : 'Belum punya akun? Daftar'}</button></p><p><a href="/app/?demo=1">Coba demo tanpa akun</a></p>`;
  naikkanJudul(view);
  view.querySelector('[data-switch]').onclick = () => loginPage(view, daftar ? 'login' : 'register');
  submit(view, 'form', async (f) => { await call('/api/' + mode, f); location.reload(); });
}

export function accountPage(view, { me, store, rerender }) {
  const akun = !!me.user.email;
  view.innerHTML = `<h1>Akun dan cadangan</h1>${store.isBroken() ? '<p class="notice">Data tersimpan tidak terbaca. Pulihkan dari berkas cadangan.</p>' : ''}<p>${akun ? `Masuk sebagai ${esc(me.user.email)}` : 'Versi ini berjalan tanpa akun.'}</p>
    <section class="sheet"><h2>Cadangan</h2><p>Data kelas hanya ada di browser ini. Simpan cadangan sebelum pindah perangkat atau membersihkan browser.</p><p class="actions"><button class="btn" data-backup>Unduh cadangan</button></p><p class="muted">Berkas ini berisi nama murid dan nilai. Simpan di tempat aman.</p>
    <form id="restore"><label>Pulihkan dari berkas<input name="file" type="file" accept=".json,application/json" required></label><p class="actions"><button class="btn alt">Pulihkan</button></p><p role="status"></p></form>
    </section>${akun ? `<section class="sheet"><h2>Kata sandi</h2><form id="pass" class="grid"><label>Kata sandi lama<input name="current" type="password" autocomplete="current-password" required></label><label>Kata sandi baru<input name="next" type="password" minlength="8" autocomplete="new-password" required></label><div class="actions"><button class="btn alt">Ganti kata sandi</button><p role="status"></p></div></form></section>
    <section class="sheet"><h2>Keluar</h2><p>Data kelas tetap tersimpan di browser ini. Di komputer bersama, unduh cadangan lalu hapus data browser.</p><button class="btn alt" data-out>Keluar</button></section>` : ''}`;
  view.querySelector('[data-backup]').onclick = () => saveBlob(new Blob([store.backup()], { type: 'application/json' }), `cadangan-${new Date().toISOString().slice(0, 10)}.json`);
  submit(view, '#restore', async (f) => {
    const text = await f.file.text();
    if (!confirm('Semua kelas di browser ini akan diganti dengan isi cadangan. Lanjutkan?')) return 'Dibatalkan.';
    store.restore(text); location.hash = '#/'; rerender();
  });
  if (!akun) return;
  submit(view, '#pass', async (f, form) => { await call('/api/password', f); form.reset(); return 'Kata sandi sudah diganti.'; });
  view.querySelector('[data-out]').onclick = async () => { try { await call('/api/logout', {}); } finally { location.replace('/app/'); } };
}
