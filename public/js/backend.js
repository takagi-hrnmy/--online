// サーバーとのやりとり。体験版では同じ形の処理を端末の中だけで行う。
import { Room } from '../shared/room.js';
import { cleanMap } from '../shared/map.js';
import { cleanFace, FIRST_STAMPS } from '../shared/faces.js';

async function call(path, body) {
  let res;
  try {
    res = await fetch(`/api/${path}`, body === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout?.(90000) });
  } catch { throw new Error('サーバーにつながりません。通信の状態を確かめてください'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error ?? 'うまくいきませんでした'), { status: res.status });
  return data;
}

export class OnlineBackend {
  me() { return call('me').then((r) => { this.notice = r.notice; return r.user; }); }
  register(v) { return call('register', v).then((r) => r.user); }
  login(v) { return call('login', v).then((r) => r.user); }
  logout() { return call('logout', {}); }
  saveProfile(v) { return call('profile', v).then((r) => r.user); }
  maps() { return call('maps').then((r) => r.maps); }
  saveMap(map) { return call('maps', { map }).then((r) => r.map); }
  deleteMap(id) { return call('maps/delete', { id }); }
  adminStamps() { return call('admin/stamps').then((r) => r.stamps); }
  addStamp(v) { return call('admin/stamps', v).then((r) => r.stamps); }
  setStamp(id, active) { return call('admin/stamps/active', { id, active }).then((r) => r.stamps); }
  deleteStamp(id) { return call('admin/stamps/delete', { id }).then((r) => r.stamps); }

  connect(onMessage, onStatus) {
    this.onMessage = onMessage; this.onStatus = onStatus;
    this.wanted = true; this.tries = 0;
    this.dial();
    if (!this.watching) {
      this.watching = true;
      const wake = () => { if (this.wanted && !document.hidden && (this.ws?.readyState ?? 3) > 1) { this.tries = 0; this.dial(); } };
      document.addEventListener('visibilitychange', wake);
      addEventListener('online', wake);
    }
  }

  dial() {
    clearTimeout(this.retry);
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
    this.ws = ws;
    ws.onopen = () => { this.tries = 0; this.onStatus('open'); };
    ws.onmessage = (e) => { if (ws === this.ws) this.onMessage(JSON.parse(e.data)); };
    ws.onclose = (e) => {
      if (ws !== this.ws || !this.wanted) return;
      if (e.code === 4001 || e.code === 4003) { this.wanted = false; this.onStatus(e.code === 4001 ? 'moved' : 'login'); return; }
      this.onStatus('lost');
      this.tries += 1;
      this.retry = setTimeout(() => this.dial(), Math.min(8000, 500 * 2 ** this.tries));
    };
  }

  disconnect() { this.wanted = false; clearTimeout(this.retry); this.ws?.close(); this.ws = null; }
  send(msg) { if (this.ws?.readyState !== 1) return false; this.ws.send(JSON.stringify(msg)); return true; }
}

const KEY = 'jd-trial';
export class LocalBackend {
  constructor() {
    this.data = { user: null, maps: [], stamps: FIRST_STAMPS.map((s) => ({ ...s, active: true })) };
    try { this.data = { ...this.data, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { /* 保存なしで続ける */ }
    // 以前の絵柄で保存されたものを、いまの絵柄に直す
    const { user } = this.data;
    if (user?.icon?.kind === 'face') user.icon = cleanFace(user.icon);
    this.data.stamps = this.data.stamps.map((s) => ({ ...s, ...FIRST_STAMPS.find((f) => f.id === s.id), ...(s.icon.kind === 'face' && !s.id.startsWith('first-') && { icon: cleanFace(s.icon) }) }));
  }
  keep() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* 容量不足など */ } }
  async me() { return this.data.user; }
  async register(v) { return this.saveProfile(v); }
  async logout() { this.data.user = null; this.keep(); }
  async saveProfile({ name, icon }) {
    const old = this.data.user?.icon;
    const pic = icon?.kind === 'photo' ? (icon.data ? { kind: 'photo', url: icon.data } : old) : cleanFace(icon);
    this.data.user = { id: 'me', login: '', name: name.trim().slice(0, 8), icon: pic, admin: true };
    this.keep();
    this.room?.rename('me', this.data.user);
    return this.data.user;
  }
  async maps() { return this.data.maps; }
  async saveMap(raw) {
    const map = cleanMap(raw);
    this.data.maps = [map, ...this.data.maps.filter((m) => m.id !== map.id)];
    this.keep();
    return map;
  }
  async deleteMap(id) { this.data.maps = this.data.maps.filter((m) => m.id !== id); this.keep(); }
  async adminStamps() { return this.data.stamps; }
  pushStamps() { this.keep(); this.onMessage?.({ type: 'stamps', list: this.data.stamps.filter((s) => s.active) }); return this.data.stamps; }
  async addStamp({ label, icon }) {
    const pic = icon.kind === 'photo' ? { kind: 'photo', url: icon.data } : cleanFace(icon);
    this.data.stamps = [...this.data.stamps, { id: `t${Date.now()}`, label: label.trim().slice(0, 12), icon: pic, active: true }];
    return this.pushStamps();
  }
  async setStamp(id, active) { this.data.stamps = this.data.stamps.map((s) => (s.id === id ? { ...s, active } : s)); return this.pushStamps(); }
  async deleteStamp(id) { this.data.stamps = this.data.stamps.filter((s) => s.id !== id); return this.pushStamps(); }

  connect(onMessage, onStatus) {
    this.onMessage = onMessage;
    onStatus('open');
    this.pushStamps();
    onMessage({ type: 'idle' });
  }
  disconnect() { this.room?.close(); this.room = null; }
  send(msg) {
    // サーバーと同じく、データは必ずコピーして渡す
    const deliver = (m) => { const copy = structuredClone(m); queueMicrotask(() => this.onMessage(copy)); };
    if (msg.type === 'create') {
      const room = new Room('', (id, m) => { if (this.room === room) deliver(m); }, { stamps: () => this.data.stamps.filter((s) => s.active), turnMs: 10 * 60e3 });
      this.room = room;
      deliver({ type: 'welcome', code: '', id: 'me' });
      room.join('me', this.data.user);
      for (let i = 0; i < 3; i += 1) room.handle('me', { type: 'cpu' });
    } else if (msg.type === 'leave') this.disconnect();
    else {
      const error = this.room?.handle('me', structuredClone(msg));
      if (error) deliver({ type: 'error', text: error });
    }
    return true;
  }
}
