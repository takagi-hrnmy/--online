// プロフィールの画面。これまでの成績を見て、飾りを付け替える。
import { usd } from '../shared/catalog.js';
import { closetHtml, countWear, lookHtml, picked } from './closet.js';
import { purse, results } from './purse.js';
import { $ } from './ui.js';

const TABS = { all: 'すべて', friends: '友だちと', cpu: 'CPUだけ' };
const rate = (n, all) => (all ? `${Math.round((n / all) * 1000) / 10}%` : '－');
let tab = 'all';

// user() はいまの名前と見た目。wear(飾り) は付け替えを保存する
export function openProfile(app, { user, wear, exit, edit, gacha, gear }) {
  app.innerHTML = `<main class="page profile"><header class="bar"><button class="btn ghost small" data-p="back">もどる</button><h1>プロフィール</h1>${gear}</header>
    <section class="box"><div class="look" id="r-look"></div><div class="row"><button class="btn" data-p="edit">名前とアイコン</button><button class="btn" data-p="skins">フレームと吹き出し</button></div></section>
    <section class="box"><h2>成績</h2><div class="tabs" role="group" aria-label="対戦の種類">${Object.entries(TABS).map(([k, v]) => `<button data-tab="${k}">${v}</button>`).join('')}</div><div id="r-stats"></div></section>
    <section class="box"><h2>集めたもの</h2><dl class="tiles" id="r-got"></dl><button class="btn gachabtn wide" data-p="gacha">ガチャをひく</button></section>
    <div id="g-list"></div></main>`;
  const stats = () => {
    const r = results(tab);
    for (const b of app.querySelectorAll('[data-tab]')) b.setAttribute('aria-pressed', b.dataset.tab === tab);
    $('#r-stats').innerHTML = `<dl class="tiles"><div><dt>プレイ回数</dt><dd>${r.plays}<small>回</small></dd></div><div><dt>勝率（1位）</dt><dd>${rate(r.ranks[0], r.plays)}</dd></div>
        <div><dt>最高資産</dt><dd>${r.best === null ? '－' : usd(r.best)}</dd></div><div><dt>平均資産</dt><dd>${r.mean === null ? '－' : usd(r.mean)}</dd></div></dl>
      <table class="ranks"><thead><tr><th>順位</th><th>回数</th><th colspan="2">確率</th></tr></thead><tbody>${r.ranks.map((n, i) => `<tr${n ? '' : ' class="zero"'}><th>${i + 1}位</th><td>${n}回</td><td class="bar-cell"><i style="width:${r.plays ? (n / r.plays) * 100 : 0}%"></i></td><td>${rate(n, r.plays)}</td></tr>`).join('')}</tbody></table>
      <p class="have">${r.plays ? '最後まで遊んだゲームだけを数えています。' : 'まだ記録がありません。最後まで遊ぶと、ここに成績が出ます。'}</p>`;
  };
  const draw = () => {
    const tile = (name, [n, all]) => `<div><dt>${name}</dt><dd>${n}<small>/ ${all}個</small></dd></div>`;
    $('#r-look').innerHTML = lookHtml(user());
    $('#r-got').innerHTML = `${tile('フレーム', countWear('frame'))}${tile('吹き出し', countWear('bubble'))}<div class="wide"><dt>全財産</dt><dd>${usd(purse().money)}</dd></div>`;
    $('#g-list').innerHTML = closetHtml(user());
  };
  app.onclick = async (e) => {
    const b = e.target.closest('[data-p],[data-tab],[data-wear]');
    if (!b) return;
    if (b.dataset.p) { ({ back: exit, edit, gacha, skins: () => $('#g-list').scrollIntoView({ behavior: 'smooth' }) })[b.dataset.p](); return; }
    if (b.dataset.tab) { tab = b.dataset.tab; stats(); return; }
    const next = picked(b, user());
    if (next && await wear(next) && $('#r-look')) draw();
  };
  stats(); draw();
}
