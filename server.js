import http from 'node:http';
import { mkdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { normalEmail, openAccounts } from './lib/accounts.js';
import { AI_MODULES, canGenerate, fromTemplate, parseKelas } from './lib/templates.js';
import { AiError, createAi } from './lib/ai.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, 'public');
// Berkas di luar public/ yang boleh dibaca browser.
const SHARED = { '/vendor/docx.mjs': path.join(HERE, 'node_modules/docx/dist/index.mjs'), '/vendor/templates.js': path.join(HERE, 'lib/templates.js') };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.woff2': 'font/woff2' };
const CSP = "default-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'";
const JOB_TTL = 15 * 60_000;

class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
const fail = (status, message) => { throw new HttpError(status, message); };

function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'Content-Type': TYPES['.json'], 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers });
  res.end(JSON.stringify(body));
}
async function readRaw(req) {
  const chunks = []; let size = 0;
  for await (const chunk of req) { size += chunk.length; if (size > 40_000) fail(413, 'Data terlalu besar.'); chunks.push(chunk); }
  return Buffer.concat(chunks);
}
function parse(raw) {
  let body; try { body = JSON.parse(raw); } catch { /* ditolak di bawah */ }
  return body && typeof body === 'object' ? body : fail(400, 'Permintaan tidak valid.');
}
function limiter() {
  const hits = new Map();
  return (key, max, ms) => {
    const now = Date.now();
    if (hits.size > 10_000) for (const [k, h] of hits) if (h.until < now) hits.delete(k);
    let h = hits.get(key);
    if (!h || h.until < now) hits.set(key, h = { n: 0, until: now + ms });
    if (++h.n > max) fail(429, 'Terlalu banyak percobaan. Coba lagi nanti.');
  };
}

