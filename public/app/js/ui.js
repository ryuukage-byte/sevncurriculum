const PATHS = {
  check: '<path d="M4 12.5l5 5L20 6.5"/>', warn: '<path d="M12 4L2.5 20h19L12 4zM12 10v4M12 17.2v.1"/>', left: '<path d="M15 5l-7 7 7 7"/>', right: '<path d="M9 5l7 7-7 7"/>',
  home: '<path d="M3 7h7l2 3h9v10H3z"/>', presensi: '<path d="M4 5h16v15H4zM4 10h16M8 3v4M16 3v4M9 15l2 2 4-4"/>', nilai: '<path d="M4 4h16v16H4zM4 10h16M4 15h16M12 10v10"/>', jurnal: '<path d="M6 3h13v18H6zM6 3v18M10 8h5M10 12h5"/>', menu: '<path d="M4 6h16M4 12h16M4 18h16"/>' };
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
