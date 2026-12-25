// マップ編集。変更するたびに自動で保存し、右側(スマホでは「見る」)に盤面を表示する。
import { cleanMap, LIMITS, POOLS, RISKS, SCENES, TYPES } from '../shared/map.js';
import { BoardView, tileColor, tileMark } from './boardview.js';
import { esc } from './icons.js';
import { $, confirmBox, sheet, toast } from './ui.js';

const spaceOf = (type) => ({ type, title: TYPES[type].name, text: '', ...(TYPES[type].amount && { amount: TYPES[type].def }), ...(type === 'job' && { pool: 'any' }) });
const opts = (o, v) => Object.entries(o).map(([k, n]) => `<option value="${k}"${k === v ? ' selected' : ''}>${esc(n)}</option>`).join('');

export function openEditor(root, map, { save, exit }) {
  let m = structuredClone(map);
  let past = []; let future = [];
  let timer = null; let saving = Promise.resolve(); let dirty = false;

  root.innerHTML = `<div class="editor"><header class="bar"><button data-e="exit" class="btn ghost small">もどる</button><span class="state" role="status"></span>
      <button data-e="undo" class="btn ghost small">取り消す</button><button data-e="redo" class="btn ghost small">やり直す</button><button data-e="view" class="btn small viewbtn">見る</button></header>
    <main class="edit"></main><aside class="preview"><div class="board"></div><button data-e="view" class="btn viewbtn close">編集にもどる</button></aside></div>`;
  const main = $('.edit', root); const state = $('.state', root); const ed = $('.editor', root);

  const all = () => m.sections.flatMap((s) => (s.kind === 'fork' ? [s.a.spaces, s.b.spaces] : [s.spaces]));
  const total = () => all().reduce((n, l) => n + l.length, 0);
  const listAt = (path) => { const [i, side] = path.split('-'); const s = m.sections[i]; return side ? s[side].spaces : s.spaces; };

  function flush() {
    clearTimeout(timer); timer = null;
    if (!dirty) return saving;
    let clean;
    try { clean = cleanMap(m); } catch (e) { state.textContent = `未保存: ${e.message}`; state.className = 'state bad'; return saving; }
    dirty = false;
    state.textContent = '保存中…'; state.className = 'state';
    saving = saving.then(() => save(clean)).then(() => { if (!dirty) state.textContent = '保存しました'; }, (e) => { dirty = true; state.textContent = `未保存: ${e.message}`; state.className = 'state bad'; });
    return saving;
  }
  let board = null;
  function preview() {
    try {
      const el = $('.preview .board', root); const next = el.cloneNode(false);
      const map = cleanMap(m); el.replaceWith(next);
      board = new BoardView(next, map, (s) => sheet({ title: s.title, body: `<p>${esc(s.text || tileMark(s))}</p>` }), board ? { from: board.state } : { whole: true });
    } catch { /* 直すまで前の表示を残す */ }
  }
  // 変更を1つの操作としてまとめ、取り消せるようにする
  function change(fn, redraw = true) {
    past.push(JSON.stringify(m)); if (past.length > 60) past.shift();
    future = [];
    fn();
    touched(redraw);
  }
  function touched(redraw = true) {
    dirty = true; clearTimeout(timer); timer = setTimeout(flush, 700);
    if (redraw) draw();
    preview(); buttons();
  }
  function buttons() { $('[data-e=undo]', root).disabled = !past.length; $('[data-e=redo]', root).disabled = !future.length; $('.count', root).textContent = `マス ${total()} / ${LIMITS.spaces}`; }

  const rows = (list, path) => `<ol class="spaces">${list.map((s, k) => `<li><button class="sp" data-e="space" data-path="${path}" data-k="${k}"><b style="background:${tileColor(s)}">${esc(tileMark(s))}</b><span>${esc(s.title)}<small>${esc(s.text)}</small></span></button>
      <button class="mv" data-e="up" data-path="${path}" data-k="${k}" aria-label="${esc(s.title)}を上へ"${k ? '' : ' disabled'}>↑</button><button class="mv" data-e="down" data-path="${path}" data-k="${k}" aria-label="${esc(s.title)}を下へ"${k < list.length - 1 ? '' : ' disabled'}>↓</button></li>`).join('')}</ol>
    <button class="btn ghost small add" data-e="add" data-path="${path}">マスを追加</button>`;

  const route = (s, i, side, label) => `<fieldset><legend>${label}</legend><label>道の名前<input id="f-${i}-${side}-name" data-f="sections.${i}.${side}.name" maxlength="${LIMITS.name}" value="${esc(s[side].name)}"></label>
      <label>費用（$）<input id="f-${i}-${side}-fee" type="number" inputmode="numeric" min="0" max="500000" step="1000" data-f="sections.${i}.${side}.fee" value="${s[side].fee}"></label>
      <label>ひとこと<input id="f-${i}-${side}-desc" data-f="sections.${i}.${side}.desc" maxlength="${LIMITS.text}" value="${esc(s[side].desc)}"></label>${rows(s[side].spaces, `${i}-${side}`)}</fieldset>`;

  function draw() {
    main.innerHTML = `<section class="basic"><label>マップの名前<input id="f-title" data-f="title" maxlength="${LIMITS.mapTitle}" value="${esc(m.title)}"></label>
        <label>はじめの所持金（$）<input id="f-cash" type="number" inputmode="numeric" min="0" max="500000" step="1000" data-f="startCash" value="${m.startCash}"></label><label class="check"><input type="checkbox" id="f-bump" data-f="bump"${m.bump ? ' checked' : ''}>追突ルールを使う（同じマスに先にいる人へ$3,000払う）</label><p class="count"></p></section>
      ${m.sections.map((s, i) => `<section class="sec ${s.scene}"><header><h2>${s.kind === 'fork' ? 'わかれ道' : '道'}</h2>
          <button class="mv" data-e="secup" data-i="${i}" aria-label="この区間を上へ"${i ? '' : ' disabled'}>↑</button><button class="mv" data-e="secdown" data-i="${i}" aria-label="この区間を下へ"${i < m.sections.length - 1 ? '' : ' disabled'}>↓</button><button class="mv wide" data-e="secdel" data-i="${i}">削除</button></header>
        <div class="two"><label>${s.kind === 'fork' ? '分岐点の名前' : '区間の名前'}<input id="f-${i}-name" data-f="sections.${i}.${s.kind === 'fork' ? 'title' : 'name'}" maxlength="${LIMITS.title}" value="${esc(s.kind === 'fork' ? s.title : s.name)}"></label>
        <label>風景<select id="f-${i}-scene" data-f="sections.${i}.scene">${opts(SCENES, s.scene)}</select></label></div>
        ${s.kind === 'fork' ? `<label>説明<input id="f-${i}-text" data-f="sections.${i}.text" maxlength="${LIMITS.text}" value="${esc(s.text)}"></label><div class="forks">${route(s, i, 'a', '1つめの道')}${route(s, i, 'b', '2つめの道')}</div>` : rows(s.spaces, String(i))}</section>`).join('')}
      <div class="row addsec"><button class="btn" data-e="addroad">道を追加</button><button class="btn" data-e="addfork">わかれ道を追加</button></div>`;
    buttons();
  }

  async function editSpace(path, k) {
    const list = listAt(path);
    const isNew = k === undefined;
    if (isNew && total() >= LIMITS.spaces) { toast(`マスは${LIMITS.spaces}個までです`); return; }
    let s = isNew ? spaceOf('money') : { ...list[k] };
    if (isNew) s.title = '';
    const result = await sheet({
      title: isNew ? 'マスを追加' : 'マスを編集',
      body: '<div class="spform"></div>',
      setup(d, done) {
        const f = $('.spform', d);
        const read = () => {
          s.title = $('#sp-title', f).value; s.text = $('#sp-text', f).value;
          if (TYPES[s.type].amount) s.amount = Number($('#sp-amount', f).value);
          if (s.type === 'money') s.risk = $('#sp-risk', f).value;
          if (s.type === 'job') { s.pool = $('#sp-pool', f).value; s.must = $('#sp-must', f).checked; }
        };
        const paint = () => {
          const t = TYPES[s.type];
          f.innerHTML = `<div class="types" role="group" aria-label="マスの種類">${Object.entries(TYPES).map(([id, x]) => `<button type="button" data-type="${id}" aria-pressed="${id === s.type}" style="--t:${tileColor({ type: id, amount: 1 })}">${esc(x.name)}</button>`).join('')}</div>
            <p class="have">${esc(t.help)}</p>
            ${t.amount ? `<label>${s.type === 'go' ? '進む数（マイナスで戻る）' : '金額（$、マイナスで支払い）'}<span class="amount"><button type="button" class="btn ghost" data-sign aria-label="プラスとマイナスを切り替える">±</button><input id="sp-amount" type="number" inputmode="numeric" min="${t.amount[0]}" max="${t.amount[1]}" step="${s.type === 'go' ? 1 : 1000}" value="${s.amount}"></span></label>` : ''}
            ${s.type === 'money' ? `<label>支払いのとき、免除できる保険<select id="sp-risk">${opts(RISKS, s.risk ?? 'none')}</select></label>` : ''}
            ${s.type === 'job' ? `<label>もらえる職業カード<select id="sp-pool">${opts(POOLS, s.pool)}</select></label><label class="check"><input type="checkbox" id="sp-must"${s.must ? ' checked' : ''}>まだ職業がない人は、通りすぎるときも選べる</label>` : ''}
            <label>マスの名前（${LIMITS.title}文字まで）<input id="sp-title" maxlength="${LIMITS.title}" value="${esc(s.title)}" placeholder="${esc(t.name)}"></label>
            <label>止まったときの文章<textarea id="sp-text" rows="2" maxlength="${LIMITS.text}">${esc(s.text)}</textarea></label>
            <div class="row">${isNew ? '' : '<button type="button" class="btn ghost" data-close="del">削除</button><button type="button" class="btn ghost" data-ok="copy">複製</button>'}<button type="button" class="btn red" data-ok="ok">${isNew ? '追加する' : '決定'}</button></div>`;
        };
        paint();
        f.addEventListener('click', (e) => {
          const t = e.target.closest('[data-type]'); const ok = e.target.closest('[data-ok]');
          if (e.target.closest('[data-sign]')) { const i = $('#sp-amount', f); i.value = -Number(i.value); }
          if (t) {
            read();
            const same = !s.title || s.title === TYPES[s.type].name;
            const was = s.amount;
            s = { ...spaceOf(t.dataset.type), title: same ? '' : s.title, text: s.text };
            if (TYPES[s.type].amount && s.type !== 'go' && was) s.amount = was;
            paint();
          }
          if (ok) {
            read();
            const range = TYPES[s.type].amount;
            if (range && !(s.amount >= range[0] && s.amount <= range[1])) { toast(`数は${range[0].toLocaleString()}〜${range[1].toLocaleString()}で入れてください`); return; }
            if (s.type === 'go' && !s.amount) { toast('0マスは進めません'); return; }
            s.title = s.title.trim() || TYPES[s.type].name;
            done(ok.dataset.ok);
          }
        });
      },
    });
    if (!result) return;
    if (result === 'copy' && total() >= LIMITS.spaces) { toast(`マスは${LIMITS.spaces}個までです`); return; }
    change(() => {
      if (isNew) list.push(s);
      else if (result === 'del') list.splice(k, 1);
      else { list[k] = s; if (result === 'copy') list.splice(k + 1, 0, { ...s }); }
    });
  }

  const swap = (l, i, j) => { [l[i], l[j]] = [l[j], l[i]]; };
  root.onclick = async (e) => {
    const b = e.target.closest('[data-e]');
    if (!b) return;
    const { path } = b.dataset; const k = Number(b.dataset.k); const i = Number(b.dataset.i);
    const refocus = (sel) => $(sel, main)?.focus();
    switch (b.dataset.e) {
      case 'exit':
        await flush();
        if (dirty && !(await confirmBox('保存できていません', `${state.textContent}。このまま戻ると、最後の変更は消えます。`, '戻る'))) return;
        clearTimeout(timer); root.onclick = null; root.onchange = null; exit(); break;
      case 'undo': if (past.length) { future.push(JSON.stringify(m)); m = JSON.parse(past.pop()); touched(); } break;
      case 'redo': if (future.length) { past.push(JSON.stringify(m)); m = JSON.parse(future.pop()); touched(); } break;
      case 'view': ed.classList.toggle('viewing'); preview(); break;
      case 'space': editSpace(path, k); break;
      case 'add': editSpace(path); break;
      case 'up': change(() => swap(listAt(path), k, k - 1)); refocus(`[data-e=up][data-path="${path}"][data-k="${k - 1}"]`); break;
      case 'down': change(() => swap(listAt(path), k, k + 1)); refocus(`[data-e=down][data-path="${path}"][data-k="${k + 1}"]`); break;
      case 'secup': change(() => swap(m.sections, i, i - 1)); break;
      case 'secdown': change(() => swap(m.sections, i, i + 1)); break;
      case 'secdel': change(() => m.sections.splice(i, 1)); toast('区間を削除しました。「取り消す」で戻せます'); break;
      case 'addroad': case 'addfork': {
        if (m.sections.length >= LIMITS.sections) { toast(`区間は${LIMITS.sections}個までです`); return; }
        const scene = m.sections.at(-1)?.scene ?? 'dawn';
        const side = (name) => ({ name, desc: '', fee: 0, spaces: [spaceOf('money'), spaceOf('treasure')] });
        change(() => m.sections.push(b.dataset.e === 'addroad' ? { kind: 'road', scene, name: '', spaces: [spaceOf('money')] } : { kind: 'fork', scene, title: 'わかれ道', text: '', a: side('1つめの道'), b: side('2つめの道') }));
        main.lastElementChild.scrollIntoView({ block: 'end' });
        break;
      }
      default:
    }
  };
  root.onchange = (e) => {
    const key = e.target.dataset.f;
    if (!key) return;
    const parts = key.split('.'); const last = parts.pop();
    change(() => {
      const o = parts.reduce((x, p) => x[p], m);
      o[last] = e.target.type === 'checkbox' ? e.target.checked : e.target.type === 'number' ? Math.max(0, Math.min(500000, Math.round(Number(e.target.value) || 0))) : e.target.value;
      if (e.target.type === 'number') e.target.value = o[last];
    }, last === 'scene');
  };
  draw(); preview();
  state.textContent = '変更は自動で保存されます';
}
