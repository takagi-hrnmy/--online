// ゲーム中の画面。サーバーから届いたイベントを順番に演出し、終わったら操作を出す。
import { eventMs, isDone, jobOf, riders, stepMs, WHEEL } from '../shared/engine.js';
import { INSURANCE, ITEMS, RULES, usd } from '../shared/catalog.js';
import { BoardView, signed, tileColor, tileMark } from './boardview.js';
import { COLORS, esc, iconHtml, notesHtml, playCard, stampHtml } from './icons.js';
import { wheelHtml } from './wheel-art.js';
import { $, confirmBox, sheet, toast } from './ui.js';
import { sfx } from './sfx.js';
import { bubbleClass } from './chat.js';
import { openPlayer } from './profile.js';
import { purse } from './purse.js';

const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });

export class GameView {
  constructor(root, { map, msg, chat, send, leave, scene }) {
    Object.assign(this, { root, send, leave, map, chat });
    this.queue = []; this.running = false; this.angle = 0; this.dead = false;
    this.active = msg.game.phase === 'over' ? -1 : msg.game.turn;
    root.innerHTML = `<div class="game">
      <header class="top"><div class="chips" role="group" aria-label="プレイヤー"></div>
        <div class="tools"><button data-do="chat" class="chatbtn">チャット<span class="badge" hidden></span></button><button data-set>設定</button><button data-do="quit">退出</button></div></header>
      <div class="stage"><div class="board" tabindex="-1"></div>
        <div class="spinbox" hidden><div class="turning"></div><p class="why"></p></div><div class="cardbox" hidden></div></div>
      <footer class="dock"></footer></div>`;
    $('.game', root).append(chat.el);
    this.apply(msg);
    this.board = new BoardView($('.board', root), map, (s) => this.about(s), { scene, onPiece: (i) => this.profile(i) });
    this.board.setPlayers(this.g.players.map((p, i) => ({ ...p, icon: this.members[i].icon, me: i === this.mine })));
    this.board.placeAll(this.g.players.map((p) => p.pos));
    this.shown = this.g.players.map((p) => p.cash);
    this.pins = this.members.map((m) => JSON.stringify([m.name, m.icon])).join();
    root.onclick = (e) => this.click(e);
    this.clock = setInterval(() => this.tick(), 500);
    this.onSize = () => { if (!this.running) this.board.focus(this.g.players[this.g.turn].pos, true); };
    addEventListener('resize', this.onSize);
    chat.onSay = (l) => this.say(l);
    chat.badge();
    requestAnimationFrame(() => { if (!this.dead) this.settle(); });
  }

  destroy() { this.dead = true; this.chat.onSay = null; clearInterval(this.clock); removeEventListener('resize', this.onSize); this.root.onclick = null; this.closeChoice(); }

  say(l) {
    const i = this.g.players.findIndex((p) => p.id === l.from);
    if (i < 0 || this.dead) return false;
    this.board.say(i, iconHtml(this.members[i].icon), l.stamp ? stampHtml(l.stamp) : `<p>${esc(l.text)}</p>`, l.stamp ? 3500 : 3000 + [...l.text].length * 60, l.stamp ? '' : bubbleClass(l.bubble));
    return true;
  }

  apply(msg) {
    this.g = msg.game; this.members = msg.members; this.host = msg.host; this.you = msg.you; this.prize = msg.prize;
    this.mine = this.g.players.findIndex((p) => p.id === msg.you);
    this.deadline = Date.now() + msg.left;
  }

  update(msg) {
    if (msg.type === 'room') { // 接続状態やアイコンだけの変更
      this.members = msg.members; this.host = msg.host; this.prize = msg.prize;
      this.g.players.forEach((p, i) => { p.cpu = msg.game.players[i].cpu; p.id = msg.game.players[i].id; p.name = msg.game.players[i].name; });
      this.deadline = Date.now() + msg.left;
      const pins = this.members.map((m) => JSON.stringify([m.name, m.icon])).join();
      if (pins !== this.pins) {
        this.pins = pins;
        this.board.setPlayers(this.g.players.map((p, i) => ({ ...p, icon: this.members[i].icon, me: i === this.mine })));
        this.board.setActive(this.active);
      }
      this.chips(); if (!this.running) this.dock();
      if (!this.running && this.g.phase === 'over') this.results();
      return;
    }
    this.queue.push(msg);
    if (!this.running) this.run();
  }

