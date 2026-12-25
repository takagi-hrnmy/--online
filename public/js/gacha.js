// ガチャの画面。全財産でひき、手に入れた飾りをその場で付け替える。
import { MANY, PITY, PRICE, PRIZES, RARITY, REFUND } from '../shared/wear.js';
import { usd } from '../shared/catalog.js';
import { closetHtml, lookHtml, openShelf, picked, rareHtml, wearHtml } from './closet.js';
import { notesHtml } from './icons.js';
import { machineHtml } from './wear-art.js';
import { pull, purse } from './purse.js';
import { sfx } from './sfx.js';
import { $, sheet } from './ui.js';

const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });

// wear(飾り) で付け替えを保存し、新しい user を返す。失敗したら null
export function openGacha(app, first, { wear, exit, gear }) {
  let user = first; let busy = false;

  app.innerHTML = `<main class="page gacha"><header class="bar"><button class="btn ghost small" data-g="back">もどる</button><h1>ガチャ</h1>${gear}</header>
    <section class="booth"><div class="wealth"><small>全財産</small><strong id="g-money"></strong><div id="g-notes"></div></div>${machineHtml()}
      <div class="row"><button class="btn big red" data-g="one"><span>1回ひく<small>${usd(PRICE)}</small></span></button><button class="btn big yellow" data-g="many"><span>${MANY}連でひく<small>${usd(PRICE * MANY)}</small></span></button></div>
      <p class="have" id="g-note" role="status"></p></section>
    <section class="box"><h2>いまの見た目</h2><div class="look" id="g-look"></div></section>
    <div id="g-list"></div>
    <details class="box"><summary>全財産のたまり方と、出る確率</summary><ul class="rules">
      <li>最後まで遊ぶと、最終資産がそのまま全財産にたまります。借金で終わっても減りません。</li><li>相手がCPUだけのときは半分です。短いマップでは、マスの数に合わせて上限があります。</li>
      <li>出る確率は、${RARITY.map((r, i) => `${r.name}${r.rate}%（${PRIZES.filter((x) => x.rare === i).length}種類）`).join('、')}です。同じランクの中では、どれも同じ確率です。</li>
      <li>持っているものが出たときは、${usd(REFUND)}が戻ります。${PITY}回続けて持っているものが出たら、次は必ず新しいものが出ます。</li>
      <li>ゲーム内のお金だけを使います。本物のお金はかかりません。全財産と飾りは、この端末に保存されます。</li></ul></details></main>`;

  const money = (n) => { $('#g-money').textContent = usd(n); $('#g-notes').innerHTML = notesHtml(n); $('#g-notes').style.visibility = n ? '' : 'hidden'; };
  const draw = () => {
    const p = purse(); const full = p.owned.length === PRIZES.length;
    money(p.money);
    $('[data-g=one]').disabled = busy || full || p.money < PRICE;
    $('[data-g=many]').disabled = busy || full || p.money < PRICE * MANY;
    $('#g-note').textContent = full ? '全部そろいました。おめでとうございます！' : p.money < PRICE ? `あと${usd(PRICE - p.money)}で1回ひけます。ゲームで遊んでためましょう。` : '';
    $('#g-look').innerHTML = lookHtml(user, true);
    $('#g-list').innerHTML = closetHtml(user);
  };

  const put = async (b) => {
    const w = picked(b, user);
    const next = w && await wear(w);
    if (next) { user = next; if ($('#g-look')) draw(); }
  };

  const reveal = (got) => sheet({
    title: got.length > 1 ? `${got.length}連の結果` : got[0].fresh ? '新しい飾りです！' : '持っている飾りでした',
    body: `<div class="got${got.length > 1 ? ' many' : ''}">${got.map(({ prize, fresh }, i) => `<div class="prize r${prize.rare}" style="--i:${i}">${wearHtml(prize, user)}<b>${prize.name}</b>${rareHtml(prize)}<small>${fresh ? '<mark>NEW</mark>' : `${usd(REFUND)}もどる`}</small></div>`).join('')}</div>
      ${got.length === 1 && got[0].fresh ? '<button class="btn red wide" data-close="wear">いま付ける</button>' : ''}<button class="btn ghost wide" data-close="">閉じる</button>`,
  });

  const go = async (n) => {
    if (busy) return;
    const before = purse().money;
    const got = pull(n);
    if (!got.length) { draw(); return; }
    busy = true;
    $('[data-g=one]').disabled = true; $('[data-g=many]').disabled = true;
    money(before - PRICE * got.length);
    const m = $('.machine'); m.classList.remove('run'); void m.getBoundingClientRect(); m.classList.add('run');
    sfx.crank();
    await wait(1500);
    busy = false;
    if (!m.isConnected) return;
    m.classList.remove('run');
    (got.some((x) => x.fresh && x.prize.rare === 2) ? sfx.fanfare : sfx.gain)();
    draw();
    if (await reveal(got) === 'wear') put({ dataset: { kind: got[0].prize.kind, wear: got[0].prize.id } });
  };

  app.onclick = (e) => {
    const b = e.target.closest('[data-g],[data-wear],[data-shelf]');
    if (!b) return;
    if (b.dataset.shelf) { openShelf(b.dataset.shelf); draw(); return; }
    if (b.dataset.g === 'back') { if (!busy) exit(); } else if (b.dataset.g) go(b.dataset.g === 'one' ? 1 : MANY); else put(b);
  };
  draw();
}
