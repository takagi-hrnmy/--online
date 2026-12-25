// 1つの部屋(ロビー → ゲーム → 結果)。通信方法を知らず、send(playerId, message) だけを使う。
import { BACKS, FACES, FIRST_STAMPS } from './faces.js';
import { PRESETS } from './presets.js';
import { buildBoard, cleanMap } from './map.js';
import { cleanCard } from './record.js';
import { prizeOf } from './wear.js';
import { act, autoAction, createGame, eventsMs, isDone, MAX_PLAYERS } from './engine.js';

const CPU_NAMES = ['しぐれ', 'こむぎ', 'まめた', 'あられ', 'すばる', 'つむぎ', 'ひなた'];
export const CHAT_MAX = 80;
const CHAT_KEEP = 100;

export class Room {
  constructor(code, send, { turnMs = 45000, doneMs = 12000, awayMs = 6000, cpuMs = 900, rng = Math.random, speed = 1, stamps = () => FIRST_STAMPS } = {}) {
    Object.assign(this, { code, send, turnMs, doneMs, awayMs, cpuMs, rng, speed, stamps });
    this.chat = []; // {n, from, name, icon, color, text または stamp}
    this.chatCount = 0;
    this.members = []; // {id, name, icon, bubble, wheel, color, cpu, online}
    this.host = null;
    this.game = null;
    this.prizes = null; // ゲームが終わったとき、それぞれの成績と、全財産に入る額
    this.timer = null;
    this.setMap(PRESETS[0]);
    this.busyUntil = 0;
    this.deadline = 0;
  }

  get humans() { return this.members.filter((m) => !m.cpu && !m.left); }
  freeColor() { return [0, 1, 2, 3, 4, 5, 6, 7].find((c) => !this.members.some((m) => m.color === c)); }

  setMap(raw) {
    const map = cleanMap(raw);
    this.map = map;
    this.board = buildBoard(map);
    for (const m of this.humans) this.sendMap(m.id);
  }

  sendMap(id) { this.send(id, { type: 'map', map: this.map }); }

  join(id, { name, icon, bubble, wheel }) {
    if (this.game) return 'この部屋はもうゲームが始まっています';
    if (this.members.length >= MAX_PLAYERS) return 'この部屋は満員です';
    this.members.push({ id, name: this.uniqueName(name), icon, bubble, wheel, color: this.freeColor(), cpu: false, online: true });
    this.host ??= id;
    this.sendMap(id);
    this.sendChat(id);
    this.lobby();
    return null;
  }

  cpuIcon() {
    const free = FACES.filter((f) => !this.members.some((m) => m.icon?.face === f));
    return { kind: 'face', face: free[Math.floor(this.rng() * free.length)] ?? FACES[0], back: BACKS[Math.floor(this.rng() * BACKS.length)] };
  }

  uniqueName(name) {
    let n = name; let k = 2;
    while (this.members.some((m) => m.name === n)) { n = `${name}${k}`; k += 1; }
    return n;
  }

  sendChat(id) { this.send(id, { type: 'chatlog', list: this.chat }); }

  say(id, body) {
    const m = this.members.find((x) => x.id === id);
    if (!m) return null;
    const now = Date.now();
    m.said = (m.said ?? []).filter((t) => now - t < 5000);
    if (m.said.length >= 6) return '少し間をあけて送ってください';
    m.said.push(now);
    this.chatCount += 1;
    const line = { n: this.chatCount, from: id, name: m.name, icon: m.icon, bubble: m.bubble, color: m.color, ...body };
    this.chat.push(line);
    if (this.chat.length > CHAT_KEEP) this.chat.shift();
    this.cast({ type: 'chat', line });
    return null;
  }

  // 名前、アイコン、吹き出し、ルーレットの変更をすぐ反映する
  rename(id, { name, icon, bubble, wheel }) {
    const m = this.members.find((x) => x.id === id);
    if (!m) return;
    m.icon = icon; m.bubble = bubble; m.wheel = wheel;
    if (m.name !== name) { m.name = ''; m.name = this.uniqueName(name); }
    const p = this.game?.players.find((x) => x.id === id);
    if (p) p.name = m.name;
    this.lobby();
  }

  setOnline(id, online) {
    const m = this.members.find((x) => x.id === id);
    if (!m || m.online === online) return;
    m.online = online;
    if (!online && this.host === id) this.host = this.humans.find((x) => x.online)?.id ?? id;
    this.lobby();
    if (this.game) this.schedule();
  }

  leave(id) {
    if (this.game && this.game.phase !== 'over') { // 途中退出した人はCPUが引き継ぐ
      const i = this.members.findIndex((m) => m.id === id);
      if (i < 0) return;
      this.members[i] = { ...this.members[i], id: `cpu-${id.slice(0, 8)}`, cpu: true, online: true };
      this.game.players[i].id = this.members[i].id;
      this.game.players[i].cpu = true;
    } else if (this.game) { // 結果の画面は順番で人を引くので、「もう一度」まで席だけ残す
      this.members = this.members.map((m) => (m.id === id ? { ...m, id: `left-${id.slice(0, 8)}`, online: false, left: true } : m));
    } else {
      this.members = this.members.filter((m) => m.id !== id);
    }
    if (this.host === id) this.host = (this.humans.find((x) => x.online) ?? this.humans[0])?.id ?? null;
    if (!this.humans.length) { this.close(); return; }
    this.lobby();
    if (this.game) this.schedule();
  }