  async run() {
    this.running = true;
    this.closeChoice();
    while (this.queue.length && !this.dead) {
      const msg = this.queue.shift();
      this.waiting = false;
      this.dock(true);
      // 画面を見ていなかった間にたまった分は、演出を飛ばして追いつく
      const quick = document.hidden || this.queue.length > 0 || !msg.events.length;
      if (!quick) for (const e of msg.events) { if (this.dead) return; await this.show(e); }
      this.apply(msg);
      this.board.placeAll(this.g.players.map((p) => p.pos));
    }
    this.running = false;
    if (!this.dead) this.settle();
  }

  settle() {
    this.shown = this.g.players.map((p) => p.cash);
    this.active = this.g.phase === 'over' ? -1 : this.g.turn;
    this.board.setActive(this.active);
    const mine = this.g.phase !== 'over' && this.g.turn === this.mine;
    if (mine && !this.wasMine) this.board.track(); // 自分の番になったら、自分のコマへもどす
    this.wasMine = mine;
    this.board.focus(this.g.players[this.g.turn].pos, this.running);
    this.chips(); this.dock();
    if (this.g.phase === 'over') { this.results(); return; }
    if (this.g.turn === this.mine) {
      sfx.turn();
      if (this.g.phase === 'choice') this.choice();
    }
  }

  async show(e) {
    const ms = eventMs(e);
    const p = this.g.players[e.p];
    if (e.p !== undefined && this.active !== e.p) { this.active = e.p; this.board.setActive(e.p); this.chips(); this.dock(true); }
    if (e.t === 'spin') await this.spin(e.n, `${p.name}さん ${e.why === 'すすむ' ? '' : e.why}`, ms, this.members[e.p].wheel);
    else if (e.t === 'move') { if (e.p === this.mine) this.board.track(); await this.board.walk(e.p, e.path, stepMs(e.path), sfx.step); await wait(300); } else if (e.t === 'card') {
      const s = this.board.board.spaces[e.space];
      this.cash(e.cash);
      (e.delta > 0 ? sfx.gain : e.delta < 0 ? sfx.loss : sfx.card)();
      await this.pop(`<div class="event" style="--t:${tileColor(s)}"><header>${iconHtml(this.members[e.p].icon)}<span>${esc(p.name)}</span><em>${esc(e.choice ? '決定' : tileMark(s))}</em></header><h3>${esc(e.title)}</h3>${e.text ? `<p>${esc(e.text)}</p>` : ''}${e.show ? playCard(e.show) : e.delta ? notesHtml(e.delta) : ''}${e.delta ? `<strong class="${e.delta > 0 ? 'up' : 'down'}">${signed(e.delta)}</strong>` : ''}${e.note ? `<p class="memo">${esc(e.note)}</p>` : ''}</div>`, ms);
    } else if (e.t === 'pay' || e.t === 'item') {
      this.cash(e.cash); (e.t === 'pay' ? sfx.gain : sfx.card)();
      await this.pop(`<div class="event slim" style="--t:${e.t === 'pay' ? '#2f7f4f' : '#6b4796'}"><header>${iconHtml(this.members[e.p].icon)}<span>${esc(p.name)}</span></header>${e.t === 'pay' ? `<p>${esc(e.text)}</p>${notesHtml(e.n)}<strong class="up">${signed(e.n)}</strong>` : `<h3>${esc(e.title)}</h3><p>${esc(e.text)}</p>`}</div>`, ms);
    } else if (e.t === 'duel') {
      const q = this.g.players[e.q]; const win = e.a > e.b;
      const side = (i, who, n, w) => `<div class="${w ? 'won' : ''}">${iconHtml(this.members[i].icon)}<b>${n}</b><span>${esc(who.name)}</span></div>`;
      setTimeout(() => { if (!this.dead) this.cash(e.cash); }, 1200);
      sfx.fanfare();
      await this.pop(`<div class="event" style="--t:#c2571f"><h3>${esc(e.title)}</h3><div class="duel">${side(e.p, p, e.a, win)}<i>対</i>${side(e.q, q, e.b, !win)}</div><p class="memo">${esc((win ? p : q).name)}さんの勝ち！ ${usd(e.n)}もらう</p></div>`, ms);
    } else if (e.t === 'bonus') {
      this.cash(e.cash); const lucky = !e.frontier && e.n === 7;
      (lucky ? sfx.fanfare : e.got < 0 ? sfx.loss : sfx.gain)();
      toast(`${p.name}さん ${e.frontier ? '開拓地' : 'ゴール後のルーレット'}で${e.n}。${lucky ? 'ラッキーボーナス！ ' : ''}${e.got ? signed(e.got) : '払うお金がないので、そのまま'}`);
      await wait(ms);
    } else if (e.t === 'turn' && e.skipped) { toast(`${p.name}さんは1回休み`); await wait(ms); } else await wait(ms);
    if (e.cash) this.cash(e.cash);
  }

