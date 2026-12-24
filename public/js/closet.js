// 飾りの見た目と、付け替えの一覧。ガチャとプロフィールの両方で使う。
import { PRIZES, RARITY } from '../shared/wear.js';
import { bubbleClass } from './chat.js';
import { esc, iconHtml } from './icons.js';
import { purse } from './purse.js';

const KINDS = { frame: 'アイコンのフレーム', bubble: 'チャットの吹き出し' };
const wornBy = (user) => ({ frame: user.icon.frame ?? null, bubble: user.bubble ?? null });
export const wearHtml = (x, user) => (x.kind === 'frame' ? `<span class="face">${iconHtml({ ...user.icon, frame: x.id })}</span>` : `<span class="saying ${bubbleClass(x.id)}">こんにちは</span>`);
export const rareHtml = (x) => `<em class="rare r${x.rare}">${RARITY[x.rare].name}</em>`;
export const lookHtml = (user) => `<span class="face">${iconHtml(user.icon)}</span><div><b>${esc(user.name)}</b><p class="saying ${bubbleClass(user.bubble)}">よろしくお願いします！</p></div>`;
export const countWear = (kind) => { const all = PRIZES.filter((x) => x.kind === kind); const { owned } = purse(); return [all.filter((x) => owned.includes(x.id)).length, all.length]; };

export function closetHtml(user) {
  const { owned } = purse(); const worn = wornBy(user);
  return Object.entries(KINDS).map(([kind, title]) => `<section class="box"><h2>${title}<small>${countWear(kind).join(' / ')}</small></h2><div class="wears">
    <button data-wear="" data-kind="${kind}" aria-pressed="${!worn[kind]}"><span class="none">なし</span><b>かざらない</b></button>
    ${PRIZES.filter((x) => x.kind === kind).map((x) => (owned.includes(x.id) ? `<button data-wear="${x.id}" data-kind="${kind}" aria-pressed="${worn[kind] === x.id}">${wearHtml(x, user)}<b>${x.name}</b>${rareHtml(x)}</button>` : `<div class="locked">${wearHtml(x, user)}<b>？？？</b>${rareHtml(x)}</div>`)).join('')}</div></section>`).join('');
}

// 押されたボタンから、次に付ける飾りの組を作る。持っていないものなら null
export function picked(button, user) {
  const { wear, kind } = button.dataset;
  return !wear || purse().owned.includes(wear) ? { ...wornBy(user), [kind]: wear || null } : null;
}
