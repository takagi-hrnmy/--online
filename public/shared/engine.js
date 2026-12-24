// ゲームの進行ルール。サーバーとブラウザ(CPU対戦)の両方で同じものを使う。
// act() は state を直接書き換え、画面演出用のイベント列を返す。
import { JOBS, HOUSES, HOMES, ITEMS } from './catalog.js';

export const MAX_PLAYERS = 8;
export const WHEEL = 10;
const LOAN = 100;
const LOAN_BACK = 120;
const MEMORY_VALUE = 40;
const CHILD_VALUE = 20; // ×ルーレットの目
const KITTEN_VALUE = 40;
const ITEM_VALUE = 20;
const ARRIVE = [250, 150, 80, 20, 0, 0, 0];
const MAX_ITEMS = 3;

// 各イベントを画面で見せる時間(ミリ秒)。サーバーの制限時間もこれを足して決める。
export function eventMs(e) {
  switch (e.t) {
    case 'spin': return 2300;
    case 'move': return 300 + e.path.length * 260;
    case 'card': return 2600;
    case 'duel': return 3600;
    case 'pay': return 1300;
    case 'item': return 1900;
    case 'turn': return 500;
    case 'final': return 0;
    default: return 0;
  }
}
export const eventsMs = (list) => list.reduce((n, e) => n + eventMs(e), 0);

export function createGame(players, startCash = 200) {
  return {
    seq: 0,
    turn: 0,
    round: 1,
    phase: 'spin', // spin | choice | over
    pending: null,
    arrived: 0,
    result: null,
    owners: {}, // 一番乗りマスの持ち主 {マスid: プレイヤー番号}
    players: players.map((p) => ({
      id: p.id, name: p.name, color: p.color, cpu: !!p.cpu,
      pos: 0, cash: startCash, loans: 0, job: null, home: null, house: null,
      kids: 0, kittens: 0, memories: 0, items: [], skip: false, boost: false,
      route: null, trail: [0], goal: 0,
    })),
  };
}

export function act(state, board, pi, action, rng = Math.random) {
  if (state.phase === 'over') return { error: 'ゲームは終了しています' };
  if (pi !== state.turn) return { error: 'まだあなたの番ではありません' };
  const g = new Turn(state, board, rng);
  const error = g.run(action);
  if (error) return { error };
  state.seq += 1;
  return { events: g.events };
}

class Turn {
  constructor(state, board, rng) {
    this.board = board;
    this.s = state;
    this.rng = rng;
    this.events = [];
    this.p = state.players[state.turn];
    this.i = state.turn;
  }

  roll() { return 1 + Math.floor(this.rng() * WHEEL); }
  pickOne(list) { return list[Math.floor(this.rng() * list.length)]; }
  others() { return this.s.players.filter((q) => q !== this.p); }
  emit(e) { this.events.push({ ...e, cash: this.s.players.map((q) => q.cash) }); }

  // 所持金の増減。足りなければ自動で借り入れる。
  money(q, n) {
    q.cash += n;
    while (q.cash < 0) { q.cash += LOAN; q.loans += 1; }
  }

  card(o) { this.emit({ t: 'card', p: this.i, ...o }); }

  run(a) {
    if (!a || typeof a !== 'object') return '不正な操作です';
    if (this.s.phase === 'choice') return this.choose(a);
    if (a.type === 'spin') { this.spin(); return null; }
    if (a.type === 'item') return this.useItem(a);
    return '今はその操作はできません';
  }

  spin(fixed) {
    const n = fixed ?? this.roll();
    if (!fixed) this.emit({ t: 'spin', p: this.i, n, why: 'すすむ' });
    const steps = this.p.boost ? n * 2 : n;
    this.p.boost = false;
    this.move(steps);
  }

