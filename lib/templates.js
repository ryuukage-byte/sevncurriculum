// Bentuk dokumen: { title, sections: [{ heading, items?: string[], table?: { head, rows } }] }
export function jadwal(tujuan, minggu, jp) {
  const n = tujuan.length;
  const total = minggu * jp;
  return tujuan.map((teks, i) => {
    const awal = Math.floor((i * minggu) / n) + 1;
    const akhir = Math.max(awal, Math.floor(((i + 1) * minggu) / n));
    const jumlah = n <= minggu ? (akhir - awal + 1) * jp : Math.floor(((i + 1) * total) / n) - Math.floor((i * total) / n);
    return { no: i + 1, teks, awal, akhir, jp: jumlah };
  });
}
const table = (heading, head, rows) => ({ heading, table: { head, rows: rows.map((r) => r.map(String)) } });
const mingguText = (r) => (r.awal === r.akhir ? `${r.awal}` : `${r.awal}-${r.akhir}`);
const aktif = (k) => jadwal(k.semester === '2' ? k.tujuan2 : k.tujuan1, k.minggu, k.jp);
const perTujuan = (k, fn) => aktif(k).map((r) => ({ heading: `Tujuan ${r.no}: ${r.teks}`, items: fn(r) }));
const soal = (r) => [
  `Jelaskan dengan kata-katamu sendiri: ${r.teks}.`,
  'Beri satu contoh dari kehidupan sehari-hari dan uraikan alasannya.',
  'Kunci: jawaban tepat, lengkap, dan disertai alasan. Skor 0-4 per butir.'];

const TEMPLATES = {
  'alokasi-waktu': ['Alokasi Waktu', (k) => [table('Perhitungan', ['Uraian', 'Jumlah'], [['Minggu efektif', k.minggu], ['JP per minggu', k.jp], ['Total JP semester', k.minggu * k.jp]])]],
  atp: ['Alur Tujuan Pembelajaran', (k) => [table(`Semester ${k.semester}`, ['No', 'Tujuan pembelajaran', 'JP'], aktif(k).map((r) => [r.no, r.teks, r.jp]))]],
  prota: ['Program Tahunan', (k) => [['1', k.tujuan1], ['2', k.tujuan2]].map(([s, list]) => list.length
    ? table(`Semester ${s}`, ['No', 'Tujuan pembelajaran', 'JP'], jadwal(list, k.minggu, k.jp).map((r) => [r.no, r.teks, r.jp]))
    : { heading: `Semester ${s}`, items: ['Tujuan semester ini belum diisi di Data Kelas.'] })],
  promes: ['Program Semester', (k) => [table(`Semester ${k.semester}`, ['Minggu', 'Tujuan pembelajaran', 'JP'], aktif(k).map((r) => [mingguText(r), r.teks, r.jp]))]],
  silabus: ['Silabus', (k) => [table(`Semester ${k.semester}`, ['Tujuan', 'Kegiatan', 'Penilaian', 'Waktu'], aktif(k).map((r) => [r.teks, 'Pengamatan, diskusi, latihan', 'Lisan, tertulis, atau unjuk kerja', `${r.jp} JP`]))]],
  kktp: ['Kriteria Ketercapaian Tujuan Pembelajaran', (k) => {
    const t = k.tuntas; const bawah = Math.floor(t / 2); const atas = Math.ceil((t + 100) / 2);
    return [table('Interval nilai', ['Tujuan', 'Perlu bimbingan', 'Berkembang', 'Tercapai', 'Melampaui'],
      aktif(k).map((r) => [r.teks, `0-${bawah - 1}`, `${bawah}-${t - 1}`, `${t}-${atas - 1}`, `${atas}-100`]))];
  }],
  'modul-ajar': ['Modul Ajar', (k) => perTujuan(k, (r) => [`Waktu: ${r.jp} JP, minggu ${mingguText(r)}.`, 'Pembuka: apersepsi dan pertanyaan pemantik.', `Inti: murid mengamati contoh, berdiskusi, lalu berlatih untuk ${r.teks}.`, 'Penutup: simpulan, refleksi, dan tindak lanjut.', 'Asesmen: pengamatan proses dan tugas singkat.'])],
  lkpd: ['Lembar Kerja Peserta Didik', (k) => perTujuan(k, () => ['Nama / kelompok: ____________________', 'Amati bahan yang diberikan guru, lalu catat tiga hal penting.', 'Diskusikan hasil catatan bersama kelompok.', 'Tulis simpulan kalian: ____________________'])],
  'soal-harian': ['Soal Harian', (k) => perTujuan(k, soal)],
  'asesmen-sumatif': ['Asesmen Sumatif', (k) => perTujuan(k, (r) => [`Tugas: hasilkan karya atau uraian yang menunjukkan ${r.teks}.`, 'Kriteria: ketepatan konsep, kelengkapan, dan cara menyampaikan.', `Batas tuntas: ${k.tuntas}.`])],
  'soal-semester': ['Soal Akhir Semester', (k) => [table('Kisi-kisi', ['No', 'Tujuan', 'Bentuk'], aktif(k).map((r) => [r.no, r.teks, 'Uraian'])), { heading: 'Soal', items: aktif(k).map((r) => `${r.no}. Uraikan dan beri contoh: ${r.teks}.`) }, { heading: 'Kunci', items: ['Skor 4: tepat dan lengkap. 3: tepat, kurang lengkap. 2: sebagian tepat. 1: ada upaya. 0: kosong.'] }]],
};
export const AI_MODULES = new Set(['modul-ajar', 'lkpd', 'soal-harian', 'asesmen-sumatif', 'soal-semester']);
export const canGenerate = (id) => Object.hasOwn(TEMPLATES, id);
export const titleOf = (id) => TEMPLATES[id][0];
export const fromTemplate = (id, kelas) => ({ title: titleOf(id), sections: TEMPLATES[id][1](kelas), sumber: 'templat' });

export function parseKelas(input) {
  const text = (v, max) => { const s = typeof v === 'string' ? v.trim() : ''; return s && s.length <= max ? s : null; };
  const whole = (v, min, max) => (Number.isInteger(v) && v >= min && v <= max ? v : null);
  const list = (v) => (Array.isArray(v) && v.length <= 20 && v.every((t) => text(t, 300)) ? v.map((t) => t.trim()) : null);
  const k = { kelas: text(input?.kelas, 40), mapel: text(input?.mapel, 80), semester: ['1', '2'].includes(input?.semester) ? input.semester : null,
    minggu: whole(input?.minggu, 1, 30), jp: whole(input?.jp, 1, 20), tuntas: whole(input?.tuntas, 10, 95), tujuan1: list(input?.tujuan1), tujuan2: list(input?.tujuan2) };
  if (Object.values(k).some((v) => v === null) || !(k.semester === '2' ? k.tujuan2 : k.tujuan1).length) return null;
  return k; // Field lain, misalnya nama murid, dibuang.
}
