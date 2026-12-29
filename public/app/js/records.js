export const STATUS = { H: 'Hadir', S: 'Sakit', I: 'Izin', A: 'Alpa' };
export const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10); };
export const tujuanAktif = (c) => (c.kelas ? (c.kelas.semester === '2' ? c.kelas.tujuan2 : c.kelas.tujuan1) : []);

export function rekapPresensi(c, bulan) {
  const days = Object.entries(c.presensi).filter(([d]) => d.startsWith(bulan)).map(([, v]) => v);
  return c.murid.map((m) => {
    const n = { H: 0, S: 0, I: 0, A: 0 };
    for (const day of days) if (Object.hasOwn(n, day[m.id])) n[day[m.id]]++;
    return { nama: m.nama, ...n };
  });
}
export function ringkasHari(c, tanggal) {
  const day = c.presensi[tanggal];
  if (!day) return 'Presensi belum diisi';
  const absen = c.murid.filter((m) => day[m.id] && day[m.id] !== 'H').map((m) => `${m.nama} (${STATUS[day[m.id]]})`);
  return absen.length ? 'Tidak hadir: ' + absen.join(', ') : 'Semua hadir';
}
export function rekapNilai(c) {
  const tujuan = tujuanAktif(c);
  return c.murid.map((m) => {
    const isi = tujuan.map((t) => ({ ...t, nilai: c.nilai[m.id]?.[t.id] ?? null }));
    const ada = isi.filter((t) => t.nilai !== null);
    return { id: m.id, nama: m.nama, isi, lengkap: ada.length === tujuan.length && ada.length > 0,
      akhir: ada.length ? Math.round(ada.reduce((s, t) => s + t.nilai, 0) / ada.length) : null };
  });
}
export function deskripsi(row, tuntas) {
  const ada = row.isi.filter((t) => t.nilai !== null);
  if (!ada.length) return 'Nilai belum diisi.';
  const capai = ada.filter((t) => t.nilai >= tuntas).sort((a, b) => b.nilai - a.nilai);
  const perlu = ada.filter((t) => t.nilai < tuntas).sort((a, b) => a.nilai - b.nilai);
  return [capai.length && `Menunjukkan penguasaan dalam ${capai.slice(0, 2).map((t) => t.teks).join(' serta ')}.`,
    perlu.length && `Perlu bimbingan dalam ${perlu.slice(0, 2).map((t) => t.teks).join(' serta ')}.`].filter(Boolean).join(' ');
}