  useItem(a) {
    const { p } = this;
    const id = String(a.item);
    const at = p.items.indexOf(id);
    if (at < 0) return 'そのカードは持っていません';
    if (ITEMS[id].passive) return '持っているだけで効果があります';
    let target = null;
    if (id === 'delay') {
      target = this.s.players[a.target];
      if (!target || target === p || target.goal || target.skip) return '相手を選びなおしてください';
    }
    if (id === 'pick' && !(Number.isInteger(a.n) && a.n >= 1 && a.n <= WHEEL)) return '1〜10で選んでください';
    if (id === 'express' && p.boost) return 'もう使っています';
    p.items.splice(at, 1);
    const say = (text) => this.emit({ t: 'item', p: this.i, item: id, text });
    if (id === 'express') { p.boost = true; say('次の目が2倍になる！'); }
    if (id === 'split') {
      const got = this.collect(25);
      say(`全員から集めて +${got}万円`);
    }
    if (id === 'delay') { target.skip = true; say(`${target.name}さんは次の番お休み`); }
    if (id === 'pick') { say(`${a.n}マス先へ案内スタート`); this.spin(a.n); }
    return null;
  }

  collect(n) {
    for (const q of this.others()) this.money(q, -n);
    const sum = n * this.others().length;
    this.money(this.p, sum);
    return sum;
  }

  move(steps, chained = false) {
    const { p } = this;
    let path = [];
    const flush = () => { if (path.length) this.emit({ t: 'move', p: this.i, path }); path = []; };
    while (steps > 0 && p.pos !== this.board.goal) {
      const here = this.board.spaces[p.pos];
      p.pos = here.next.length > 1 ? p.route : here.next[0];
      p.trail.push(p.pos);
      path.push(p.pos);
      steps -= 1;
      const s = this.board.spaces[p.pos];
      if (s.stop) break;
      if (s.type === 'pay' && steps > 0) { flush(); this.payday(); }
    }
    flush();
    this.land(chained);
  }

  // 来た道を戻る。戻った先が必ず止まる駅でも、選びなおしはしない。
  back(steps) {
    const { p } = this;
    const path = [];
    while (steps > 0 && p.trail.length > 1) {
      p.trail.pop();
      p.pos = p.trail.at(-1);
      path.push(p.pos);
      steps -= 1;
    }
    if (path.length) this.emit({ t: 'move', p: this.i, path });
    if (this.board.spaces[p.pos].stop) this.nextTurn(); else this.land(true);
  }

  payday() {
    const { p } = this;
    const job = findJob(p.job);
    let n = 30;
    let text = 'アルバイト代';
    if (job) {
      text = `${job.name}の給料`;
      n = job.salary;
      if (job.spin) {
        const r = this.roll();
        n = job.spin * r;
        text += `(目は${r})`;
      }
    }
    if (p.home === 'cat') n += 15;
    this.money(p, n);
    this.emit({ t: 'pay', p: this.i, n, text });
  }