export function createServer({ accounts, ai = null, aiLimit = 40, secureCookie = false, trustProxy = false }) {
  const jobs = new Map();
  const limit = limiter();
  const cookie = (token, maxAge) => ({ 'Set-Cookie': `sesi=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secureCookie ? '; Secure' : ''}` });
  const tokenOf = (req) => /(?:^|;\s*)sesi=([\w-]+)/.exec(req.headers.cookie ?? '')?.[1] ?? '';
  const ipOf = (req) => (trustProxy && req.headers['x-forwarded-for']?.split(',').at(-1).trim()) || req.socket.remoteAddress;

  function startJob(owner, work) {
    for (const [id, job] of jobs) if (Date.now() - job.at > JOB_TTL) jobs.delete(id);
    if (jobs.size >= 500) fail(429, 'Server sedang ramai. Coba sebentar lagi.');
    const id = randomUUID(); const job = { owner, at: Date.now(), status: 'running' };
    jobs.set(id, job);
    Promise.resolve().then(work).then((doc) => Object.assign(job, { status: 'ready', doc }), (error) => {
      if (!(error instanceof AiError)) console.error('job', error);
      Object.assign(job, { status: 'failed', message: error instanceof AiError ? error.message : 'Dokumen gagal disusun.' });
    });
    return id;
  }

  const credentials = (body) => {
    const email = normalEmail(body.email); const password = body.password;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 200) fail(400, 'Alamat email belum benar.');
    return { email, password: checkNew(password) };
  };
  const checkNew = (password) => (typeof password === 'string' && password.length >= 8 && password.length <= 200 ? password : fail(400, 'Kata sandi minimal 8 karakter.'));

  const routes = {
    'GET /api/me': (ctx) => send(ctx.res, 200, { user: ctx.user && { id: ctx.user.id, email: ctx.user.email }, ai: !!ai }),
    async 'POST /api/register'({ req, res }) {
      limit('daftar:' + ipOf(req), 20, 3600_000);
      const { email, password } = credentials(parse(await readRaw(req)));
      const user = await accounts.register(email, password) ?? fail(409, 'Email ini sudah terdaftar. Silakan masuk.');
      const s = accounts.startSession(user); send(res, 201, { ok: true }, cookie(s.token, s.maxAge));
    },
    async 'POST /api/login'({ req, res }) {
      const { email, password } = credentials(parse(await readRaw(req)));
      limit('masuk-ip:' + ipOf(req), 60, 900_000); limit('masuk:' + email, 10, 900_000);
      const user = await accounts.login(email, password) ?? fail(401, 'Email atau kata sandi salah.');
      const s = accounts.startSession(user); send(res, 200, { ok: true }, cookie(s.token, s.maxAge));
    },
    'POST /api/logout'({ req, res }) { accounts.endSession(tokenOf(req)); send(res, 200, { ok: true }, cookie('', 0)); },
    async 'POST /api/password'({ req, res, user }) {
      if (!user) fail(401, 'Silakan masuk dulu.');
      limit('sandi:' + user.id, 10, 900_000);
      const body = parse(await readRaw(req));
      if (!(await accounts.changePassword(user, String(body.current ?? ''), checkNew(body.next)))) fail(400, 'Kata sandi lama salah.');
      const s = accounts.startSession(user); send(res, 200, { ok: true }, cookie(s.token, s.maxAge));
    },
    async 'POST /api/jobs'({ req, res, user }) {
      const body = parse(await readRaw(req)); const demo = body.demo === true;
      if (demo) limit('demo:' + ipOf(req), 120, 3600_000);
      else { if (!user) fail(401, 'Silakan masuk dulu.'); limit('susun:' + user.id, 300, 3600_000); }
      const kelas = parseKelas(body.kelas);
      if (!canGenerate(body.moduleId) || !kelas) fail(400, 'Data kelas belum lengkap.');
      const useAi = !demo && body.ai === true && AI_MODULES.has(body.moduleId);
      if (useAi && !ai) fail(503, 'AI belum diatur di server.');
      if (useAi && !accounts.takeAiQuota(user, aiLimit)) fail(429, 'Batas AI hari ini tercapai. Pakai templat atau coba besok.');
      const id = startJob(demo ? null : user.id, () => (useAi ? ai(body.moduleId, kelas) : fromTemplate(body.moduleId, kelas)));
      send(res, 202, { id });
    },
  };

  async function serveFile(res, pathname) {
    const file = Object.hasOwn(SHARED, pathname) ? SHARED[pathname] : path.join(ROOT, pathname.endsWith('/') ? pathname + 'index.html' : pathname);
    if (!Object.hasOwn(SHARED, pathname) && !file.startsWith(ROOT + path.sep)) fail(403, 'Ditolak.');
    let data; try { data = await readFile(file); } catch { fail(404, 'Tidak ditemukan.'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'Content-Security-Policy': CSP });
    res.end(data);
  }

  return http.createServer(async (req, res) => {
    try {
      let pathname; try { pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { fail(400, 'URL tidak valid.'); }
      if (!pathname.startsWith('/api/')) return await serveFile(res, pathname);
      // Permintaan browser dari situs lain ditolak.
      if (req.method === 'POST' && req.headers.origin) {
        let host = ''; try { host = new URL(req.headers.origin).host; } catch { /* asal "null" */ }
        if (host !== req.headers.host) fail(403, 'Asal permintaan ditolak.');
      }
      const ctx = { req, res, user: accounts.userByToken(tokenOf(req)) };
      const job = req.method === 'GET' && /^\/api\/jobs\/([\w-]+)$/.exec(pathname);
      if (job) {
        const found = jobs.get(job[1]);
        if (!found || (found.owner !== null && found.owner !== ctx.user?.id)) fail(404, 'Pekerjaan tidak ditemukan.');
        return send(res, 200, { status: found.status, doc: found.doc, message: found.message });
      }
      const key = `${req.method} ${pathname}`;
      if (!Object.hasOwn(routes, key)) fail(404, 'Tidak ditemukan.');
      await routes[key](ctx);
    } catch (error) {
      if (!(error instanceof HttpError)) console.error(error);
      if (!res.headersSent) send(res, error.status ?? 500, { message: error instanceof HttpError ? error.message : 'Terjadi kesalahan.' });
      else res.end();
    }
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const env = process.env; const port = Number(env.PORT) || 4173;
  mkdirSync(path.join(HERE, 'data'), { recursive: true });
  const accounts = await openAccounts(path.join(HERE, 'data/app.db'));
  const ai = env.ANTHROPIC_API_KEY || env.AI_ENABLED === '1' ? createAi() : null;
  createServer({ accounts, ai, aiLimit: Number(env.AI_DAILY_LIMIT) || 40, secureCookie: env.COOKIE_SECURE === '1', trustProxy: env.TRUST_PROXY === '1' })
    .listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}  AI: ${ai ? 'aktif' : 'mati'}`));
}
