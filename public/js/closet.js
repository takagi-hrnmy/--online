// 飾りの見た目と、付け替えの一覧。ガチャとプロフィールの両方で使う。
import { PRIZES, RARITY } from '../shared/wear.js';
import { bubbleClass } from './chat.js';
import { esc, iconHtml } from './icons.js';
import { purse } from './purse.js';
import { sceneHtml } from './scenery.js';
import { wheelHtml } from './wheel-art.js';

export const KINDS = { frame: 'フレーム', bubble: '吹き出し', scene: '景色', wheel: 'ルーレット' };
const ABOUT = { frame: 'アイコンのまわりに付きます。', bubble: 'チャットの文字に付きます。', scene: 'マップの道のまわりが変わります。自分の画面だけに出ます。', wheel: '自分がまわすときの色と形です。みんなの画面に出ます。出る確率は同じです。' };
let shelf = 'frame'; // 一覧で開いている種類
export const openShelf = (kind) => { shelf = kind; };
const wornBy = (user) => ({ frame: user.icon.frame ?? null, bubble: user.bubble ?? null, scene: user.scene ?? null, wheel: user.wheel ?? null });
const ART = {
  frame: (id, user) => `<span class="face">${iconHtml({ ...user.icon, frame: id })}</span>`,
  bubble: (id) => `<span class="saying ${bubbleClass(id)}">こんにちは</span>`,
  scene: (id) => `<span class="scene">${sceneHtml(id)}</span>`,
  wheel: (id) => `<span class="roulette">${wheelHtml(id)}</span>`,
};
export const wearHtml = (x, user) => ART[x.kind](x.id, user);
export const rareHtml = (x) => `<em class="rare r${x.rare}">${RARITY[x.rare].name}</em>`;
// full は、自分だけに見える景色も並べるとき
export const lookHtml = (user, full = false) => `<span class="face">${iconHtml(user.icon)}</span><div><b>${esc(user.name)}</b><p class="saying ${bubbleClass(user.bubble)}">よろしくお願いします！</p></div><div class="gear2">${full ? ART.scene(user.scene) : ''}${ART.wheel(user.wheel)}</div>`;
export const kindSize = (kind) => PRIZES.filter((x) => x.kind === kind).length;

export function closetHtml(user) {
  const { owned } = purse(); const worn = wornBy(user);
  const all = PRIZES.filter((x) => x.kind === shelf); const plain = { scene: ART.scene(), wheel: ART.wheel() }[shelf] ?? '<span class="none">なし</span>';
  const got = (kind) => PRIZES.filter((x) => x.kind === kind && owned.includes(x.id)).length;
  return `<section class="box"><h2>飾りを変える<small>${owned.length} / ${PRIZES.length}</small></h2>
    <div class="tabs shelves" role="group" aria-label="飾りの種類">${Object.entries(KINDS).map(([kind, name]) => `<button data-shelf="${kind}" aria-pressed="${kind === shelf}">${name}<small>${got(kind)} / ${kindSize(kind)}</small></button>`).join('')}</div>
    <p class="have">${ABOUT[shelf]}</p><div class="wears">
    <button data-wear="" data-kind="${shelf}" aria-pressed="${!worn[shelf]}">${plain}<b>${plain.includes('none"') ? 'かざらない' : 'はじめの絵柄'}</b></button>
    ${all.map((x) => (owned.includes(x.id) ? `<button data-wear="${x.id}" data-kind="${shelf}" aria-pressed="${worn[shelf] === x.id}">${wearHtml(x, user)}<b>${x.name}</b>${rareHtml(x)}</button>` : `<div class="locked">${wearHtml(x, user)}<b>？？？</b>${rareHtml(x)}</div>`)).join('')}</div></section>`;
}

// 押されたボタンから、次に付ける飾りの組を作る。持っていないものなら null
export function picked(button, user) {
  const { wear, kind } = button.dataset;
  return !wear || purse().owned.includes(wear) ? { ...wornBy(user), [kind]: wear || null } : null;
}
