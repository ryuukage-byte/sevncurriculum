// Penyusun RPP per bab, tanpa AI. Kegiatan dan penilaian dipilih dari kata kerja di awal tujuan.
export const MAKS_PERTEMUAN = 24;
export const ASPEK = ['Pengetahuan', 'Keterampilan', 'Sikap'];

const KATA = {
  praktik: 'mengukur melakukan mempraktikkan menggunakan membuat merancang menyajikan menulis membaca menggambar menyusun memperagakan mendemonstrasikan menyanyikan memainkan mempresentasikan menceritakan melafalkan mengoperasikan menghasilkan',
  hitung: 'menghitung menyelesaikan menentukan menerapkan memecahkan mengonversi membuktikan',
  analisis: 'membedakan membandingkan menganalisis mengelompokkan mengklasifikasikan menyimpulkan mengevaluasi menilai menghubungkan mengaitkan mengurutkan menafsirkan menelaah',
};
const JENIS = new Map(Object.entries(KATA).flatMap(([jenis, kata]) => kata.split(' ').map((k) => [k, jenis])));

const INTI = {
  paham: {
    kenal: (t) => [`Murid mengamati gambar, video, atau benda nyata tentang ${t}, lalu mencatat hal penting.`, `Guru menjelaskan gagasan pokok ${t} dengan contoh sehari-hari.`, 'Murid menjelaskan ulang kepada teman sebangku dengan kata-kata sendiri.'],
    latih: (t) => [`Murid membuat peta konsep tentang ${t} secara berkelompok.`, 'Kelompok bertukar peta konsep dan saling memberi masukan.', 'Murid mengerjakan latihan, lalu membahas jawaban yang sering keliru.'],
    dalam: (t) => [`Murid mencari contoh ${t} di lingkungan sekitar.`, 'Murid menulis penjelasan singkat beserta contohnya.', 'Beberapa murid menyampaikan hasilnya dan menjawab pertanyaan teman.'],
  },
  analisis: {
    kenal: (t) => [`Murid mengamati beberapa contoh yang berkaitan dengan ${t}.`, 'Berpasangan, murid mencatat persamaan dan perbedaannya dalam tabel.', 'Guru membimbing murid merumuskan ciri pembedanya.'],
    latih: (t) => [`Kelompok mengurutkan kartu contoh tentang ${t} dan menulis alasannya.`, 'Kelompok lain memeriksa dan menanggapi alasan itu.', 'Kelas menyepakati jawaban bersama guru.'],
    dalam: (t) => [`Murid menerima kasus baru tentang ${t}.`, 'Murid menulis simpulan yang didukung bukti dari kasus.', 'Kelas membandingkan simpulan yang berbeda dan alasannya.'],
  },
  hitung: {
    kenal: (t) => [`Guru menyajikan masalah sehari-hari tentang ${t}.`, 'Guru memperagakan langkah penyelesaian sambil menjelaskan alasannya.', 'Murid menyelesaikan satu soal serupa bersama guru.'],
    latih: (t) => [`Murid mengerjakan soal bertingkat tentang ${t}, dari mudah ke sulit.`, 'Berpasangan, murid mencocokkan langkah dan mencari letak kesalahan.', 'Guru membahas kesalahan yang paling sering muncul.'],
    dalam: (t) => [`Kelompok memecahkan masalah baru yang memakai ${t}.`, 'Kelompok menuliskan cara dan alasan memilih cara itu.', 'Dua kelompok dengan cara berbeda menjelaskan hasilnya.'],
  },
  praktik: {
    kenal: (t) => [`Guru memperagakan langkah kerja untuk ${t}.`, 'Murid mencatat urutan langkah dan hal yang perlu diperhatikan.', 'Murid mencoba langkah pertama dengan bimbingan guru.'],
    latih: (t) => [`Kelompok mempraktikkan ${t} secara bergantian.`, 'Murid mencatat hasil dan kendala.', 'Guru berkeliling dan memberi umpan balik langsung.'],
    dalam: (t) => [`Murid melakukan ${t} secara mandiri.`, 'Murid membandingkan hasilnya dengan daftar periksa.', 'Murid memperbaiki bagian yang belum sesuai.'],
  },
};
INTI.semua = (jenis, t) => [...INTI[jenis].kenal(t).slice(0, 2), INTI[jenis].latih(t)[0]];
const CEK = {
  paham: 'Tiket keluar: murid menjawab satu pertanyaan tentang bahasan hari ini.', analisis: 'Tabel atau catatan murid: ketepatan pembeda dan alasannya.',
  hitung: 'Latihan singkat 3 soal: ketepatan langkah dan hasil.', praktik: 'Pengamatan praktik dengan daftar periksa langkah kerja.',
};
const TEKNIK = {
  Pengetahuan: { paham: 'Tes tertulis uraian', analisis: 'Tes tertulis berbasis kasus', hitung: 'Tes tertulis soal bertingkat', praktik: 'Kuis tentang langkah kerja' },
  Keterampilan: { paham: 'Presentasi atau peta konsep', analisis: 'Laporan hasil pengamatan', hitung: 'Pemecahan masalah sehari-hari', praktik: 'Unjuk kerja dengan daftar periksa' },
};
const LABEL = { kenal: 'konsep dasar', latih: 'latihan', dalam: 'pendalaman' };