  // chained: 「進む・戻る」で来たとき。続けて「進む・戻る」は起こさない(無限ループ防止)
  land(chained = false) {
    const { p } = this;
    const s = this.board.spaces[p.pos];
    const base = { space: s.id, title: s.title, text: s.text };
    switch (s.type) {
      case 'money': {
        if (s.amount <= -50 && this.insured()) { this.card({ ...base, note: '保険カードを使って損を防いだ！' }); break; }
        this.money(p, s.amount);
        this.card({ ...base, delta: s.amount });
        break;
      }
      case 'pay': this.payday(); break;
      case 'item': {
        if (p.items.length >= MAX_ITEMS) {
          this.money(p, ITEM_VALUE);
          this.card({ ...base, delta: ITEM_VALUE, note: 'カードがいっぱいなので売った' });
        } else {
          const id = this.pickOne(Object.keys(ITEMS));
          p.items.push(id);
          this.card({ ...base, item: id, note: `「${ITEMS[id].name}」を手に入れた` });
        }
        break;
      }
      case 'memory':
        p.memories += 1;
        this.card({ ...base, note: `思い出が1つ増えた(ゴールで${MEMORY_VALUE}万円)` });
        break;
      case 'child': this.childSpace(base); break;
      case 'skip': p.skip = true; this.card({ ...base, note: '次の番は1回休み' }); break;
      case 'go':
        if (chained) { this.card({ ...base, note: 'ここでひと休み' }); break; }
        this.card({ ...base, note: s.amount > 0 ? `${s.amount}マス進む` : `${-s.amount}マス戻る` });
        if (s.amount > 0) this.move(s.amount, true); else this.back(-s.amount);
        return;
      case 'tax': {
        const n = Math.floor(p.cash / 10);
        if (n >= 50 && this.insured()) { this.card({ ...base, note: '保険カードを使って損を防いだ！' }); break; }
        this.money(p, -n);
        this.card({ ...base, delta: -n });
        break;
      }
      case 'gift': {
        const n = this.collect(s.amount);
        this.card({ ...base, delta: n });
        break;
      }
      case 'first': {
        const owner = this.s.owners[s.id];
        if (owner === undefined) {
          this.s.owners[s.id] = this.i;
          this.money(p, s.amount);
          this.card({ ...base, delta: s.amount, note: '一番乗り！ ここの持ち主になった' });
        } else if (owner === this.i) this.card({ ...base, note: '自分の場所なので、ゆっくりひと休み' });
        else {
          const n = Math.ceil(s.amount / 2);
          this.money(p, -n);
          this.money(this.s.players[owner], n);
          this.card({ ...base, delta: -n, note: `持ち主の${this.s.players[owner].name}さんに払う` });
        }
        break;
      }
      case 'luck': {
        const n = this.roll();
        this.emit({ t: 'spin', p: this.i, n, why: s.title });
        const d = n % 2 ? s.amount : -s.amount;
        this.money(p, d);
        this.card({ ...base, delta: d, note: n % 2 ? `${n}は奇数。もらえる！` : `${n}は偶数。払う……` });
        break;
      }
      case 'warp': {
        const holes = this.board.spaces.filter((x) => x.type === 'warp').map((x) => x.id);
        const at = holes.indexOf(s.id);
        const to = holes[at + 1] ?? holes[at - 1];
        if (chained || to === undefined) { this.card({ ...base, note: '通り抜けできなかった' }); break; }
        this.card({ ...base, note: to > s.id ? '近道だ！ 先のトンネルへ抜ける' : '逆もどり！ 前のトンネルへ出てしまう' });
        p.pos = to;
        p.trail.push(to);
        this.emit({ t: 'move', p: this.i, path: [to] });
        break;
      }
      case 'lot':
        this.ask('lot', s, [
          { id: 'yes', name: '50万円で引く', desc: '目が10なら400万円、8〜9なら150万円、5〜7なら50万円' },
          { id: 'no', name: '見送る', desc: '堅実がいちばん' },
        ]);
        return;
      case 'duel':
        this.ask('duel', s, this.s.players.flatMap((q, i) => (q === p ? [] : [{ id: String(i), name: `${q.name}さん`, desc: `所持金 ${q.cash}万円`, player: i }])));
        return;
      case 'route': case 'job': case 'home': case 'house': this.stopSpace(s); return;
      case 'goal': this.arrive(); break;
      default: break;
    }
    this.nextTurn();
  }

  insured() {
    const at = this.p.items.indexOf('insure');
    if (at < 0) return false;
    this.p.items.splice(at, 1);
    return true;
  }

  childSpace(base) {
    const { p } = this;
    if (p.home === 'cat') {
      p.kittens += 1;
      this.card({ ...base, text: '子猫が生まれた！ 家じゅうが毛だらけ。', note: `子猫 +1(ゴールで${KITTEN_VALUE}万円)` });
    } else if (p.home === 'partner') {
      p.kids += 1;
      const n = this.collect(10);
      this.card({ ...base, text: '新しい家族が増えた！ 全員からお祝い。', delta: n, note: '子ども +1(ゴールで仕送りがある)' });
    } else {
      this.money(p, -20);
      this.card({ ...base, text: '友人に赤ちゃんが！ お祝いを贈る。', delta: -20 });
    }
  }

