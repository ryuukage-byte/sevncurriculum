const PATHS = {
  rpp: '<path d="M10 6h10M10 12h10M10 18h10M4 6h2M4 12h2M4 18h2"/>', check: '<path d="M4 12.5l5 5L20 6.5"/>', warn: '<path d="M12 4L2.5 20h19L12 4zM12 10v4M12 17.2v.1"/>', bawah: '<path d="M5 9l7 7 7-7"/>', left: '<path d="M15 5l-7 7 7 7"/>', right: '<path d="M9 5l7 7-7 7"/>',
  home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>', data: '<path d="M4 5h16v14H4zM8 9h8M8 12h8M8 15h5"/>', dokumen: '<path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6"/>', rapor: '<path d="M12 6c-3-2-6-2-9-1v13c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v13"/>', akun: '<path d="M12 4a4 4 0 100 8 4 4 0 000-8zM4 20c1-7 15-7 16 0"/>', jam: '<path d="M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 2"/>', tujuan: '<path d="M6 21V4h12l-3 4 3 4H6"/>', tambah: '<path d="M12 5v14M5 12h14"/>', presensi: '<path d="M4 5h16v15H4zM4 10h16M8 3v4M16 3v4M9 15l2 2 4-4"/>', nilai: '<path d="M4 4h16v16H4zM4 10h16M4 15h16M12 10v10"/>', jurnal: '<path d="M6 3h13v18H6zM6 3v18M10 8h5M10 12h5"/>', menu: '<path d="M4 6h16M4 12h16M4 18h16"/>' };
export const icon = (name) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${PATHS[name]}</svg>`;

let timer;
export function toast(text) {
  const el = document.getElementById('toast');
  el.textContent = text; el.classList.add('on');
  clearTimeout(timer); timer = setTimeout(() => el.classList.remove('on'), 3500);
}

// Isian yang belum disimpan. Halaman menandainya, main.js menjaganya saat pindah.
export const draft = { dirty: false };
export const leaveOk = () => !draft.dirty || confirm('Ada isian yang belum disimpan. Tinggalkan halaman ini?');
addEventListener('beforeunload', (e) => { if (draft.dirty) e.preventDefault(); });

// Judul halaman ditulis oleh tiap halaman, lalu dipindah ke banner.
export function naikkanJudul(view) {
  const h1 = view.querySelector('h1'); if (!h1) return;
  const ket = h1.nextElementSibling?.matches('p.muted') ? [h1.nextElementSibling] : [];
  document.getElementById('judul').replaceChildren(h1, ...ket);
}