const besar = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const gabung = (list) => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} dan ${list.at(-1)}`);

/** "Murid mampu menjelaskan wujud zat." menjadi { teks, objek: "wujud zat", jenis: "paham" }. */
export function baca(tujuan) {
  const isi = tujuan.trim().replace(/^(murid|siswa|peserta didik)\s+(mampu|dapat|bisa)\s+/i, '').replace(/\.+$/, '');
  const [kata, ...sisa] = isi.split(/\s+/); const kunci = kata.toLowerCase(); const kerja = JENIS.has(kunci) || /^(me|ber)/.test(kunci);
  return { teks: kerja ? kunci + isi.slice(kata.length) : isi, objek: kerja && sisa.length ? sisa.join(' ') : isi, jenis: JENIS.get(kunci) ?? 'paham' };
}

/** Membagi n pertemuan menurut bobot, minimal satu untuk tiap bagian (n >= jumlah bagian). */
export function bagi(bobot, n) {
  const total = bobot.reduce((a, b) => a + b, 0); const sisa = n - bobot.length;
  const ideal = bobot.map((b) => 1 + (total ? b / total : 1 / bobot.length) * sisa); const hasil = ideal.map(Math.floor);
  const urut = ideal.map((x, i) => [x - hasil[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let k = 0, kurang = n - hasil.reduce((a, b) => a + b, 0); k < kurang; k++) hasil[urut[k][1]]++;
  return hasil;
}
export const saranPertemuan = (jatah, jp) => Math.min(MAKS_PERTEMUAN, Math.max(1, Math.floor(jatah / jp)));

export function waktu(jp, menit) {
  const total = jp * menit; const lima = (x) => Math.max(5, Math.round(x / 5) * 5);
  const buka = lima(total * 0.15); const tutup = lima(total * 0.1);
  return { total, buka, tutup, inti: total - buka - tutup };
}

function petak(tujuan, n) {
  const T = tujuan.length;
  if (n < T) return Array.from({ length: n }, (_, i) => {
    const grup = tujuan.slice(Math.floor((i * T) / n), Math.floor(((i + 1) * T) / n));
    const topik = gabung(grup.flatMap((t) => (t.bahasan.length ? t.bahasan : [t.objek])));
    return { tujuan: grup.map((t) => t.teks), jenis: grup[0].jenis, tahap: 'semua', topik, bahasan: besar(topik) };
  });
  const jatah = bagi(tujuan.map((t) => t.jp), n);
  return tujuan.flatMap((t, i) => {
    const m = jatah[i]; const topik = t.bahasan.length ? t.bahasan : [t.objek]; const p = topik.length; const dasar = { tujuan: [t.teks], jenis: t.jenis };
    if (p >= m) return Array.from({ length: m }, (_, j) => { const isi = gabung(topik.slice(Math.floor((j * p) / m), Math.floor(((j + 1) * p) / m))); return { ...dasar, tahap: 'semua', topik: isi, bahasan: besar(isi) }; });
    return bagi(topik.map(() => 1), m).flatMap((s, a) => Array.from({ length: s }, (_, j) => {
      const tahap = s === 1 ? 'semua' : j === 0 ? 'kenal' : j === s - 1 && s > 2 ? 'dalam' : 'latih';
      const label = tahap === 'semua' ? '' : `: ${LABEL[tahap]}${tahap === 'latih' && s > 3 ? ` ${j}` : ''}`;
      return { ...dasar, tahap, topik: topik[a], bahasan: besar(topik[a]) + label };
    }));
  });
}

/** tujuan: [{ teks, jp, bahasan: string[] }]. Hasilnya draf yang bisa diubah guru. */
export function susunRpp({ tujuan, jumlah, ulasan, aspek, tuntas }) {
  const daftar = tujuan.map((t) => ({ ...t, ...baca(t.teks) })); const pakaiUlasan = ulasan && jumlah > 1;
  const isi = petak(daftar, pakaiUlasan ? jumlah - 1 : jumlah).map((p) => ({
    bahasan: p.bahasan, tujuan: p.tujuan, inti: p.tahap === 'semua' ? INTI.semua(p.jenis, p.topik) : INTI[p.jenis][p.tahap](p.topik), penilaian: [CEK[p.jenis]] }));
  if (pakaiUlasan) isi.push({ bahasan: 'Ulasan dan penilaian bab', tujuan: daftar.map((t) => t.teks), penilaian: ['Penilaian akhir bab sesuai tabel penilaian.'],
    inti: ['Murid mengulas isi bab dan menanyakan bagian yang belum jelas.', 'Murid mengerjakan penilaian akhir bab.', 'Guru membahas jawaban, lalu memberi bimbingan atau pengayaan sesuai hasil.'] });
  return {
    capaian: daftar.map((t) => `Murid mampu ${t.teks}.`),
    pertemuan: isi.map((p, i) => ({ ...p,
      pembuka: [i ? 'Murid mengingat kembali bahasan pertemuan sebelumnya, lalu guru menyampaikan tujuan hari ini.' : 'Guru menyampaikan capaian bab dan menanyakan hal yang sudah diketahui murid.'],
      penutup: [i === isi.length - 1 ? 'Murid menulis refleksi belajar selama satu bab.' : 'Murid menulis satu hal yang dipahami dan satu hal yang masih membingungkan.'] })),
    penilaian: aspek.flatMap((a) => (a === 'Sikap'
      ? [{ aspek: a, dinilai: 'Kerja sama dan tanggung jawab saat kegiatan kelompok', teknik: 'Pengamatan guru', target: 'Tampak di sebagian besar pertemuan' }]
      : daftar.map((t) => ({ aspek: a, dinilai: besar(t.teks), teknik: TEKNIK[a][t.jenis], target: `Nilai minimal ${tuntas}` })))),
  };
}

export function rppDoc(r, kelas) {
  const w = waktu(r.jp, r.menit); const n = r.pertemuan.length;
  const baris = (nama, list, menit) => list.map((x, i) => [i ? '' : nama, x, i || !menit ? '' : `${menit} menit`]);
  return { title: 'Rencana Pelaksanaan Pembelajaran', kelas: { ...kelas, semester: r.semester }, sections: [
    { heading: `Bab: ${r.bab}`, items: [`Waktu: ${n} pertemuan, masing-masing ${r.jp} JP (${w.total} menit). Total ${n * r.jp} JP.`] },
    { heading: 'Capaian bab', items: r.capaian },
    { heading: 'Rencana pertemuan', table: { head: ['Pertemuan', 'Bahasan', 'Tujuan'], rows: r.pertemuan.map((p, i) => [i + 1, p.bahasan, p.tujuan.length === r.tujuan.length && n > 1 && r.tujuan.length > 1 ? 'Semua tujuan bab' : besar(p.tujuan.join('; '))]) } },
    ...r.pertemuan.map((p, i) => ({ heading: `Pertemuan ${i + 1}: ${p.bahasan}`, table: { head: ['Tahap', 'Kegiatan', 'Waktu'], rows: [...baris('Pembuka', p.pembuka, w.buka), ...baris('Inti', p.inti, w.inti), ...baris('Penutup', p.penutup, w.tutup), ...baris('Penilaian', p.penilaian)] } })),
    ...(r.penilaian.length ? [{ heading: 'Penilaian bab', table: { head: ['Aspek', 'Yang dinilai', 'Teknik', 'Target'], rows: r.penilaian.map((p) => [p.aspek, p.dinilai, p.teknik, p.target]) } }] : []),
  ] };
}