  ask(kind, s, options) {
    this.s.phase = 'choice';
    this.s.pending = { kind, space: s.id, title: s.title, text: s.text, options };
  }

  stopSpace(s) {
    if (s.type === 'route') {
      this.ask('route', s, s.routes.map((r) => ({ id: r.id, name: r.name, desc: r.desc })));
    } else if (s.type === 'job') {
      const pool = s.pool === 'any' ? [...JOBS.general, ...JOBS.pro] : [...JOBS[s.pool]];
      const two = [0, 1].map(() => pool.splice(Math.floor(this.rng() * pool.length), 1)[0]);
      this.ask('job', s, two.map((j) => ({ id: j.id, name: j.name, desc: j.spin ? j.note : `給料${j.salary}万円。${j.note}` })));
    } else if (s.type === 'home') {
      this.ask('home', s, HOMES.map(({ id, name, desc }) => ({ id, name, desc })));
    } else {
      this.ask('house', s, HOUSES.map(({ id, name, desc }) => ({ id, name, desc })));
    }
  }

  choose(a) {
    const q = this.s.pending;
    const opt = a.type === 'choose' && q.options.find((o) => o.id === a.id);
    if (!opt) return '選択肢から選んでください';
    const { p } = this;
    const s = this.board.spaces[q.space];
    this.s.phase = 'spin';
    this.s.pending = null;
    const base = { space: s.id, title: opt.name, choice: true };
    if (q.kind === 'route') {
      const r = s.routes.find((x) => x.id === opt.id);
      p.route = r.to;
      if (r.fee) this.money(p, -r.fee);
      this.card({ ...base, text: `${r.name}へ進むことにした。`, ...(r.fee && { delta: -r.fee }) });
    } else if (q.kind === 'job') {
      p.job = opt.id;
      this.card({ ...base, text: `今日から${opt.name}！`, note: opt.desc });
    } else if (q.kind === 'home') {
      p.home = opt.id;
      let delta = 100;
      if (opt.id === 'partner') delta = this.collect(20); else {
        if (opt.id === 'cat') delta = -30;
        this.money(p, delta);
      }
      this.card({ ...base, text: { partner: 'みんなにお祝いされて新生活。', cat: '主導権は初日から猫にある。', solo: '冷蔵庫のプリンは全部自分のもの。' }[opt.id], delta });
    } else if (q.kind === 'house') {
      const h = HOUSES.find((x) => x.id === opt.id);
      p.house = h.id;
      this.money(p, -h.cost);
      this.card({ ...base, text: '新しい鍵を受け取った。', ...(h.cost && { delta: -h.cost }) });
    } else if (q.kind === 'lot') {
      if (opt.id === 'no') this.card({ ...base, title: s.title, text: '今回は見送った。懐はあたたかいまま。' });
      else {
        this.money(p, -50);
        const n = this.roll();
        this.emit({ t: 'spin', p: this.i, n, why: s.title });
        const win = n === 10 ? 400 : n >= 8 ? 150 : n >= 5 ? 50 : 0;
        this.money(p, win);
        this.card({ ...base, title: s.title, text: n === 10 ? '大当たり！ 鐘が鳴りやまない。' : win > 50 ? '当たり！' : win ? '元は取れた。' : 'はずれ。参加賞は深呼吸。', delta: win - 50 });
      }
    } else if (q.kind === 'duel') {
      const vi = Number(opt.id);
      const v = this.s.players[vi];
      let a1; let b1;
      do { a1 = this.roll(); b1 = this.roll(); } while (a1 === b1);
      const n = Math.abs(a1 - b1) * 12;
      const win = a1 > b1;
      this.money(p, win ? n : -n);
      this.money(v, win ? -n : n);
      this.emit({ t: 'duel', p: this.i, q: vi, a: a1, b: b1, n, title: s.title });
    }
    this.nextTurn();
    return null;
  }

