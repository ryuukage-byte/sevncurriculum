// needs = sumber langsung ('data' = Data Kelas). Urutan harus dari sumber ke turunan.
export const MODULES = [
  { id: 'alokasi-waktu', title: 'Alokasi Waktu', group: 'Persiapan', needs: ['data'] },
  { id: 'atp', title: 'ATP', group: 'Persiapan', needs: ['data'] },
  { id: 'prota', title: 'Program Tahunan', group: 'Persiapan', needs: ['data', 'atp'] },
  { id: 'promes', title: 'Program Semester', group: 'Persiapan', needs: ['data', 'atp'] },
  { id: 'silabus', title: 'Silabus', group: 'Persiapan', needs: ['data', 'atp'] },
  { id: 'kktp', title: 'KKTP', group: 'Persiapan', needs: ['data', 'atp'] },
  { id: 'modul-ajar', title: 'Modul Ajar', group: 'Mengajar', needs: ['data', 'atp'], ai: true },
  { id: 'lkpd', title: 'LKPD', group: 'Mengajar', needs: ['data', 'modul-ajar'], ai: true },
  { id: 'soal-harian', title: 'Soal Harian', group: 'Penilaian', needs: ['data', 'atp'], ai: true },
  { id: 'asesmen-sumatif', title: 'Asesmen Sumatif', group: 'Penilaian', needs: ['data', 'atp'], ai: true },
  { id: 'soal-semester', title: 'Soal Akhir Semester', group: 'Penilaian', needs: ['data', 'atp'], ai: true },
];
export const RECORDS = [
  { id: 'presensi', title: 'Presensi', group: 'Harian' },
  { id: 'jurnal', title: 'Jurnal Mengajar', group: 'Harian' },
  { id: 'nilai', title: 'Daftar Nilai', group: 'Penilaian' },
  { id: 'rapor', title: 'Deskripsi Rapor', group: 'Rapor' },
];
export const GROUPS = [['Persiapan', 'k-persiapan'], ['Mengajar', 'k-mengajar'], ['Harian', 'k-harian'], ['Penilaian', 'k-penilaian'], ['Rapor', 'k-rapor']];
