export async function call(url, body) {
  let res;
  try { res = await fetch(url, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
  catch { throw new Error('Tidak tersambung ke server.'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || 'Server tidak merespons.');
  return data;
}
// Hanya field ini yang dikirim: tanpa nama murid, guru, atau sekolah.
export function payload(k) {
  const { kelas, mapel, semester, minggu, jp, tuntas } = k;
  return { kelas, mapel, semester, minggu, jp, tuntas, tujuan1: k.tujuan1.map((t) => t.teks), tujuan2: k.tujuan2.map((t) => t.teks) };
}
export async function generateDoc(moduleId, kelas, { ai, demo }) {
  if (!ai) { // Templat disusun di browser, jadi tetap jalan tanpa server.
    const { fromTemplate, parseKelas } = await import('/vendor/templates.js');
    const data = parseKelas(payload(kelas));
    if (!data) throw new Error('Data kelas belum lengkap.');
    return fromTemplate(moduleId, data);
  }
  const { id } = await call('/api/jobs', { moduleId, kelas: payload(kelas), ai, demo });
  const end = Date.now() + 9 * 60_000;
  for (let wait = 250; Date.now() < end; wait = Math.min(wait * 1.5, 4000)) {
    await new Promise((r) => setTimeout(r, wait));
    const job = await call('/api/jobs/' + id);
    if (job.status === 'ready') return job.doc;
    if (job.status === 'failed') throw new Error(job.message);
  }
  throw new Error('Penyusunan terlalu lama. Coba lagi.');
}