  arrive() {
    const { p } = this;
    this.s.arrived += 1;
    p.goal = this.s.arrived;
    const bonus = ARRIVE[p.goal - 1] ?? 0;
    this.money(p, bonus);
    this.card({ space: this.board.goal, title: 'ゴールに到着', text: `${p.goal}番のりでゴール！`, ...(bonus && { delta: bonus }) });
  }

  nextTurn() {
    const { s } = this;
    if (s.players.every((q) => q.goal)) { this.finish(); return; }
    for (;;) {
      s.turn = (s.turn + 1) % s.players.length;
      if (s.turn === 0) s.round += 1;
      const q = s.players[s.turn];
      if (q.goal) continue;
      if (q.skip) { q.skip = false; this.emit({ t: 'turn', p: s.turn, skipped: true }); continue; }
      break;
    }
    this.emit({ t: 'turn', p: s.turn });
  }

  finish() {
    const { s } = this;
    s.phase = 'over';
    const rows = s.players.map((p, i) => {
      const lines = [['所持金', p.cash]];
      const h = HOUSES.find((x) => x.id === p.house);
      if (h?.spin) { const n = this.roll(); lines.push([`${h.name}(目は${n})`, h.spin * n]); }
      if (h?.value) lines.push([h.name, h.value]);
      if (p.kids) {
        let n = 0;
        for (let k = 0; k < p.kids; k += 1) n += this.roll() * CHILD_VALUE;
        lines.push([`子ども${p.kids}人の仕送り`, n]);
      }
      if (p.kittens) lines.push([`子猫${p.kittens}匹のしあわせ`, p.kittens * KITTEN_VALUE]);
      if (p.memories) lines.push([`思い出${p.memories}つ`, p.memories * MEMORY_VALUE]);
      if (p.items.length) lines.push([`残ったカード${p.items.length}枚`, p.items.length * ITEM_VALUE]);
      if (p.loans) lines.push([`借金の返済${p.loans}口`, -p.loans * LOAN_BACK]);
      return { p: i, lines, total: lines.reduce((n, l) => n + l[1], 0) };
    });
    rows.sort((a, b) => b.total - a.total);
    rows.forEach((r, i) => { r.rank = i && rows[i - 1].total === r.total ? rows[i - 1].rank : i + 1; });
    s.result = rows;
    this.emit({ t: 'final' });
  }
}

export const findJob = (id) => [...JOBS.general, ...JOBS.pro].find((j) => j.id === id) ?? null;

// CPUと、時間切れ・切断中の人の代わりに動く簡単な思考。
export function autoAction(state, rng = Math.random, cautious = false) {
  const p = state.players[state.turn];
  if (state.phase === 'choice') {
    const { kind, options } = state.pending;
    let pool = options;
    if (kind === 'house') pool = options.filter((o) => HOUSES.find((h) => h.id === o.id).cost <= p.cash);
    if (kind === 'lot' && (cautious || p.cash < 100)) pool = options.filter((o) => o.id === 'no');
    return { type: 'choose', id: pool[Math.floor(rng() * pool.length)].id };
  }
  if (!cautious && rng() < 0.5) {
    if (p.items.includes('split')) return { type: 'item', item: 'split' };
    if (p.items.includes('express') && !p.boost) return { type: 'item', item: 'express' };
    if (p.items.includes('delay')) {
      const t = state.players
        .map((q, i) => ({ q, i }))
        .filter(({ q }) => q !== p && !q.goal && !q.skip)
        .sort((a, b) => b.q.cash - a.q.cash)[0];
      if (t) return { type: 'item', item: 'delay', target: t.i };
    }
  }
  return { type: 'spin' };
}