  close() { clearTimeout(this.timer); this.timer = null; }

  handle(id, msg) {
    const isHost = id === this.host;
    switch (msg.type) {
      case 'cpu':
        if (!isHost || this.game) return '部屋主だけができます';
        if (this.members.length >= MAX_PLAYERS) return 'この部屋は満員です';
        this.members.push({
          icon: this.cpuIcon(),
          id: `cpu-${Math.random().toString(36).slice(2, 10)}`, cpu: true, online: true, color: this.freeColor(),
          name: CPU_NAMES.find((n) => !this.members.some((m) => m.name === n)) ?? this.uniqueName('CPU'),
        });
        this.lobby();
        return null;
      case 'kick': {
        if (!isHost || this.game) return '部屋主だけができます';
        const m = this.members.find((x) => x.id === msg.id);
        if (!m?.cpu) return 'CPUだけ外せます';
        this.members = this.members.filter((x) => x !== m);
        this.lobby();
        return null;
      }
      case 'map':
        if (!isHost || this.game) return '部屋主だけができます';
        try { this.setMap(msg.map); } catch (e) { return e.message; }
        this.lobby();
        return null;
      case 'start':
        if (!isHost) return '部屋主だけができます';
        if (this.game) return 'もう始まっています';
        if (this.members.length < 2) return '2人以上で始められます';
        this.game = createGame(this.members, this.map.startCash);
        this.push([{ t: 'turn', p: 0, cash: this.game.players.map((p) => p.cash) }]);
        return null;
      case 'act': return this.play(this.game?.players.findIndex((p) => p.id === id), msg);
      case 'stamp': {
        const stamp = this.stamps().find((x) => x.id === msg.id);
        return stamp ? this.say(id, { stamp }) : 'そのスタンプは使えなくなりました';
      }
      case 'chat': {
        const raw = typeof msg.text === 'string' ? msg.text : '';
        const text = [...raw.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim()].slice(0, CHAT_MAX).join('');
        return text ? this.say(id, { text }) : null;
      }
      case 'card': { // 成績は端末にあるので、部屋に入ったときに本人の画面から届く
        const m = this.members.find((x) => x.id === id);
        if (m) m.card = cleanCard(msg.card);
        return null;
      }
      case 'look': {
        const m = this.members.find((x) => x.id === msg.id);
        if (m) this.send(id, { type: 'card', id: m.id, card: m.card ?? null });
        return null;
      }
      case 'again':
        if (!isHost) return '部屋主だけができます';
        if (this.game?.phase !== 'over') return 'まだゲーム中です';
        this.close();
        this.game = null; this.prizes = null;
        this.members = this.members.filter((m) => m.cpu || m.online);
        this.lobby();
        return null;
      default: return '不明な操作です';
    }
  }

  play(i, msg) {
    if (!this.game || !(i >= 0)) return 'ゲームが始まっていません';
    // 二度押しや、時間切れと入れ違いになった古い操作を捨てる
    if (msg.seq !== this.game.seq) return null;
    const r = act(this.game, this.board, i, msg.action, this.rng);
    if (r.error) return r.error;
    this.push(r.events);
    return null;
  }

  push(events) {
    if (this.game.phase === 'over' && !this.prizes) {
      const game = Math.random().toString(36).slice(2, 12);
      this.prizes = new Map(this.game.result.map((r) => [this.members[r.p].id, { id: game, rank: r.rank, total: r.total, friends: this.humans.length > 1, n: prizeOf(r.total, this.board.spaces.length, this.humans.length) }]));
    }
    this.busyUntil = Date.now() + eventsMs(events) * this.speed;
    this.schedule();
    for (const m of this.humans) this.send(m.id, this.snapshot(m.id, events));
  }

  schedule() {
    clearTimeout(this.timer);
    this.timer = null;
    if (!this.game || this.game.phase === 'over') { this.deadline = 0; return; }
    const m = this.members[this.game.turn];
    const done = isDone(this.game.players[this.game.turn]); // ゴールした人を長く待たない
    const think = (m.cpu ? this.cpuMs : !m.online ? this.awayMs : done ? Math.min(this.turnMs, this.doneMs) : this.turnMs);
    this.deadline = Math.max(this.busyUntil, Date.now()) + think;
    this.timer = setTimeout(() => {
      const r = act(this.game, this.board, this.game.turn, autoAction(this.game, this.rng, !m.cpu), this.rng);
      if (r.events) this.push(r.events);
    }, this.deadline - Date.now());
  }

  snapshot(id, events = []) {
    return {
      type: 'state', code: this.code, you: id, host: this.host, members: this.members.map(({ said, card, ...m }) => m),
      game: this.game, events, left: this.deadline ? this.deadline - Date.now() : 0,
      prize: this.prizes?.get(id) ?? null,
    };
  }

  lobby() { for (const m of this.humans) this.send(m.id, { ...this.snapshot(m.id), type: 'room' }); }
  cast(msg) { for (const m of this.humans) this.send(m.id, msg); }
}
