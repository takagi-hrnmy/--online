// プロフィールの画面。これまでの成績を見て、飾りを付け替える。
import { usd } from '../shared/catalog.js';
import { summary } from '../shared/record.js';
import { closetHtml, KINDS, kindSize, lookHtml, openShelf, picked } from './closet.js';
import { myCard, purse } from './purse.js';
import { $, sheet } from './ui.js';

const TABS = { all: 'すべて', friends: '友だちと', cpu: 'CPUだけ' };
const rate = (n, all) => (all ? `${Math.round((n / all) * 1000) / 10}%` : '－');
let tab = 'all';

const tile = (name, n, kind) => `<div><dt>${name}</dt><dd>${n}<small>/ ${kindSize(kind)}個</small></dd></div>`;
const gotHtml = (card) => Object.entries(KINDS).map(([kind, name]) => tile(name, card[kind], kind)).join('');
function statsHtml(record, kind) {
  const r = summary(record, kind);
  return `<div class="tabs" role="group" aria-label="対戦の種類">${Object.entries(TABS).map(([k, v]) => `<button data-tab="${k}" aria-pressed="${k === kind}">${v}</button>`).join('')}</div>
    <dl class="tiles"><div><dt>プレイ回数</dt><dd>${r.plays}<small>回</small></dd></div><div><dt>勝率（1位）</dt><dd>${rate(r.ranks[0], r.plays)}</dd></div>
      <div><dt>最高資産</dt><dd>${r.best === null ? '－' : usd(r.best)}</dd></div><div><dt>平均資産</dt><dd>${r.mean === null ? '－' : usd(r.mean)}</dd></div></dl>
    <table class="ranks"><thead><tr><th>順位</th><th>回数</th><th colspan="2">確率</th></tr></thead><tbody>${r.ranks.map((n, i) => `<tr${n ? '' : ' class="zero"'}><th>${i + 1}位</th><td>${n}回</td><td class="bar-cell"><i style="width:${r.plays ? (n / r.plays) * 100 : 0}%"></i></td><td>${rate(n, r.plays)}</td></tr>`).join('')}</tbody></table>
    <p class="have">${r.plays ? '最後まで遊んだゲームだけを数えています。' : 'まだ記録がありません。最後まで遊ぶと、ここに成績が出ます。'}</p>`;
}

// 同じ部屋の人のプロフィール。hand はゲーム中の手持ち。成績は ask で頼み、showCard で届く
let waiting = null;
export function showCard({ id, card }) { if (waiting?.id === id) waiting.fill(card); }
export function openPlayer({ member, mine, hand = '', first = 'card', ask, setup }) {
  const cpu = member.cpu;
  let part = cpu && hand ? 'hand' : first; let kind = 'all'; let card = mine ? myCard() : undefined; // undefined: まだ届いていない
  const me = { id: member.id, fill: (c) => { card = c; me.draw?.(); } };
  waiting = me;
  sheet({
    title: mine ? '自分' : `${member.name}さん`,
    body: `<div class="look">${lookHtml({ name: member.name, icon: member.icon, bubble: member.bubble, wheel: member.wheel })}</div>${hand && !cpu ? '<div class="tabs two" role="group" aria-label="見るもの"><button data-part="card">プロフィール</button><button data-part="hand">いまの手持ち</button></div>' : ''}<div class="stats" id="w-body"></div>`,
    setup: (d) => {
      setup?.();
      me.draw = () => {
        for (const b of d.querySelectorAll('[data-part]')) b.setAttribute('aria-pressed', b.dataset.part === part);
        $('#w-body', d).innerHTML = part === 'hand' ? hand
          : cpu ? '<p class="have">CPUなので、成績はありません。</p>'
            : card ? `${statsHtml(card.record, kind)}<h2>集めたもの</h2><dl class="tiles">${gotHtml(card)}</dl>`
              : `<p class="have">${card === null ? 'この人の成績は、まだ届いていません。' : '読み込み中…'}</p>`;
      };
      d.addEventListener('click', (e) => {
        const b = e.target.closest('[data-part],[data-tab]');
        if (!b) return;
        if (b.dataset.part) part = b.dataset.part; else kind = b.dataset.tab;
        me.draw();
      });
      me.draw();
      if (!mine && !cpu) ask(member.id);
    },
  }).then(() => { if (waiting === me) waiting = null; });
}

// user() はいまの名前と見た目。wear(飾り) は付け替えを保存する
export function openProfile(app, { user, wear, exit, edit, gacha, gear }) {
  app.innerHTML = `<main class="page profile"><header class="bar"><button class="btn ghost small" data-p="back">もどる</button><h1>プロフィール</h1>${gear}</header>
    <section class="box"><div class="look" id="r-look"></div><div class="row"><button class="btn" data-p="edit">名前とアイコン</button><button class="btn" data-p="skins">飾りを変える</button></div></section>
    <section class="box"><h2>成績</h2><div class="stats" id="r-stats"></div></section>
    <section class="box"><h2>集めたもの</h2><dl class="tiles" id="r-got"></dl><button class="btn gachabtn wide" data-p="gacha">ガチャをひく</button></section>
    <div id="g-list"></div></main>`;
  const stats = () => { $('#r-stats').innerHTML = statsHtml(purse().record, tab); };
  const draw = () => {
    $('#r-look').innerHTML = lookHtml(user(), true);
    $('#r-got').innerHTML = `${gotHtml(myCard())}<div class="wide"><dt>全財産</dt><dd>${usd(purse().money)}</dd></div>`;
    $('#g-list').innerHTML = closetHtml(user());
  };
  app.onclick = async (e) => {
    const b = e.target.closest('[data-p],[data-tab],[data-wear],[data-shelf]');
    if (!b) return;
    if (b.dataset.p) { ({ back: exit, edit, gacha, skins: () => $('#g-list').scrollIntoView({ behavior: 'smooth' }) })[b.dataset.p](); return; }
    if (b.dataset.shelf) { openShelf(b.dataset.shelf); draw(); return; }
    if (b.dataset.tab) { tab = b.dataset.tab; stats(); return; }
    const next = picked(b, user());
    if (next && await wear(next) && $('#r-look')) draw();
  };
  stats(); draw();
}
