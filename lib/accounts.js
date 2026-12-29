import { DatabaseSync } from 'node:sqlite';
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
const SESSION_MS = 30 * 24 * 3600_000;
const sha = (value) => createHash('sha256').update(value).digest('hex');
export const normalEmail = (value) => String(value ?? '').trim().toLowerCase();

async function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  return salt + ':' + (await derive(password, salt, 32)).toString('hex');
}
async function checkPassword(password, stored) {
  const actual = await hashPassword(password, stored.split(':')[0]);
  return timingSafeEqual(Buffer.from(actual), Buffer.from(stored));
}

export async function openAccounts(file) {
  const db = new DatabaseSync(file);
  db.exec(`PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, pass TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS ai_usage (user_id INTEGER, day TEXT, n INTEGER NOT NULL, PRIMARY KEY (user_id, day));`);
  const dummy = await hashPassword('tidak-dipakai'); // Menyamakan waktu untuk email yang tidak ada.
  const byEmail = db.prepare('SELECT * FROM users WHERE email = ?');
  const setPass = async (id, password) => {
    const pass = await hashPassword(password);
    db.prepare('UPDATE users SET pass = ? WHERE id = ?').run(pass, id);
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(id);
  };

  return {
    close: () => db.close(),
    async register(email, password) {
      const pass = await hashPassword(password);
      const { changes, lastInsertRowid } = db.prepare('INSERT OR IGNORE INTO users (email, pass) VALUES (?, ?)').run(email, pass);
      return changes ? { id: Number(lastInsertRowid), email } : null;
    },
    async login(email, password) {
      const user = byEmail.get(email);
      return (await checkPassword(password, user?.pass ?? dummy)) && user ? { id: user.id, email: user.email } : null;
    },
    async changePassword(user, current, next) {
      if (!(await checkPassword(current, byEmail.get(user.email).pass))) return false;
      await setPass(user.id, next);
      return true;
    },
    async resetPassword(email) {
      const user = byEmail.get(email);
      if (!user) return null;
      const password = randomBytes(9).toString('base64url');
      await setPass(user.id, password);
      return password;
    },
    startSession(user) {
      const token = randomBytes(32).toString('base64url');
      db.prepare('DELETE FROM sessions WHERE expires < ?').run(Date.now());
      db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(sha(token), user.id, Date.now() + SESSION_MS);
      return { token, maxAge: SESSION_MS / 1000 };
    },
    userByToken(token) {
      if (!token) return null;
      return db.prepare('SELECT u.id, u.email FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires > ?').get(sha(token), Date.now()) ?? null;
    },
    endSession: (token) => db.prepare('DELETE FROM sessions WHERE token = ?').run(sha(token)),
    takeAiQuota(user, limit) {
      const day = new Date().toISOString().slice(0, 10);
      return db.prepare(`INSERT INTO ai_usage VALUES (?, ?, 1) ON CONFLICT(user_id, day) DO UPDATE SET n = n + 1 WHERE n < ?`).run(user.id, day, limit).changes > 0;
    },
  };
}
