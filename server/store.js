// ユーザー・ログイン状態・自作マップの保存(SQLite)。
import { DatabaseSync } from 'node:sqlite';
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { cleanFace, FIRST_STAMPS } from '../public/shared/faces.js';

const kdf = promisify(scrypt);
const COST = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const SESSION_DAYS = 90;
export const MAX_MAPS = 30;
const sha = (t) => createHash('sha256').update(t).digest('hex');
const hash = (password, salt) => kdf(password.normalize('NFKC'), salt, 32, COST);

export class Store {
  constructor(file = ':memory:') {
    this.db = new DatabaseSync(file);
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY, login TEXT NOT NULL UNIQUE, salt BLOB NOT NULL, pass BLOB NOT NULL,
        name TEXT NOT NULL, icon TEXT NOT NULL, photo BLOB, photo_type TEXT, photo_rev INTEGER NOT NULL DEFAULT 0,
        created INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS sessions (
        token TEXT PRIMARY KEY, user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS maps (
        user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, id TEXT NOT NULL, body TEXT NOT NULL,
        updated INTEGER NOT NULL, PRIMARY KEY (user, id));
      CREATE TABLE IF NOT EXISTS stamps (
        id TEXT PRIMARY KEY, label TEXT NOT NULL, icon TEXT, image BLOB, image_type TEXT,
        active INTEGER NOT NULL DEFAULT 1, created INTEGER NOT NULL);
    `);
    if (this.one('PRAGMA user_version').user_version < 1) { // はじめのスタンプは1度だけ入れる。消したものが起動のたびに戻らないようにするため
      this.db.exec('PRAGMA user_version = 1');
      FIRST_STAMPS.forEach((s, i) => this.run('INSERT OR IGNORE INTO stamps (id, label, icon, created) VALUES (?, ?, ?, ?)', s.id, s.label, JSON.stringify(s.icon), i));
    }
    for (const s of FIRST_STAMPS) this.run('UPDATE stamps SET label = ?, icon = ? WHERE id = ?', s.label, JSON.stringify(s.icon), s.id);
    this.db.prepare('DELETE FROM sessions WHERE expires < ?').run(Date.now());
  }

  close() { this.db.close(); }
  one(sql, ...a) { return this.db.prepare(sql).get(...a); }
  run(sql, ...a) { return this.db.prepare(sql).run(...a); }

  async register(login, password, name, icon) {
    const salt = randomBytes(16);
    const pass = await hash(password, salt);
    const id = randomBytes(8).toString('hex');
    try {
      this.run('INSERT INTO users (id, login, salt, pass, name, icon, created) VALUES (?, ?, ?, ?, ?, ?, ?)',
        id, login, salt, pass, name, JSON.stringify(cleanFace(icon)), Date.now());
    } catch (e) {
      if (/UNIQUE/.test(e.message)) return null;
      throw e;
    }
    return id;
  }

  // 決まったIDとパスワードの管理者を用意する。データが消えたあとに他人がそのIDを取れないようにするため。
  async ensureAdmin(login, password) {
    const id = await this.register(login, password, '管理者', null);
    if (id) return;
    const salt = randomBytes(16);
    this.run('UPDATE users SET salt = ?, pass = ? WHERE login = ?', salt, await hash(password, salt), login);
  }

  async check(login, password) {
    const u = this.one('SELECT id, salt, pass FROM users WHERE login = ?', login);
    // 存在しないIDでも同じだけ計算し、応答時間でIDの有無が分からないようにする
    const got = await hash(password, u?.salt ?? Buffer.alloc(16));
    return u && timingSafeEqual(got, u.pass) ? u.id : null;
  }

  openSession(user) {
    const token = randomBytes(32).toString('base64url');
    this.run('INSERT INTO sessions VALUES (?, ?, ?)', sha(token), user, Date.now() + SESSION_DAYS * 864e5);
    return { token, maxAge: SESSION_DAYS * 86400 };
  }

  closeSession(token) { this.run('DELETE FROM sessions WHERE token = ?', sha(token)); }

  bySession(token) {
    if (!token) return null;
    const s = this.one('SELECT user FROM sessions WHERE token = ? AND expires > ?', sha(token), Date.now());
    return s ? this.user(s.user) : null;
  }

  user(id) {
    const u = this.one('SELECT id, login, name, icon, photo_rev, photo IS NOT NULL AS has FROM users WHERE id = ?', id);
    if (!u) return null;
    const icon = u.has ? { kind: 'photo', url: `/icon/${u.id}?v=${u.photo_rev}` } : cleanFace(JSON.parse(u.icon));
    return { id: u.id, login: u.login, name: u.name, icon };
  }

  setName(id, name) { this.run('UPDATE users SET name = ? WHERE id = ?', name, id); }
  setFace(id, icon) { this.run('UPDATE users SET icon = ?, photo = NULL, photo_type = NULL WHERE id = ?', JSON.stringify(cleanFace(icon)), id); }
  setPhoto(id, body, type) { this.run('UPDATE users SET photo = ?, photo_type = ?, photo_rev = photo_rev + 1 WHERE id = ?', body, type, id); }
  photo(id) { return this.one('SELECT photo, photo_type FROM users WHERE id = ? AND photo IS NOT NULL', id); }

  maps(user) { return this.db.prepare('SELECT body FROM maps WHERE user = ? ORDER BY updated DESC').all(user).map((r) => JSON.parse(r.body)); }
  saveMap(user, map) {
    const known = this.one('SELECT 1 AS y FROM maps WHERE user = ? AND id = ?', user, map.id);
    if (!known && this.one('SELECT COUNT(*) AS n FROM maps WHERE user = ?', user).n >= MAX_MAPS) return false;
    this.run('INSERT INTO maps VALUES (?, ?, ?, ?) ON CONFLICT (user, id) DO UPDATE SET body = excluded.body, updated = excluded.updated',
      user, map.id, JSON.stringify(map), Date.now());
    return true;
  }
  // 停止したスタンプも、チャットの履歴に残っているため画像は消さない
  stamps(all = false) {
    return this.db.prepare(`SELECT id, label, icon, active FROM stamps ${all ? '' : 'WHERE active = 1'} ORDER BY created`).all().map((s) => ({
      id: s.id, label: s.label, icon: s.icon ? cleanFace(JSON.parse(s.icon)) : { kind: 'photo', url: `/stamp/${s.id}` }, ...(all && { active: !!s.active }),
    }));
  }
  addStamp(label, { icon, image }) {
    this.run('INSERT INTO stamps (id, label, icon, image, image_type, created) VALUES (?, ?, ?, ?, ?, ?)',
      randomBytes(8).toString('hex'), label, image ? null : JSON.stringify(cleanFace(icon)), image?.body ?? null, image?.type ?? null, Date.now());
  }
  setStamp(id, active) { this.run('UPDATE stamps SET active = ? WHERE id = ?', active ? 1 : 0, id); }
  deleteStamp(id) { this.run('DELETE FROM stamps WHERE id = ?', id); }
  stampImage(id) { return this.one('SELECT image AS photo, image_type AS photo_type FROM stamps WHERE id = ? AND image IS NOT NULL', id); }

  deleteMap(user, id) { this.run('DELETE FROM maps WHERE user = ? AND id = ?', user, id); }
}
