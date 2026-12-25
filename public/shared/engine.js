// ゲームの進行ルール。サーバーとブラウザ(CPU対戦)の両方で同じものを使う。
// act() は state を直接書き換え、画面演出用のイベント列を返す。
import { HOUSES, INSURANCE, ITEMS, JOBS, RULES, TREASURES, usd } from './catalog.js';

export const MAX_PLAYERS = 8;
export const WHEEL = 10;
const MAX_ITEMS = 3;
const LOT = 20000;

const jobCard = (id) => JOBS.find((j) => j.id === id);
// いまの職業名と給料。p.job = {id, up}(upは昇進した段階。0から2、まだなら-1)
export function jobOf(p) {
  if (!p.job) return null;
  const j = jobCard(p.job.id);
  const now = p.job.up >= 0 ? j.ups[p.job.up] : j;
  return { id: j.id, emblem: j.emblem, name: now.name, salary: now.salary, up: p.job.up, from: j.from, next: j.ups[p.job.up + 1] ?? null };
}
export const riders = (p) => (p.married ? 1 : 0) + p.kids + p.pets;
export const isDone = (p) => !!p.goal || p.frontier;

// コマが1マス進む時間。長く戻るときは速く動かす
export const stepMs = (path) => (path.length > 10 ? 130 : 260);
// 各イベントを画面で見せる時間(ミリ秒)。サーバーの制限時間もこれを足して決める。
export function eventMs(e) {
  switch (e.t) {
    case 'spin': return 2300;
    case 'move': return 300 + e.path.length * stepMs(e.path);
    case 'card': return e.show ? 3400 : 2700;
    case 'duel': return 3600;
    case 'pay': return 1400;
    case 'item': return 1900;
    case 'bonus': return 1000;
    case 'turn': return 450;
    default: return 0;
  }
}
export const eventsMs = (list) => list.reduce((n, e) => n + eventMs(e), 0);

export function createGame(players, startCash = RULES.startCash) {
  const state = {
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
      pos: 0, cash: startCash, notes: 0, job: null, married: false, kids: 0, pets: 0,
      houses: [], treasures: [], shares: 0, insurance: [], items: [],
      skip: false, boost: false, ready: false, settled: false,
      route: null, trail: [0], goal: 0, frontier: false,
    })),
  };
  askReady(state);
  return state;
}