  // look はまわす人が付けているルーレット。みんなの画面に同じ絵で出る
  async spin(n, why, ms, look) {
    const box = $('.spinbox', this.root);
    if (this.look !== (look ?? '')) { this.look = look ?? ''; $('.turning', box).innerHTML = wheelHtml(look); }
    const disc = [...box.querySelectorAll('.disc')];
    $('.why', box).textContent = why;
    box.hidden = false; box.classList.remove('hit');
    const turn = (t) => disc.forEach((d) => { d.style.transition = t; d.style.transform = `rotate(${this.angle}deg)`; });
    turn('none'); void box.getBoundingClientRect();
    const to = -(n - 1) * 36;
    this.angle = to + Math.ceil((this.angle + 1440 - to) / 360) * 360;
    turn('');
    sfx.spin();
    await wait(ms - 550);
    $('.why', box).textContent = `${n}！`; box.classList.add('hit'); sfx.card();
    await wait(550);
    box.hidden = true;
  }

  async pop(html, ms) {
    const box = $('.cardbox', this.root);
    box.innerHTML = html; box.hidden = false;
    await Promise.race([wait(ms), new Promise((r) => { box.onclick = r; })]);
    box.hidden = true;
  }

  cash(list) {
    if (!list || this.dead) return; // 演出の途中で部屋を出たとき
    this.shown = list;
    this.chips();
  }

  chips() {
    $('.chips', this.root).innerHTML = this.g.players.map((p, i) => {
      const m = this.members[i];
      const tag = p.goal ? `${p.goal}着` : p.frontier ? '開拓地' : p.skip ? '休み' : m.cpu ? 'CPU' : m.online ? '' : '切断中';
      return `<button data-player="${i}" class="chip${i === this.active ? ' on' : ''}${m.online ? '' : ' off'}" style="--c:${COLORS[p.color]}"><span class="face">${iconHtml(m.icon)}</span><span class="nm">${esc(p.name)}${i === this.mine ? '<small>自分</small>' : ''}</span><b>${usd(this.shown[i])}${tag ? `<em>${tag}</em>` : ''}</b></button>`;
    }).join('');
    const on = $('.chip.on', this.root); const strip = on?.parentElement;
    if (strip && strip.scrollWidth > strip.clientWidth) strip.scrollTo({ left: on.offsetLeft - strip.clientWidth / 2 + on.offsetWidth / 2, behavior: 'smooth' });
  }

  dock(busy = false) {
    const el = $('.dock', this.root);
    const p = this.g.players[this.active < 0 ? 0 : this.active];
    const me = this.g.players[this.mine];
    const myTurn = !busy && !this.waiting && this.g.phase !== 'over' && this.g.turn === this.mine;
    el.classList.toggle('mine', myTurn);
    const done = isDone(me);
    const cards = done ? '' : me.items.map((id, k) => `<button data-item="${id}" data-k="${k}" class="ticket"${myTurn && this.g.phase === 'spin' ? '' : ' aria-disabled="true"'}>${esc(ITEMS[id].name)}</button>`).join('');
    let main;
    if (this.g.phase === 'over' && !busy) main = '<button class="btn big" data-do="results">結果を見る</button>';
    else if (myTurn && this.g.phase === 'spin') main = `<button class="btn big red spin" data-do="spin">${done ? `<span>まわす<small>${me.frontier ? `出た目×${usd(RULES.frontier)}をもらう` : `奇数＋、偶数−　7で${usd(RULES.lucky)}`}</small></span>` : me.boost ? 'まわす（2倍）' : 'ルーレットをまわす'}</button>`;
    else if (myTurn) main = '<button class="btn big yellow" data-do="choose">えらぶ</button>';
    else main = `<p class="turnof" style="--c:${COLORS[p.color]}">${iconHtml(this.members[this.g.players.indexOf(p)].icon)}<span>${esc(p.name)}さんの番${!busy && this.g.phase === 'choice' ? '<small>えらんでいます</small>' : ''}</span></p>`;
    el.innerHTML = `<button class="mini" data-do="spin" tabindex="-1" aria-hidden="true">${wheelHtml(this.members[this.mine]?.wheel)}</button><div class="act">${main}<div class="cards"><button class="ticket own" data-do="hand">手持ちを見る</button>${myTurn && this.g.phase === 'spin' && !done && me.notes && me.cash >= RULES.noteGet ? '<button class="ticket repay" data-do="repay">手形を返す</button>' : ''}${cards}</div><div class="time" hidden><i></i></div></div>`;
    for (const d of el.querySelectorAll('.disc')) d.style.transform = `rotate(${this.angle}deg)`;
  }

