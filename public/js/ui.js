// 画面の部品: トースト、ダイアログ、アイコン選び。
import { BACKS, FACES } from '../shared/faces.js';
import { esc, iconHtml } from './icons.js';

const NAMES = { hat: '帽子', car: '車', ship: '船', crown: '王冠', key: '鍵', cup: 'カップ', guitar: 'ギター', plane: '飛行機', camera: 'カメラ', knight: '騎士', cat: '猫', tree: '木' };

export const $ = (s, el = document) => el.querySelector(s);

export function toast(text) {
  const el = document.createElement('div');
  el.className = 'toast'; el.setAttribute('role', 'status'); el.textContent = text;
  $('#toasts').append(el);
  setTimeout(() => el.remove(), 3500);
}

// body はHTML。data-close を持つボタンの値で閉じる。setup で中の操作をつなぐ。
export function sheet({ title, body, setup, sticky = false }) {
  return new Promise((resolve) => {
    const d = document.createElement('dialog');
    d.className = 'sheetbox';
    d.innerHTML = `<div class="sheethead"><h2>${esc(title)}</h2>${sticky ? '' : '<button class="x" data-close="" aria-label="閉じる">×</button>'}</div><div class="sheetbody">${body}</div>`;
    const done = (v) => { d.close(); d.remove(); resolve(v); };
    d.addEventListener('click', (e) => {
      const b = e.target.closest('[data-close]');
      if (b) done(b.dataset.close); else if (e.target === d && !sticky) done('');
    });
    d.addEventListener('cancel', (e) => {
      if (e.target !== d) return; // 写真選びをやめたときの cancel もここへ届く
      e.preventDefault(); if (!sticky) done('');
    });
    document.body.append(d);
    d.tabIndex = -1;
    d.showModal();
    d.focus(); // 最初から「閉じる」が選ばれて見えないようにする
    setup?.(d, done);
  });
}
export const confirmBox = (title, text, yes = 'はい') => sheet({ title, body: `<p>${esc(text)}</p><div class="row"><button class="btn ghost" data-close="">やめる</button><button class="btn red" data-close="yes">${esc(yes)}</button></div>` }).then((v) => v === 'yes');

// 終わらない処理で止まらないように、時間を区切る
const within = (job, ms) => {
  let timer;
  return Promise.race([job, new Promise((_, no) => { timer = setTimeout(() => no(new Error('timeout')), ms); })]).finally(() => clearTimeout(timer));
};
// decode() は iPhone で返ってこないことがあるので、load を待つ
const loadImage = (url) => new Promise((ok, no) => { const img = new Image(); img.onload = () => (img.naturalWidth ? ok(img) : no(new Error('empty'))); img.onerror = () => no(new Error('image')); img.src = url; });

// 選んだ画像を正方形に切り抜いて縮める。位置情報などの付帯データもここで消える。
export async function squarePhoto(file, size, max) {
  const heic = /hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(file.name ?? '');
  let bytes;
  try { bytes = await within(file.arrayBuffer(), 20000); } catch { throw new Error('写真を受け取れませんでした。iCloudにある写真は、「写真」アプリで一度開いてから選び直してください'); }
  const blob = new Blob([bytes], { type: file.type });
  const url = URL.createObjectURL(blob);
  let img;
  try {
    img = await within(loadImage(url), 12000).catch(() => within(createImageBitmap(blob), 12000)).catch(() => {
      throw new Error(heic ? 'この端末では、HEIC形式の写真を開けません。JPEGかPNGの画像を選んでください' : 'この画像は開けませんでした。別の画像を選んでください');
    });
    const w = img.naturalWidth || img.width; const h = img.naturalHeight || img.height;
    const c = document.createElement('canvas'); c.width = size; c.height = size;
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, size, size);
    const n = Math.min(w, h);
    g.drawImage(img, (w - n) / 2, (h - n) / 2, n, n, 0, 0, size, size);
    for (const q of [0.85, 0.7, 0.5, 0.3]) {
      const data = c.toDataURL('image/jpeg', q);
      if (data.length * 0.75 < max) return data;
    }
    throw new Error('画像を小さくできませんでした');
  } finally { img?.close?.(); URL.revokeObjectURL(url); }
}

// アイコン選び。value() で {kind:'face',...} か {kind:'photo', data?} を返す。
export function iconPicker(el, first, { size = 160, max = 58 * 1024 } = {}) {
  let icon = first ?? { kind: 'face', face: FACES[Math.floor(Math.random() * FACES.length)], back: BACKS[Math.floor(Math.random() * BACKS.length)] };
  let face = icon.kind === 'face' ? icon : { kind: 'face', face: FACES[0], back: BACKS[0] };
  let busy = 0; let problem = ''; // busy: 読み込み中の写真の番号。0なら何もしていない
  let count = 0;
  const draw = () => {
    const f = icon.kind === 'face';
    el.innerHTML = `<div class="pick"><div class="picked">${iconHtml(icon, '選んだアイコン')}</div>
      <div><label class="btn ghost small">${busy ? '読み込み中…' : '写真を使う'}<input type="file" accept="image/*" class="unseen"></label>${problem ? `<p class="problem" role="alert">${esc(problem)}</p>` : ''}</div></div>
      <div class="faces" role="group" aria-label="絵柄">${FACES.map((x) => `<button type="button" data-face="${x}" aria-pressed="${f && x === icon.face}" aria-label="${NAMES[x]}">${iconHtml({ kind: 'face', face: x, back: face.back })}</button>`).join('')}</div>
      <div class="backs" role="group" aria-label="背景の色">${BACKS.map((x, i) => `<button type="button" data-back="${x}" style="background:${x}" aria-pressed="${f && x === icon.back}" aria-label="背景${i + 1}"></button>`).join('')}</div>`;
    $('input', el).onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      count += 1; const mine = count; busy = mine; problem = ''; draw();
      let data; let error = '';
      try { data = await squarePhoto(file, size, max); } catch (err) { error = err.message; }
      if (busy !== mine) return; // その間に別の写真か絵柄を選んだ
      busy = 0; problem = error;
      if (data) icon = { kind: 'photo', url: data, data };
      draw();
    };
  };
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-face],[data-back]');
    if (!b) return;
    face = { ...face, ...(b.dataset.face ? { face: b.dataset.face } : { back: b.dataset.back }) };
    icon = face; busy = 0; problem = '';
    draw();
  });
  draw();
  return {
    value: () => {
      if (busy) throw new Error('写真を読み込んでいます。終わってからもう一度押してください');
      return icon.kind === 'photo' ? { kind: 'photo', data: icon.data } : icon;
    },
  };
}
