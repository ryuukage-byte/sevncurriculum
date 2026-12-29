import { fromTemplate, jadwal, parseKelas } from '/vendor/templates.js';
import { docHtml, esc } from '/app/js/word.js';
import { icon } from '/app/js/ui.js';

document.querySelectorAll('[data-icon]').forEach((el) => { el.outerHTML = icon(el.dataset.icon); });

const form = document.getElementById('try');
const paper = document.getElementById('paper');
let active = 'promes';

function draw() {
  const f = Object.fromEntries(new FormData(form));
  const kelas = parseKelas({ kelas: f.kelas, mapel: f.mapel, semester: '1', minggu: Number(f.minggu), jp: Number(f.jp), tuntas: 70, tujuan1: f.tujuan.split('\n').map((t) => t.trim()).filter(Boolean), tujuan2: [] });
  if (!kelas) { paper.innerHTML = '<p>Isi kelas, mata pelajaran, 1-30 minggu, 1-20 JP, dan 1-20 tujuan untuk melihat dokumennya.</p>'; return; }
  document.getElementById('nama-kelas').textContent = `${kelas.kelas} ${kelas.mapel}`;
  document.getElementById('waktu-kelas').textContent = `${kelas.minggu} minggu, ${kelas.minggu * kelas.jp} JP`;
  document.getElementById('peta').innerHTML = jadwal(kelas.tujuan1, kelas.minggu, kelas.jp).map((r) => `<li><i>${r.no}</i><span>${esc(r.teks)}<small>Minggu ${r.awal === r.akhir ? r.awal : `${r.awal}-${r.akhir}`}, ${r.jp} JP</small></span></li>`).join('');
  const doc = fromTemplate(active, kelas);
  // Contoh cukup dua bagian pertama agar halaman tetap ringkas.
  paper.innerHTML = docHtml({ ...doc, sections: doc.sections.slice(0, 2), kelas });
}
form.addEventListener('input', draw);
form.addEventListener('submit', (e) => e.preventDefault());
document.querySelectorAll('[data-doc]').forEach((button, _, all) => button.addEventListener('click', () => {
  active = button.dataset.doc;
  all.forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
  draw();
}));
draw();

const config = await (await fetch('/config.json')).json();
document.querySelectorAll('[data-brand]').forEach((el) => { el.textContent = config.brand; });
