// 遊ぶ人の名前とアイコン、管理者のログイン状態、スタンプの保存(SQLite)。
// 名前とアイコンと自作マップの控えは遊ぶ人の端末にあり、ここが空になっても端末から作り直される。
import { DatabaseSync } from 'node:sqlite';
import { createHash, randomBytes } from 'node:crypto';
import { cleanFace, FIRST_STAMPS } from '../public/shared/faces.js';
import { cleanWear } from '../public/shared/wear.js';

const SESSION_DAYS = 90;
const sha = (t) => createHash('sha256').update(t).digest('hex');

export class Store {
  constructor(file = ':memory:') {
    this.db = new DatabaseSync(file);
    // 版2より前は、IDとパスワードで登録する形だった。その登録とマップは使わないので作り直す
    if (this.one('PRAGMA user_version').user_version < 2) this.db.exec('DROP TABLE IF EXISTS maps; DROP TABLE IF EXISTS sessions; DROP TABLE IF EXISTS users');
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY, name TEXT NOT NULL, icon TEXT NOT NULL, photo BLOB, photo_type TEXT, photo_rev INTEGER NOT NULL DEFAULT 0,
        wear TEXT NOT NULL DEFAULT '{}', created INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS sessions (
        token TEXT PRIMARY KEY, user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, admin INTEGER NOT NULL DEFAULT 0, expires INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS stamps (
        id TEXT PRIMARY KEY, label TEXT NOT NULL, icon TEXT, image BLOB, image_type TEXT,
        active INTEGER NOT NULL DEFAULT 1, created INTEGER NOT NULL);
    `);
    if (this.one('PRAGMA user_version').user_version < 1) { // はじめのスタンプは1度だけ入れる。消したものが起動のたびに戻らないようにするため
      FIRST_STAMPS.forEach((s, i) => this.run('INSERT OR IGNORE INTO stamps (id, label, icon, created) VALUES (?, ?, ?, ?)', s.id, s.label, JSON.stringify(s.icon), i));
    }
    if (!this.one("SELECT 1 AS ok FROM pragma_table_info('users') WHERE name = 'wear'")) this.db.exec("ALTER TABLE users ADD COLUMN wear TEXT NOT NULL DEFAULT '{}'");
    this.db.exec('PRAGMA user_version = 2');
    this.refreshFirst();
    this.db.prepare('DELETE FROM sessions WHERE expires < ?').run(Date.now());
    this.run('DELETE FROM users WHERE id NOT IN (SELECT user FROM sessions)');
  }

  close() { this.db.close(); }
  one(sql, ...a) { return this.db.prepare(sql).get(...a); }
  run(sql, ...a) { return this.db.prepare(sql).run(...a); }

  addUser(name, icon) {
    const id = randomBytes(8).toString('hex');
    this.run('INSERT INTO users (id, name, icon, created) VALUES (?, ?, ?, ?)', id, name, JSON.stringify(cleanFace(icon)), Date.now());
    return id;
  }

  openSession(user, admin = false) {
    const token = randomBytes(32).toString('base64url');
    this.run('INSERT INTO sessions (token, user, admin, expires) VALUES (?, ?, ?, ?)', sha(token), user, admin ? 1 : 0, Date.now() + SESSION_DAYS * 864e5);
    return { token, maxAge: SESSION_DAYS * 86400 };
  }

  closeSession(token) { this.run('DELETE FROM sessions WHERE token = ?', sha(token)); }

  bySession(token) {
    if (!token) return null;
    const s = this.one('SELECT user, admin FROM sessions WHERE token = ? AND expires > ?', sha(token), Date.now());
    const u = s && this.user(s.user);
    return u ? { ...u, admin: !!s.admin } : null;
  }

  user(id) {
    const u = this.one('SELECT id, name, icon, wear, photo_rev, photo IS NOT NULL AS has FROM users WHERE id = ?', id);
    if (!u) return null;
    const icon = u.has ? { kind: 'photo', url: `/icon/${u.id}?v=${u.photo_rev}` } : cleanFace(JSON.parse(u.icon));
    const { frame, ...rest } = cleanWear(JSON.parse(u.wear));
    return { id: u.id, name: u.name, icon: { ...icon, frame }, ...rest };
  }

  setName(id, name) { this.run('UPDATE users SET name = ? WHERE id = ?', name, id); }
  setWear(id, wear) { this.run('UPDATE users SET wear = ? WHERE id = ?', JSON.stringify(cleanWear(wear)), id); }
  setFace(id, icon) { this.run('UPDATE users SET icon = ?, photo = NULL, photo_type = NULL WHERE id = ?', JSON.stringify(cleanFace(icon)), id); }
  setPhoto(id, body, type) { this.run('UPDATE users SET photo = ?, photo_type = ?, photo_rev = photo_rev + 1 WHERE id = ?', body, type, id); }
  photo(id) { return this.one('SELECT photo, photo_type FROM users WHERE id = ? AND photo IS NOT NULL', id); }

  refreshFirst() { for (const s of FIRST_STAMPS) this.run('UPDATE stamps SET label = ?, icon = ? WHERE id = ?', s.label, JSON.stringify(s.icon), s.id); }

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
  // 外の保存先に置く控え
  dumpStamps() {
    return this.db.prepare('SELECT * FROM stamps ORDER BY created').all().map((s) => ({
      id: s.id, label: s.label, active: !!s.active, created: s.created, ...(s.image ? { type: s.image_type, image: s.image } : { icon: JSON.parse(s.icon) }),
    }));
  }
  restoreStamps(list) {
    this.db.exec('BEGIN');
    try {
      this.run('DELETE FROM stamps');
      for (const s of list) {
        this.run('INSERT OR IGNORE INTO stamps (id, label, icon, image, image_type, active, created) VALUES (?, ?, ?, ?, ?, ?, ?)',
          s.id, s.label, s.image ? null : JSON.stringify(cleanFace(s.icon)), s.image ?? null, s.image ? s.type : null, s.active === false ? 0 : 1, Number(s.created) || 0);
      }
      this.refreshFirst();
      this.db.exec('COMMIT');
    } catch (e) { this.db.exec('ROLLBACK'); throw e; }
  }
  stampImage(id) { return this.one('SELECT image AS photo, image_type AS photo_type FROM stamps WHERE id = ? AND image IS NOT NULL', id); }
}