  tick() {
    const bar = $('.time', this.root);
    if (!bar) return;
    const left = this.deadline - Date.now();
    const show = !this.running && this.g.phase !== 'over' && this.g.turn === this.mine && left < 15000 && left > 0;
    bar.hidden = !show;
    if (show) bar.firstElementChild.style.width = `${(left / 15000) * 100}%`;
  }

  act(action) {
    if (this.running || this.waiting || this.g.turn !== this.mine) return;
    if (!this.send({ type: 'act', seq: this.g.seq, action })) return;
    this.waiting = true;
    this.closeChoice();
    this.dock();
    // 届かなかったときに操作できないままにしない
    setTimeout(() => { if (this.waiting && !this.running && !this.dead) { this.waiting = false; this.dock(); } }, 3000);
  }

  click(e) {
    const b = e.target.closest('[data-do],[data-player],[data-item]');
    if (!b) return;
    if (b.dataset.player) { this.profile(Number(b.dataset.player)); return; }
    if (b.dataset.item) { this.item(b.dataset.item); return; }
    const go = {
      spin: () => { if (this.g.phase === 'spin') this.act({ type: 'spin' }); else if (this.g.phase === 'choice' && this.g.turn === this.mine && !this.running) this.choice(); },
      choose: () => this.choice(),
      hand: () => this.profile(this.mine, 'hand'),
      repay: () => this.act({ type: 'repay' }),
      results: () => this.results(),
      chat: () => this.chat.open(true),
      quit: async () => { if (await confirmBox('ゲームから退出', this.g.phase === 'over' ? '部屋を出ます。' : '途中で出ると、続きはCPUが代わりに進めます。もう戻れません。', '退出する')) this.leave(); },
    };
    go[b.dataset.do]?.();
  }


  closeChoice() { for (const d of document.querySelectorAll('dialog.turnonly')) { d.close(); d.remove(); } }
  mySheet(o) {
    return sheet({ ...o, setup: (d, done) => { d.classList.add('turnonly'); o.setup?.(d, done); } });
  }

  async choice() {
    if (document.querySelector('dialog.turnonly') || !this.g.pending) return;
    const q = this.g.pending;
    if (q.kind === 'gamble') {
      const n = await this.mySheet({ title: q.title, body: `<p>${esc(q.text)}</p><div class="nums">${q.options.map((o) => `<button class="btn red" data-close="${o.id}">${o.name}</button>`).join('')}</div>` });
      if (n) this.act({ type: 'choose', id: n });
      return;
    }
    const cards = q.options.some((o) => o.job || o.house);
    const v = await this.mySheet({
      title: q.title,
      body: `<p>${esc(q.text)}</p><div class="opts${cards ? ' withcards' : ''}">${q.options.map((o) => `<button data-close="${esc(o.id)}">${o.job ? playCard({ kind: 'job', id: o.job, up: -1 }) : ''}${o.player === undefined ? '' : iconHtml(this.members[o.player].icon)}<span><b>${esc(o.name)}</b><small>${esc(o.desc)}</small></span></button>`).join('')}</div><p class="have">いまの所持金 ${usd(this.g.players[this.mine].cash)}</p>`,
    });
    if (v) this.act({ type: 'choose', id: v });
  }