// 最初の番に、自動車保険に入るかを決める
function askReady(state) {
  if (state.players[state.turn].ready) return;
  const c = INSURANCE.car;
  state.phase = 'choice';
  state.pending = {
    kind: 'ready', space: 0, title: '出発の準備', text: `${c.name}に入る？ ${c.desc}できます。`,
    options: [{ id: 'yes', name: `${usd(c.cost)}で入る`, desc: '証券を1枚受け取る' }, { id: 'no', name: '入らない', desc: '運転には自信がある' }],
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
    this.rest = 0; // 通りすぎる途中で選んでもらうとき、選んだあとに進む残りの数
    this.p = state.players[state.turn];
    this.i = state.turn;
  }

  roll() { return 1 + Math.floor(this.rng() * WHEEL); }
  pickOne(list) { return list[Math.floor(this.rng() * list.length)]; }
  others() { return this.s.players.filter((q) => q !== this.p); }
  emit(e) { this.events.push({ ...e, cash: this.s.players.map((q) => q.cash) }); }
  spinFor(why) { const n = this.roll(); this.emit({ t: 'spin', p: this.i, n, why }); return n; }

  // 所持金の増減。足りなければ銀行から約束手形で借りる。
  money(q, n) {
    q.cash += n;
    while (q.cash < 0) { q.cash += RULES.noteGet; q.notes += 1; }
  }

  card(o) { this.emit({ t: 'card', p: this.i, ...o }); }

  run(a) {
    if (!a || typeof a !== 'object') return '不正な操作です';
    if (this.s.phase === 'choice') return this.choose(a);
    if (a.type === 'spin') { this.spin(); return null; }
    if (a.type === 'item') return this.useItem(a);
    if (a.type === 'repay') {
      const { p } = this;
      if (!p.notes) return '約束手形は持っていません';
      if (p.cash < RULES.noteGet) return `返すには${usd(RULES.noteGet)}が必要です`;
      p.cash -= RULES.noteGet;
      p.notes -= 1;
      this.emit({ t: 'item', p: this.i, title: '約束手形を返す', text: `${usd(RULES.noteGet)}を銀行に返した。残り${p.notes}枚` });
      return null;
    }
    return '今はその操作はできません';
  }

  spin(fixed) {
    if (isDone(this.p)) { this.afterSpin(); return; }
    const n = fixed ?? this.spinFor('すすむ');
    const steps = this.p.boost ? n * 2 : n;
    this.p.boost = false;
    this.move(steps);
  }

  useItem(a) {
    const { p } = this;
    if (isDone(p)) return 'ゴールしたあとは、カードを使えません';
    const id = String(a.item);
    const at = p.items.indexOf(id);
    if (at < 0) return 'そのカードは持っていません';
    let target = null;
    if (id === 'delay') {
      target = this.s.players[a.target];
      if (!target || target === p || isDone(target) || target.skip) return '相手を選びなおしてください';
    }
    if (id === 'pick' && !(Number.isInteger(a.n) && a.n >= 1 && a.n <= WHEEL)) return `1〜${WHEEL}で選んでください`;
    if (id === 'express' && p.boost) return 'もう使っています';
    p.items.splice(at, 1);
    const say = (text) => this.emit({ t: 'item', p: this.i, title: ITEMS[id].name, text });
    if (id === 'express') { p.boost = true; say('次の目が2倍になる！'); }
    if (id === 'split') say(`全員から集めて +${usd(this.collect(5000))}`);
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
      if (steps > 0 && this.minds(s)) { // 通りすぎるだけで効果のあるマス
        flush();
        this.rest = steps; this.chained = chained;
        if (this.passBy(s)) return;
        this.rest = 0;
      }
    }
    flush();
    this.land(chained);
  }

  // 通りすぎるときにも何か起こるか
  minds(s) {
    const { p } = this;
    switch (s.type) {
      case 'pay': case 'route': return true;
      case 'job': return !p.job && (s.pool === 'company' || !!s.must);
      case 'marry': return !p.married && riders(p) < RULES.seats;
      case 'rankup': return !!jobOf(p)?.next;
      case 'house': return this.houses().length > 0;
      default: return false;
    }
  }

  // 通りすぎるときの効果。選んでもらうときは true を返し、選んだあとに残りを進む
  passBy(s) {
    const base = { space: s.id, title: s.title, text: s.text };
    switch (s.type) {
      case 'pay': this.payday(); return false;
      case 'job': return this.offerJob(s, base);
      case 'marry': this.marry(s, base); return false;
      case 'rankup': this.rankUp(base); return false;
      case 'house': this.offerHouse(s); return true;
      default: this.askRoute(s); return true;
    }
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
    const job = jobOf(this.p);
    let n = job?.salary; let text = `${job?.name}の給料`;
    if (!job) { const r = this.roll(); n = r * RULES.wage; text = `日雇いの給料（目は${r}）`; }
    this.money(this.p, n);
    this.emit({ t: 'pay', p: this.i, n, text });
  }

  free(id) { return this.s.players.filter((q) => q.job?.id === id).length < (jobCard(id).count ?? 1); }

  hire(s, id) {
    this.p.job = { id, up: -1 };
    const j = jobOf(this.p);
    this.card({ space: s.id, title: `${j.name}になった`, text: s.text, show: { kind: 'job', id, up: -1 } });
  }

  // chained: 「進む・戻る」で来たとき。続けて「進む・戻る」は起こさない(無限ループ防止)
  land(chained = false) {
    const { p } = this;
    const s = this.board.spaces[p.pos];
    const base = { space: s.id, title: s.title, text: s.text };
    if (this.board.bump && !s.stop && !isDone(p)) {
      const ahead = this.others().find((q) => q.pos === p.pos && !isDone(q));
      if (ahead) {
        this.money(p, -RULES.bump);
        this.money(ahead, RULES.bump);
        this.card({ space: s.id, title: '追突！', text: `先にいた${ahead.name}さんに修理代を払う。`, delta: -RULES.bump });
      }
    }
    switch (s.type) {
      case 'money': {
        if (s.risk && this.claim(s.risk)) { this.card({ ...base, note: `${INSURANCE[s.risk].name}で支払いなし！` }); break; }
        this.money(p, s.amount);
        this.card({ ...base, delta: s.amount });
        break;
      }
      case 'pay': this.payday(); break;
      case 'item': {
        if (p.items.length >= MAX_ITEMS) { this.card({ ...base, note: 'カードは3枚まで。今回はもらえない' }); break; }
        const id = this.pickOne(Object.keys(ITEMS));
        p.items.push(id);
        this.card({ ...base, show: { kind: 'item', id } });
        break;
      }
      case 'treasure': {
        const left = TREASURES.filter((t) => !this.s.players.some((q) => q.treasures.includes(t.id)));
        if (!left.length) { this.card({ ...base, note: 'お宝はもう残っていなかった' }); break; }
        const t = this.pickOne(left);
        p.treasures.push(t.id);
        this.card({ ...base, show: { kind: 'treasure', id: t.id } });
        break;
      }
      case 'rankup': this.rankUp(base, RULES.landBonus); break;
      case 'child': this.addRider(base); break;
      case 'fire': {
        if (!p.houses.length) { this.card({ ...base, note: '家がなかったので被害なし' }); break; }
        const h = HOUSES.find((x) => x.id === p.houses[0]);
        p.houses.shift();
        const paid = this.claim('fire');
        if (paid) this.money(p, h.cost);
        this.card({ ...base, note: paid ? `${h.name}を失ったが、火災保険がおりた` : `${h.name}を失った……`, ...(paid && { delta: h.cost }) });
        break;
      }
      case 'market': this.market(s, base); break;
      case 'skip': p.skip = true; this.card({ ...base, note: '次の番は1回休み' }); break;
      case 'go':
        if (chained) { this.card({ ...base, note: 'ここでひと休み' }); break; }
        this.card({ ...base, note: s.amount > 0 ? `${s.amount}マス進む` : `${-s.amount}マス戻る` });
        if (s.amount > 0) this.move(s.amount, true); else this.back(-s.amount);
        return;
      case 'tax': {
        const n = Math.floor(p.cash / 10000) * 1000;
        this.money(p, -n);
        this.card({ ...base, delta: -n });
        break;
      }
      case 'gift': this.card({ ...base, delta: this.collect(s.amount) }); break;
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
        const n = this.spinFor(s.title);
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
      case 'job': if (this.offerJob(s, base)) return; break;
      case 'marry': this.marry(s, base); break;
      case 'lot':
        this.ask('lot', s, [
          { id: 'yes', name: `${usd(LOT)}で引く`, desc: '目が10なら$200,000、8〜9なら$80,000、5〜7なら$20,000' },
          { id: 'no', name: '見送る', desc: '堅実がいちばん' },
        ]);
        return;
      case 'duel':
        this.ask('duel', s, this.s.players.flatMap((q, i) => (q === p ? [] : [{ id: String(i), name: `${q.name}さん`, desc: `所持金 ${usd(q.cash)}`, player: i }])));
        return;
      case 'insure': {
        const list = Object.entries(INSURANCE).filter(([id, x]) => !p.insurance.includes(id) && x.cost <= p.cash);
        if (!list.length) { this.card({ ...base, note: '入れる保険はなかった' }); break; }
        this.ask('insure', s, [...list.map(([id, x]) => ({ id, name: `${x.name}　${usd(x.cost)}`, desc: x.desc })), { id: 'no', name: '入らない', desc: 'そのまま先へ進む' }]);
        return;
      }
      case 'house': {
        if (!this.houses().length) { this.card({ ...base, note: '現金で買える家は残っていなかった' }); break; }
        this.offerHouse(s);
        return;
      }
      case 'stock': {
        const most = Math.min(3, Math.floor(p.cash / RULES.sharePrice));
        if (!most) { this.card({ ...base, note: `株券は1枚${usd(RULES.sharePrice)}。手持ちが足りない` }); break; }
        this.ask('stock', s, [...Array.from({ length: most }, (_, k) => ({ id: String(k + 1), name: `${k + 1}枚買う　${usd((k + 1) * RULES.sharePrice)}`, desc: `終了時に${usd((k + 1) * RULES.share)}になる` })), { id: 'no', name: '買わない', desc: '値動きは心臓に悪い' }]);
        return;
      }
      case 'settle': if (this.settle(s)) return; break;
      case 'route':
        this.askRoute(s);
        return;
      case 'goal': this.arrive(); break;
      default: break;
    }
    this.nextTurn();
  }

  // 保険証券を1枚使う
  claim(id) {
    const at = this.p.insurance.indexOf(id);
    if (at < 0) return false;
    this.p.insurance.splice(at, 1);
    return true;
  }

  askRoute(s) { this.ask('route', s, s.routes.map((r) => ({ id: r.id, name: r.name, desc: r.desc }))); }

  // いまの現金で買える、残っている家
  houses() { return HOUSES.filter((h) => h.cost <= this.p.cash && !this.s.players.some((q) => q.houses.includes(h.id))); }
  offerHouse(s) {
    this.ask('house', s, [...this.houses().map((h) => ({ id: h.id, name: `${h.name}　${usd(h.cost)}`, desc: `終了時に${usd(h.cost * RULES.houseRate)}で売れる。${h.text}`, house: h.id })), { id: 'no', name: '買わない', desc: '身軽がいちばん' }]);
  }

  offerJob(s, base) {
    const { p } = this;
    if (s.pool === 'company') {
      if (p.job) this.card({ ...base, note: 'いまの職業をつづける' }); else this.hire(s, 'company');
      return false;
    }
    let ids;
    if (s.pool === 'any' || s.pool === 'pro') {
      const pool = JOBS.map((j) => j.id).filter((id) => this.free(id) && id !== p.job?.id && (s.pool === 'any' || id !== 'company'));
      ids = [0, 1].flatMap(() => (pool.length ? pool.splice(Math.floor(this.rng() * pool.length), 1) : []));
    } else ids = this.free(s.pool) ? [s.pool] : [];
    if (!ids.length) { this.card({ ...base, note: s.pool === p.job?.id ? 'もうこの職業についている' : 'この職業カードは、もうほかの人が持っている' }); return false; }
    this.ask('job', s, [...ids.map((id) => { const j = jobCard(id); return { id, name: j.name, desc: `給料${usd(j.salary)}`, job: id }; }), { id: 'no', name: p.job ? 'いまの職業をつづける' : '断る', desc: '職業カードを受け取らない' }]);
    return true;
  }

  // plus: 通りすぎるときより、止まったときのほうが目に足されて昇進しやすい
  rankUp(base, plus = 0) {
    const { p } = this;
    const j = jobOf(p);
    if (!j) { this.card({ ...base, note: '職業カードがないので、何も起こらない' }); return; }
    if (!j.next) { this.money(p, RULES.topBonus); this.card({ ...base, delta: RULES.topBonus, note: `${j.name}はいちばん上の役職。特別手当をもらう` }); return; }
    const need = Math.max(1, j.from - plus);
    const n = this.spinFor(`${need}〜10で${j.next.name}に昇進`);
    if (n < need) { this.card({ ...base, note: `目は${n}。今回は見送り……` }); return; }
    p.job.up += 1;
    this.card({ ...base, title: `${jobOf(p).name}に昇進！`, note: `${p.job.up + 1}回目の昇進。給料が${usd(jobOf(p).salary)}に上がった`, show: { kind: 'job', id: j.id, up: p.job.up } });
  }

  marry(s, base) {
    const { p } = this;
    if (p.married) { this.money(p, 10000); this.card({ ...base, title: '結婚記念日', text: 'ふたりで過ごした日々に乾杯。', delta: 10000 }); return; }
    const n = this.spinFor('1〜7で結婚');
    if (n > 7 || riders(p) >= RULES.seats) { this.money(p, 5000); this.card({ ...base, title: '気ままなひとり旅', text: '今はまだ、自分の時間を楽しもう。', delta: 5000 }); return; }
    p.married = true;
    this.card({ ...base, title: '結婚！', text: '助手席に、人生の相棒が乗りこんだ。', delta: this.collect(3000), note: '全員からお祝い$3,000ずつ' });
  }

  addRider(base) {
    const { p } = this;
    if (riders(p) >= RULES.seats) { this.card({ ...base, note: '車はもう満員' }); return; }
    if (p.married) {
      p.kids += 1;
      this.card({ ...base, text: base.text || '新しい家族が増えた！', delta: this.collect(1000), note: '全員からお祝い$1,000ずつ' });
    } else {
      p.pets += 1;
      this.card({ ...base, title: '犬がついてきた', text: '後部座席が、すっかり気に入ったらしい。', note: '同乗者が1匹増えた' });
    }
  }

  market(s, base) {
    const n = this.spinFor('株価は？');
    const rate = n <= 3 ? -4000 : n <= 7 ? 3000 : 10000;
    for (const q of this.s.players) if (q.shares && !q.frontier) this.money(q, rate * q.shares);
    const mine = rate * this.p.shares;
    this.card({ ...base, text: n <= 3 ? '株価が急落！' : n <= 7 ? '株価はじわじわ上がった。' : '株価が急上昇！', ...(mine && { delta: mine }), note: `株券1枚につき、全員が${usd(Math.abs(rate))}${rate < 0 ? '払う' : 'もらう'}` });
  }

  // 決算日。返しきれず賭けに出るときは true(選択待ち)
  settle(s) {
    const { p } = this;
    p.settled = true;
    const n = riders(p);
    if (n) {
      this.money(p, n * RULES.family);
      this.card({ space: s.id, title: '決算日', text: `同乗者${n}人ぶんのお祝い金を受け取る。`, delta: n * RULES.family });
    }
    if (!p.notes) {
      if (!n) this.card({ space: s.id, title: '決算日', text: '借金なし。すがすがしい気分で先へ進む。' });
      return false;
    }
    const due = p.notes * RULES.noteDue;
    const sold = [];
    while (p.cash < due && p.treasures.length) {
      const t = p.treasures.map((id) => TREASURES.find((x) => x.id === id)).sort((a, b) => a.value - b.value)[0];
      p.treasures = p.treasures.filter((id) => id !== t.id);
      p.cash += t.value; sold.push(t.name);
    }
    while (p.cash < due && p.houses.length) {
      const h = HOUSES.find((x) => x.id === p.houses[0]);
      p.houses.shift();
      p.cash += h.cost * RULES.houseRate; sold.push(h.name);
    }
    if (p.cash >= due) {
      const k = p.notes;
      p.cash -= due; p.notes = 0;
      this.card({ space: s.id, title: '借金を完済', text: `約束手形${k}枚を、1枚${usd(RULES.noteDue)}で返した。`, delta: -due, ...(sold.length && { note: `${sold.join('、')}を売って返した` }) });
      return false;
    }
    this.s.phase = 'choice';
    this.s.pending = {
      kind: 'gamble', space: s.id, title: '人生最大の賭け', text: `返済額${usd(due)}に届かない。数字を1つ選び、当たれば${usd(RULES.jackpot)}。外れたら全財産を失って開拓地へ。`,
      options: Array.from({ length: WHEEL }, (_, k) => ({ id: String(k + 1), name: String(k + 1), desc: '' })),
    };
    return true;
  }

  gamble(s, pick) {
    const { p } = this;
    const n = this.spinFor(`${pick}に賭ける！`);
    const due = p.notes * RULES.noteDue;
    if (n === pick && p.cash + RULES.jackpot >= due) {
      p.cash += RULES.jackpot - due; p.notes = 0;
      this.card({ space: s.id, title: '奇跡の大逆転！', text: '借金をすべて返し、胸を張って先へ進む。', delta: RULES.jackpot - due });
      return;
    }
    Object.assign(p, { cash: 0, notes: 0, houses: [], treasures: [], shares: 0, insurance: [], items: [], frontier: true });
    this.card({ space: s.id, title: '開拓地へ', text: '全財産を手放し、荒野でやりなおす。', note: `自分の番ごとに、出た目×${usd(RULES.frontier)}をかせぐ` });
  }

  ask(kind, s, options) {
    this.s.phase = 'choice';
    this.s.pending = { kind, space: s.id, title: s.title, text: s.text, options, ...(this.rest && { rest: this.rest, chained: this.chained }) };
  }

  choose(a) {
    const q = this.s.pending;
    const opt = a.type === 'choose' && q.options.find((o) => o.id === a.id);
    if (!opt) return '選択肢から選んでください';
    const { p } = this;
    const s = this.board.spaces[q.space];
    this.s.phase = 'spin';
    this.s.pending = null;
    const base = { space: s.id, title: s.title, choice: true };
    const no = opt.id === 'no';
    switch (q.kind) {
      case 'ready':
        p.ready = true;
        if (!no) { this.money(p, -INSURANCE.car.cost); p.insurance.push('car'); }
        this.emit({ t: 'turn', p: this.i });
        return null; // 続けてルーレットをまわす
      case 'route': {
        const r = s.routes.find((x) => x.id === opt.id);
        p.route = r.to;
        if (r.fee) this.money(p, -r.fee);
        this.card({ ...base, title: r.name, text: 'この道を進むことにした。', ...(r.fee && { delta: -r.fee }) });
        break;
      }
      case 'job': if (no) this.card({ ...base, text: '職業カードは受け取らなかった。' }); else this.hire(s, opt.id); break;
      case 'insure':
        if (no) { this.card({ ...base, text: '保険には入らなかった。' }); break; }
        this.money(p, -INSURANCE[opt.id].cost); p.insurance.push(opt.id);
        this.card({ ...base, title: `${INSURANCE[opt.id].name}に加入`, text: INSURANCE[opt.id].desc, delta: -INSURANCE[opt.id].cost });
        break;
      case 'house': {
        if (no) { this.card({ ...base, text: '今回は買わなかった。' }); break; }
        const h = HOUSES.find((x) => x.id === opt.id);
        this.money(p, -h.cost); p.houses.push(h.id);
        this.card({ ...base, title: '家を買った', text: h.text, delta: -h.cost, show: { kind: 'house', id: h.id } });
        break;
      }
      case 'stock': {
        if (no) { this.card({ ...base, text: '今回は買わなかった。' }); break; }
        const k = Number(opt.id);
        this.money(p, -k * RULES.sharePrice); p.shares += k;
        this.card({ ...base, text: `株券を${k}枚買った。`, delta: -k * RULES.sharePrice });
        break;
      }
      case 'gamble': this.gamble(s, Number(opt.id)); break;
      case 'lot': {
        if (no) { this.card({ ...base, text: '今回は見送った。懐はあたたかいまま。' }); break; }
        this.money(p, -LOT);
        const n = this.spinFor(s.title);
        const win = n === 10 ? 200000 : n >= 8 ? 80000 : n >= 5 ? LOT : 0;
        this.money(p, win);
        this.card({ ...base, text: n === 10 ? '大当たり！ 鐘が鳴りやまない。' : win > LOT ? '当たり！' : win ? '元は取れた。' : 'はずれ。参加賞は深呼吸。', ...(win !== LOT && { delta: win - LOT }) });
        break;
      }
      case 'duel': {
        const vi = Number(opt.id);
        const v = this.s.players[vi];
        let a1; let b1;
        do { a1 = this.roll(); b1 = this.roll(); } while (a1 === b1);
        const n = Math.abs(a1 - b1) * 4000;
        const win = a1 > b1;
        this.money(p, win ? n : -n);
        this.money(v, win ? -n : n);
        this.emit({ t: 'duel', p: this.i, q: vi, a: a1, b: b1, n, title: s.title });
        break;
      }
      default: break;
    }
    if (q.rest) this.move(q.rest, q.chained); else this.nextTurn();
    return null;
  }

  arrive() {
    const { p } = this;
    this.s.arrived += 1;
    p.goal = this.s.arrived;
    const bonus = RULES.arrive[p.goal - 1] ?? 0;
    this.money(p, bonus);
    this.card({ space: this.board.goal, title: 'ゴールに到着', text: `${p.goal}番のりでゴール！`, ...(bonus && { delta: bonus }) });
  }

  // 旅を終えた人のルーレット。ゴールした人は奇数でもらい偶数で払う。開拓地ではいつでもかせげる
  afterSpin() {
    const { p } = this;
    this.after(p, this.i, this.spinFor(p.frontier ? '開拓地' : '奇数でもらい、偶数で払う。7は大当たり'));
    this.nextTurn();
  }
  after(q, i, n) {
    const got = q.frontier ? n * RULES.frontier : n === 7 ? RULES.lucky : n % 2 ? n * RULES.after : -Math.min(q.cash, n * RULES.after); // 借金にはならない
    q.cash += got;
    this.emit({ t: 'bonus', p: i, n, got, frontier: q.frontier });
  }

  nextTurn() {
    const { s } = this;
    if (s.players.every(isDone)) { this.finish(); return; }
    for (;;) {
      s.turn = (s.turn + 1) % s.players.length;
      if (s.turn === 0) s.round += 1;
      const q = s.players[s.turn];
      if (isDone(q)) {
        if (!q.cpu) { this.emit({ t: 'turn', p: s.turn }); return; } // 人は自分でまわす
        this.after(q, s.turn, this.roll()); // CPUはすぐに済ませる
        continue;
      }
      if (q.skip) { q.skip = false; this.emit({ t: 'turn', p: s.turn, skipped: true }); continue; }
      break;
    }
    this.emit({ t: 'turn', p: s.turn });
    askReady(s);
  }

  finish() {
    const { s } = this;
    s.phase = 'over';
    const rows = s.players.map((p, i) => {
      const lines = [['所持金', p.cash]];
      if (!p.settled && riders(p)) lines.push([`同乗者${riders(p)}人`, riders(p) * RULES.family]);
      for (const id of p.houses) { const h = HOUSES.find((x) => x.id === id); lines.push([`${h.name}を売却`, h.cost * RULES.houseRate]); }
      for (const id of p.treasures) { const t = TREASURES.find((x) => x.id === id); lines.push([t.name, t.value]); }
      if (p.shares) lines.push([`株券${p.shares}枚`, p.shares * RULES.share]);
      if (p.notes) lines.push([`約束手形${p.notes}枚の返済`, -p.notes * RULES.noteDue]);
      return { p: i, lines, total: lines.reduce((n, l) => n + l[1], 0) };
    });
    rows.sort((a, b) => b.total - a.total);
    rows.forEach((r, i) => { r.rank = i && rows[i - 1].total === r.total ? rows[i - 1].rank : i + 1; });
    s.result = rows;
    this.emit({ t: 'final' });
  }
}