  async item(id) {
    const it = ITEMS[id];
    const can = !isDone(this.g.players[this.mine]) && !this.running && !this.waiting && this.g.turn === this.mine && this.g.phase === 'spin';
    let body = `<p>${esc(it.desc)}</p>`;
    if (can && id === 'pick') body += `<div class="nums">${Array.from({ length: WHEEL }, (_, i) => `<button class="btn" data-close="${i + 1}">${i + 1}</button>`).join('')}</div>`;
    else if (can && id === 'delay') body += `<div class="opts">${this.g.players.map((p, i) => (i === this.mine || isDone(p) || p.skip ? '' : `<button data-close="${i}">${iconHtml(this.members[i].icon)}<span><b>${esc(p.name)}さん</b></span></button>`)).join('')}</div>`;
    else if (can) body += '<button class="btn red wide" data-close="use">使う</button>';
    else body += '<p class="have">自分の番で、ルーレットをまわす前に使えます。</p>';
    const v = await this.mySheet({ title: it.name, body });
    if (!v) return;
    this.act({ type: 'item', item: id, ...(id === 'pick' && { n: Number(v) }), ...(id === 'delay' && { target: Number(v) }) });
  }

  about(s) {
    sheet({ title: s.title, body: `<p class="kind" style="--t:${tileColor(s)}">${esc(tileMark(s))}</p><p>${esc(s.text || 'とくに説明はありません。')}</p>` });
  }

  // 名札やコマを押したとき。相手ならプロフィール、自分なら手持ちから見せる
  profile(i, first = i === this.mine ? 'hand' : 'card') {
    const p = this.g.players[i];
    const hand = [
      ...(p.job ? [playCard({ kind: 'job', ...p.job })] : []), ...p.houses.map((id) => playCard({ kind: 'house', id })),
      ...p.treasures.map((id) => playCard({ kind: 'treasure', id })), ...p.items.map((id) => playCard({ kind: 'item', id })),
    ];
    const rows = [['所持金', usd(this.shown[i])], ['約束手形', p.notes ? `${p.notes}枚（決算日に${usd(p.notes * RULES.noteDue)}返済）` : 'なし'], ['職業', jobOf(p)?.name ?? 'なし（日雇い）'],
      ['同乗者', riders(p) ? [p.married && '結婚相手', p.kids && `子ども${p.kids}人`, p.pets && `犬${p.pets}匹`].filter(Boolean).join('、') : 'なし'],
      ['株券', `${p.shares}枚`], ['保険証券', p.insurance.map((x) => INSURANCE[x].name).join('、') || 'なし']];
    openPlayer({ member: this.members[i], mine: i === this.mine, first, ask: (id) => this.send({ type: 'look', id }), hand: `${hand.length ? `<div class="hand">${hand.join('')}</div>` : ''}<dl class="info">${rows.map(([a, b]) => `<dt>${a}</dt><dd>${esc(b)}</dd>`).join('')}</dl>`, setup: () => { this.board.track(); this.board.focus(p.pos); } });
  }

  results() {
    if (document.querySelector('dialog.result')) return;
    sfx.fanfare();
    const r = this.g.result; const isHost = this.host === this.you;
    sheet({
      title: `${this.g.players[r[0].p].name}さんの優勝！`,
      body: `<ol class="rank">${r.map((x) => { const p = this.g.players[x.p]; return `<li style="--c:${COLORS[p.color]}"><details${x.rank === 1 || x.p === this.mine ? ' open' : ''}><summary><b>${x.rank}</b>${iconHtml(this.members[x.p].icon)}<span>${esc(p.name)}</span><strong>${usd(x.total)}</strong></summary><dl class="info">${x.lines.map(([a, n]) => `<dt>${esc(a)}</dt><dd>${usd(n)}</dd>`).join('')}</dl></details></li>`; }).join('')}</ol>
        ${this.prize ? `<p class="earned">ガチャ用の全財産 <strong class="up">${signed(this.prize.n)}</strong><small>合計 ${usd(purse().money)}</small></p>` : ''}
        <div class="row"><button class="btn ghost" data-close="quit">部屋を出る</button>${isHost ? '<button class="btn red" data-close="again">同じ部屋でもう一度</button>' : ''}</div>${isHost ? '' : '<p class="have">部屋主が「もう一度」を押すと、同じ部屋で続けて遊べます。</p>'}`,
      setup: (d) => d.classList.add('result', 'turnonly'),
    }).then((v) => { if (v === 'quit') this.leave(); if (v === 'again') this.send({ type: 'again' }); });
  }
}