// CPUと、時間切れ・切断中の人の代わりに動く簡単な思考。cautious は本人不在のときの控えめな動き。
export function autoAction(state, rng = Math.random, cautious = false) {
  const p = state.players[state.turn];
  if (isDone(p)) return { type: 'spin' };
  const any = (l) => l[Math.floor(rng() * l.length)];
  if (state.phase === 'choice') {
    const { kind, options } = state.pending;
    const no = options.find((o) => o.id === 'no');
    const rest = options.filter((o) => o.id !== 'no');
    const pick = (o) => ({ type: 'choose', id: o.id });
    if (kind === 'job') { // 給料の高いほう。いまより下がるなら断る
      const best = rest.map((o) => ({ o, n: jobCard(o.id).salary })).sort((a, b) => b.n - a.n)[0];
      return pick(best.n > (jobOf(p)?.salary ?? 0) ? best.o : no);
    }
    if (kind === 'house') return pick(cautious ? no : rng() < 0.75 ? rest.at(-1) : any(options));
    if (['insure', 'stock', 'lot', 'ready'].includes(kind)) return pick(cautious || (kind === 'lot' && p.cash < 60000) || rng() < 0.35 ? no : any(rest));
    return pick(any(options));
  }
  if (p.notes && p.cash > RULES.noteGet + 15000) return { type: 'repay' };
  if (!cautious && rng() < 0.5) {
    if (p.items.includes('split')) return { type: 'item', item: 'split' };
    if (p.items.includes('express') && !p.boost) return { type: 'item', item: 'express' };
    if (p.items.includes('pick')) return { type: 'item', item: 'pick', n: 1 + Math.floor(rng() * WHEEL) };
    if (p.items.includes('delay')) {
      const t = state.players
        .map((q, i) => ({ q, i }))
        .filter(({ q }) => q !== p && !isDone(q) && !q.skip)
        .sort((a, b) => b.q.cash - a.q.cash)[0];
      if (t) return { type: 'item', item: 'delay', target: t.i };
    }
  }
  return { type: 'spin' };
}
