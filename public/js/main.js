// 画面の切りかえ: 名前 → ホーム → ロビー → ゲーム。マップ作成と管理画面もここから開く。
import { TITLE, TITLE_LINES } from '../shared/title.js';
import { ONLINE } from './config.js';
import { LocalBackend, OnlineBackend } from './backend.js';
import { cleanMap, LIMITS } from '../shared/map.js';
import { PRESETS } from '../shared/presets.js';
import { MAX_PLAYERS } from '../shared/engine.js';
import { usd } from '../shared/catalog.js';
import { BoardView, tileMark } from './boardview.js';
import { Chat } from './chat.js';
import { openEditor } from './editor.js';
import { openGacha } from './gacha.js';
import { GameView } from './game.js';
import { openPlayer, openProfile, showCard } from './profile.js';
import { wornBy } from './closet.js';
import { collect, myCard, purse } from './purse.js';
import { BACKS } from '../shared/faces.js';
import { COLORS, esc, iconHtml, notesHtml, stampHtml } from './icons.js';
import { wheelHtml } from './wheel-art.js';
import { setVolume, sfx, volume } from './sfx.js';
import { $, confirmBox, iconPicker, sheet, toast } from './ui.js';

const app = $('#app');
const backend = ONLINE ? new OnlineBackend() : new LocalBackend();
let user = null; let stamps = []; let maps = [];
let room = null; // {code, you, map, msg, chat}
let view = null; let screen = '';
const invited = new URLSearchParams(location.search).get('room')?.replace(/\D/g, '').slice(0, 6) ?? '';

const newId = () => `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const countOf = (m) => m.sections.reduce((n, s) => n + (s.kind === 'fork' ? s.a.spaces.length + s.b.spaces.length : s.spaces.length), 0);
const attempt = async (fn, btn) => {
  if (btn) btn.disabled = true;
  try { return await fn(); } catch (e) {
    toast(e.message);
    if (e.status === 401 && user) { user = null; room = null; backend.disconnect(); enter(); } // サーバーのデータが消えていたら入り直す
    return undefined;
  } finally { if (btn) btn.disabled = false; }
};
function show(name, html) {
  view?.destroy(); view = null;
  document.body.classList.remove('chat-open');
  screen = name; app.onclick = null; app.onchange = null; app.innerHTML = html;
  scrollTo(0, 0);
}
const hero = () => `<div class="hero"><div class="lid"><h1>${TITLE_LINES.map(esc).join('<br>')}</h1><p>2〜8人用　オンライン対戦</p></div><div class="herowheel">${wheelHtml(user?.wheel)}</div><div class="heronotes">${notesHtml(185000)}</div>
  <div class="cast">${['hat', 'car', 'ship'].map((f, i) => `<div class="piece" style="--c:${COLORS[i]}"><u></u><i>${iconHtml({ kind: 'face', face: f, back: BACKS[i] })}</i></div>`).join('')}</div></div>`;

const GEAR = '<button class="gear" data-set aria-label="設定"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M10.3 2h3.4l.5 2.6 1.6.7 2.2-1.5 2.4 2.4-1.5 2.2.7 1.6 2.4.5v3.4l-2.4.5-.7 1.6 1.5 2.2-2.4 2.4-2.2-1.5-1.6.7-.5 2.4h-3.4l-.5-2.4-1.6-.7L6 20.6 3.6 18.2l1.5-2.2-.7-1.6L2 13.900v-3.4l2.4-.5.7-1.6-1.5-2.200L6 3.800l2.200 1.500 1.600-.7zM12 8.200a4 4 0 1 0 0 8 4 4 0 0 0 0-8z"/></svg></button>';

// ---- はじめて開いたとき: 名前とアイコン ----
function hello() {
  show('hello', `${hero()}${GEAR}<main class="panel">
    <form id="hello"><label>名前（8文字まで）<input id="a-name" maxlength="8" autocomplete="nickname" required></label><p class="lab">アイコン</p><div id="a-icon"></div>
      <button class="btn big red wide">この名前ではじめる</button></form>
    <p class="have">${ONLINE ? '登録やパスワードはいりません。' : 'これは体験版です。相手はCPUです。'}名前とアイコンはこの端末に保存され、次からは入力なしで遊べます。</p></main>`);
  const pick = iconPicker($('#a-icon'));
  $('#hello').onsubmit = (e) => {
    e.preventDefault();
    if (!$('#a-name').value.trim()) { toast('名前を入れてください'); return; }
    attempt(async () => { user = await backend.enter({ name: $('#a-name').value, icon: pick.value() }); start(); }, $('#hello .btn:last-child'));
  };
}

// サーバーが端末を覚えていれば続きから、忘れていれば控えの名前で入り直す
async function enter() {
  show('load', '<p class="loading">読み込み中…</p>');
  const ok = await attempt(async () => { user = await backend.me(); return true; });
  if (!ok) { show('fail', '<main class="panel lone"><h2>つながりませんでした</h2><button class="btn red wide">もう一度</button></main>'); $('.btn', app).onclick = enter; } else if (user) start(); else hello();
}

// ---- 設定 ----
const REPO = 'https://github.com/takagi-hrnmy/--online';
function settings() {
  const slider = (k, label) => `<label class="slide"><span>${label}<output>${volume(k)}</output></span><input type="range" min="0" max="100" step="5" value="${volume(k)}" data-vol="${k}"></label>`;
  sheet({
    title: '設定',
    body: `<h2>音量</h2>${slider('bgm', 'BGM')}${slider('sfx', '効果音')}
      ${user ? `<h2>名前とアイコン</h2><button class="me" id="set-me">${iconHtml(user.icon)}<span><b>${esc(user.name)}</b><small>変える</small></span></button>` : ''}
      <h2>管理者</h2><div id="set-admin"></div>
      <h2>このゲームについて</h2><a class="btn ghost wide" href="${REPO}" target="_blank" rel="noopener">GitHubでプログラムを見る</a>`,
    setup(d, done) {
      d.addEventListener('input', (e) => {
        const k = e.target.dataset.vol;
        if (k) { setVolume(k, Number(e.target.value)); $('output', e.target.parentElement).textContent = e.target.value; }
      });
      d.addEventListener('change', (e) => { if (e.target.dataset.vol === 'sfx') sfx.card(); });
      if (user) $('#set-me', d).onclick = () => { done(''); profile(); };
      const box = $('#set-admin', d);
      const draw = (form = false) => {
        if (!user) { box.innerHTML = '<p class="have">名前を決めて始めると、ここから管理者ログインができます。</p>'; return; }
        if (user.admin) {
          box.innerHTML = `${room ? '<p class="have">スタンプの管理は、部屋を出ると開けます。</p>' : '<button class="btn wide" data-a="stamps">スタンプの管理</button>'}${ONLINE ? '<button class="link" data-a="out">管理者をログアウト</button>' : '<p class="have">体験版では、ログインなしで開けます。</p>'}`;
          return;
        }
        box.innerHTML = form ? `<form id="set-login"><label>管理者のID<input id="s-id" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="20" required></label>
          <label>パスワード<input id="s-pass" type="password" autocomplete="current-password" maxlength="100" required></label><p class="problem" role="alert" hidden></p><button class="btn red wide">ログイン</button></form>` : '<button class="btn wide" data-a="form">管理者ログイン</button>';
        if (!form) return;
        $('#s-id', d).focus();
        $('form', box).onsubmit = async (e) => {
          e.preventDefault();
          const btn = $('.btn', box); const bad = $('.problem', box);
          btn.disabled = true; bad.hidden = true;
          try { user = await backend.adminLogin({ login: $('#s-id', d).value, password: $('#s-pass', d).value }); draw(); } catch (err) { bad.textContent = err.message; bad.hidden = false; btn.disabled = false; }
        };
      };
      box.onclick = (e) => {
        const b = e.target.closest('[data-a]');
        if (b) ({ form: () => draw(true), stamps: () => { done(''); stampAdmin(); }, out: () => attempt(async () => { user = await backend.adminLogout(); draw(); }, b) })[b.dataset.a]();
      };
      draw();
    },
  });
}
document.addEventListener('click', (e) => { if (e.target.closest('[data-set]')) settings(); });

function start() {
  show('load', '<p class="loading">読み込み中…</p>');
  backend.connect(onMessage, onStatus);
}

function onStatus(s) {
  $('#net').hidden = s === 'open';
  if (s === 'login') { $('#net').hidden = true; user = null; room = null; enter(); }
  if (s === 'moved') {
    room = null;
    show('moved', '<main class="panel lone"><h2>ほかの画面で開かれました</h2><p>同じ人は1つの画面でだけ遊べます。</p><button class="btn red wide">こちらで続ける</button></main>');
    $('#net').hidden = true;
    $('.btn', app).onclick = start;
  }
}

function onMessage(m) {
  switch (m.type) {
    case 'stamps': stamps = m.list; room?.chat.setStamps(stamps); break;
    case 'idle':
      if (room) { toast('部屋は終わっていました'); room = null; home(); } else if (screen === 'load') home();
      break;
    case 'welcome':
      if (room?.code !== m.code || !ONLINE) { room = { code: m.code, you: m.id, chat: new Chat((x) => { const ok = backend.send(x); if (!ok) toast('再接続中です。少し待ってください'); return ok; }, m.id) }; room.chat.setStamps(stamps); room.chat.onWho = who; }
      backend.send({ type: 'card', card: myCard() });
      break;
    case 'card': showCard(m); break;
    case 'map': if (room) { room.map = m.map; if (screen === 'lobby') lobby(); } break;
    case 'chatlog': room?.chat.load(m.list); break;
    case 'chat': room?.chat.add(m.line); break;
    case 'room': case 'state':
      if (!room) return;
      room.msg = m;
      if (m.prize && collect(m.prize)) backend.send({ type: 'card', card: myCard() });
      if (!m.game) { if (screen !== 'lobby') lobbyScreen(); lobby(); } else if (view) view.update(m); else playScreen(m);
      break;
    case 'error':
      toast(m.text);
      if (m.out) { room = null; if (screen !== 'home') home(); }
      break;
    default:
  }
}
const tell = (m) => { if (!backend.send(m)) { toast('再接続中です。少し待ってください'); return false; } return true; };
// 同じ部屋の人のアイコンを押したとき
function who(id) {
  const i = room.msg?.members.findIndex((m) => m.id === id) ?? -1;
  if (i < 0) { toast('この人は、もう部屋にいません'); return; }
  if (view) view.profile(i); else openPlayer({ member: room.msg.members[i], mine: id === room.you, ask: (x) => tell({ type: 'look', id: x }) });
}
function leaveRoom() { if (!tell({ type: 'leave' })) return; room = null; home(); }

function playScreen(m) {
  show('game', '');
  view = new GameView(app, { map: room.map, msg: m, chat: room.chat, send: tell, leave: leaveRoom, scene: user.scene });
}

// ---- ホーム ----
function home() {
  show('home', `${hero()}${GEAR}<main class="panel">
    <button class="me" data-h="myPage">${iconHtml(user.icon)}<span><b>${esc(user.name)}</b><small>プロフィールと成績を見る</small></span></button>
    <button class="btn big red wide" data-h="create">${ONLINE ? '部屋をつくる' : 'CPUと遊ぶ'}</button>
    ${ONLINE ? `<form id="join"><label>友だちの部屋に入る<span class="joinrow"><input id="j-code" inputmode="numeric" maxlength="6" placeholder="6けたの部屋番号" value="${invited}" autocomplete="off"><button class="btn big yellow">入る</button></span></label></form>` : ''}
    <button class="btn big gachabtn wide" data-h="gacha"><span>ガチャ<small>全財産 ${usd(purse().money)}</small></span></button>
    <div class="row"><button class="btn" data-h="maps">マップをつくる</button><button class="btn" data-h="rules">遊び方</button></div>
  </main>`);
  app.onclick = async (e) => {
    const b = e.target.closest('[data-h]');
    if (!b) return;
    ({ create: () => tell({ type: 'create' }), myPage, gacha, maps: mapsScreen, rules })[b.dataset.h]();
  };
  if (ONLINE) $('#join').onsubmit = (e) => {
    e.preventDefault();
    const code = $('#j-code').value.normalize('NFKC').replace(/\D/g, '');
    if (code.length === 6) tell({ type: 'join', code }); else toast('部屋番号は6けたの数字です');
  };
}

// 続けて押しても前の変更が消えないように、1つずつ順に保存する
let saving = Promise.resolve();
const saveWear = (w) => {
  saving = saving.then(() => user && attempt(async () => { user = await backend.saveWear({ ...wornBy(user), ...w }); return user; }));
  return saving;
};
function gacha(exit = home) {
  show('gacha', '');
  openGacha(app, user, { gear: GEAR, exit, wear: saveWear });
}
function myPage() {
  show('me', '');
  openProfile(app, { gear: GEAR, user: () => user, wear: saveWear, exit: home, edit: profile, gacha: () => gacha(myPage) });
}

function profile() {
  let pick;
  sheet({
    title: '名前とアイコン',
    body: `<label>名前（8文字まで）<input id="p-name" maxlength="8" value="${esc(user.name)}"></label><p class="lab">アイコン</p><div id="p-icon"></div><button class="btn red wide" id="p-ok">保存する</button>`,
    setup(d, done) {
      pick = iconPicker($('#p-icon', d), user.icon);
      $('#p-ok', d).onclick = (e) => attempt(async () => { user = await backend.saveProfile({ name: $('#p-name', d).value, icon: pick.value() }); done('ok'); if (screen === 'home') home(); if (screen === 'me') myPage(); }, e.target);
    },
  });
}

function rules() {
  sheet({ title: '遊び方', body: `<ul class="rules"><li><b>目的</b>：最後にいちばんお金を持っている人の勝ちです。</li><li><b>進み方</b>：順番にルーレットをまわし、出た目だけコマを進めます。必ず止まるのは決算日とゴールだけです。給料日、職業の面接、結婚、家、ランクアップ、わかれ道は、通りすぎるときにもイベントが起きて、残りの数だけ先へ進みます。</li><li><b>コース</b>：ビジネスコースなら必ず会社員に。専門職コースは給料の高い職業をねらえます。まだ職業がなければ、最後の面接で必ず選べます。</li><li><b>職業カード</b>：給料日に止まるか通りすぎると給料がもらえます。同じカードは早い者勝ちです。</li><li><b>ランクアップ</b>：マスに止まるか通りすぎるとルーレットをまわし、必要な目が出れば昇進して給料が上がります。止まったときは必要な目が2つ小さくなります。昇進は3回までで、いちばん上の役職は$20,000の特別手当をもらえます。</li><li><b>お宝・家・株券</b>：終了時に、お宝はカードの値段、家は買った値段の2倍、株券は1枚$10,000で売れます。家は手持ちの現金でだけ買えます。</li><li><b>保険証券</b>：自動車と生命は支払いを1回免除。火災は、家を失ったときに買った値段が戻ります。</li><li><b>約束手形</b>：お金が足りないと、1枚$20,000を自動で借ります。自分の番に$20,000で返せますが、決算日以降は1枚$25,000です。</li><li><b>決算日</b>：同乗者1人につき$30,000をもらい、手形をすべて返します。返せないと「人生最大の賭け」。数字を1つ当てれば$500,000、外れたら全財産を失い、開拓地で自分の番ごとに出た目×$1,000をかせぎます。</li><li><b>先着とトンネル</b>：先着のマスは最初の人のもので、あとの人は半額を払います。トンネルは先への近道ですが、最後のトンネルは逆もどりです。</li><li><b>大きく戻るマス</b>：止まると10マス以上戻ることもあります。戻った先からもう一度進むので、給料日や昇進のチャンスも増えます。</li><li><b>ゴールのあと</b>：着いた順に賞金があり、その後も自分の番ごとにルーレットをまわします。奇数なら出た目×$1,000をもらい、偶数なら同じだけ払います。7が出たらラッキーボーナスで$50,000をもらえます。所持金が$0より減ることはありません。</li></ul>` });
}

// ---- ロビー ----
const mapCard = (m, extra = '') => `<div class="mapcard"><div><b>${esc(m.title)}</b><small>${countOf(m)}マス・分かれ道${m.sections.filter((s) => s.kind === 'fork').length}か所</small></div>${extra}</div>`;

function lobbyScreen() {
  show('lobby', '<div class="lobby"><main id="lobby-main"></main></div>');
  $('.lobby').append(room.chat.el);
  room.chat.badge();
  app.onclick = async (e) => {
    const b = e.target.closest('[data-l]');
    if (!b) return;
    const url = `${location.origin}/?room=${room.code}`;
    ({
      start: () => tell({ type: 'start' }), cpu: () => tell({ type: 'cpu' }), kick: () => tell({ type: 'kick', id: b.dataset.id }), leave: leaveRoom,
      chat: () => room.chat.open(true), who: () => who(b.dataset.id), map: chooseMap, look: () => lookMap(room.map),
      keep: () => attempt(async () => { await backend.saveMap({ ...room.map, id: newId() }); toast('自分のマップに保存しました'); }),
      share: async () => {
        const text = `${TITLE} で遊ぼう！ 部屋番号は ${room.code}`;
        try { if (navigator.share) await navigator.share({ title: TITLE, text, url }); else { await navigator.clipboard.writeText(`${text}\n${url}`); toast('招待リンクをコピーしました'); } } catch (err) {
          if (err.name !== 'AbortError') sheet({ title: '招待リンク', body: `<p>この文字をコピーして送ってください。</p><input readonly value="${esc(url)}">` });
        }
      },
    })[b.dataset.l]();
  };
}

function lobby() {
  const { msg, map } = room;
  if (!msg || !map || !$('#lobby-main')) return;
  const isHost = msg.host === msg.you;
  $('#lobby-main').innerHTML = `<header class="bar"><button class="btn ghost small" data-l="leave">部屋を出る</button><button class="btn small chatbtn" data-l="chat">チャット<span class="badge" hidden></span></button>${GEAR}</header>
    ${ONLINE ? `<div class="code"><small>部屋番号</small><strong>${room.code.slice(0, 3)} ${room.code.slice(3)}</strong><button class="btn yellow" data-l="share">友だちを招待</button></div>` : ''}
    <h2>参加者 ${msg.members.length} / ${MAX_PLAYERS}</h2>
    <ul class="seats">${msg.members.map((p) => `<li class="${p.online ? '' : 'off'}" style="--c:${COLORS[p.color]}"><button class="whobtn" data-l="who" data-id="${esc(p.id)}"><i>${iconHtml(p.icon)}</i><b>${esc(p.name)}</b></button><small>${p.id === msg.host ? '部屋主' : p.cpu ? 'CPU' : p.online ? (p.id === msg.you ? '自分' : '') : '切断中'}</small>${isHost && p.cpu ? `<button data-l="kick" data-id="${esc(p.id)}" aria-label="${esc(p.name)}を外す">×</button>` : ''}</li>`).join('')}
      ${isHost && msg.members.length < MAX_PLAYERS ? '<li class="plus"><button data-l="cpu">CPU<br>追加</button></li>' : ''}</ul>
    <h2>マップ</h2>${mapCard(map, `<div class="row"><button class="btn small ghost" data-l="look">見る</button>${isHost ? '<button class="btn small" data-l="map">変更</button>' : map.id.startsWith('preset-') ? '' : '<button class="btn small ghost" data-l="keep">保存する</button>'}</div>`)}
    ${isHost ? `<button class="btn big red wide" data-l="start"${msg.members.length < 2 ? ' disabled' : ''}>${msg.members.length < 2 ? 'あと1人で始められます' : 'ゲームをはじめる'}</button>` : '<p class="waitnote">部屋主が始めるのを待っています</p>'}`;
  room.chat.badge();
}

function lookMap(m) {
  sheet({ title: m.title, body: '<div class="board lookboard"></div>', setup: (d) => { d.classList.add('tall'); new BoardView($('.board', d), m, (s) => toast(`${tileMark(s)} ${s.title}：${s.text}`), { whole: true, scene: user.scene }); } });
}

async function chooseMap() {
  maps = (await attempt(() => backend.maps())) ?? [];
  const list = [...PRESETS, ...maps];
  const v = await sheet({ title: 'マップをえらぶ', body: `<div class="opts">${list.map((m, i) => `<button data-close="${i}"><span><b>${esc(m.title)}</b><small>${countOf(m)}マス${i < PRESETS.length ? '' : '・自分のマップ'}</small></span></button>`).join('')}</div>` });
  if (v) tell({ type: 'map', map: list[v] });
}

// ---- マップの一覧 ----
async function mapsScreen() {
  maps = (await attempt(() => backend.maps())) ?? [];
  const mine = (m, i) => mapCard(m, `<div class="row"><button class="btn small" data-m="edit" data-i="${i}">編集</button><button class="btn small ghost" data-m="export" data-i="${i}">書き出し</button><button class="btn small ghost" data-m="del" data-i="${i}">削除</button></div>`);
  show('maps', `<main class="page"><header class="bar"><button class="btn ghost small" data-m="back">もどる</button><h1>マップをつくる</h1>${GEAR}</header>
    <p class="have">作ったマップは、この端末に保存されます。機種を変えるときや、残しておきたいときは「書き出し」を使ってください。</p>
    <h2>自分のマップ</h2>${maps.map(mine).join('') || '<p class="have">まだありません。下のひな型をコピーして、好きなように書きかえてみましょう。</p>'}
    <div class="row"><button class="btn" data-m="blank">まっさらから作る</button><label class="btn ghost">ファイルから読み込む<input id="m-file" type="file" accept=".json,application/json" hidden></label></div>
    <h2>ひな型</h2>${PRESETS.map((m, i) => mapCard(m, `<div class="row"><button class="btn small yellow" data-m="copy" data-i="${i}">コピーして編集</button><button class="btn small ghost" data-m="look" data-i="${i}">見る</button></div>`)).join('')}</main>`);
  const edit = (m) => { show('editor', ''); openEditor(app, m, { save: (x) => backend.saveMap(x), exit: mapsScreen }); };
  const create = (m) => attempt(async () => edit(await backend.saveMap({ ...m, id: newId() })));
  app.onclick = async (e) => {
    const b = e.target.closest('[data-m]');
    if (!b) return;
    const i = Number(b.dataset.i);
    ({
      back: home, edit: () => edit(maps[i]), look: () => lookMap(PRESETS[i]),
      copy: () => create({ ...PRESETS[i], title: [...`${PRESETS[i].title}の写し`].slice(0, LIMITS.mapTitle).join('') }),
      blank: () => create({ v: 2, title: '新しいマップ', startCash: 5000, sections: [{ kind: 'road', scene: 'dawn', name: '', spaces: ['money', 'item', 'job', 'pay', 'treasure', 'settle'].map((type) => ({ type })) }] }),
      del: async () => { if (await confirmBox('マップを削除', `「${maps[i].title}」を削除します。元に戻せません。`, '削除する')) { await attempt(() => backend.deleteMap(maps[i].id)); mapsScreen(); } },
      export: () => sheet({ title: 'マップの書き出し', body: '<p>この文字を保存しておくと、あとで「ファイルから読み込む」で戻せます。</p><textarea id="ex" rows="7" readonly></textarea><div class="row"><button class="btn" id="ex-copy">コピー</button><a class="btn red" id="ex-save" download="map.json">ファイルに保存</a></div>',
        setup: (d) => {
          const text = JSON.stringify(maps[i]); $('#ex', d).value = text;
          $('#ex-copy', d).onclick = () => navigator.clipboard.writeText(text).then(() => toast('コピーしました'), () => toast('文字を長押しでコピーしてください'));
          if (ONLINE) $('#ex-save', d).href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); else $('#ex-save', d).remove();
        } }),
    })[b.dataset.m]();
  };
  $('#m-file').onchange = async (e) => {
    try { create(cleanMap(JSON.parse(await e.target.files[0].text()))); } catch (err) { toast(err instanceof SyntaxError ? 'マップのファイルではありません' : err.message); }
  };
}

// ---- 管理者: スタンプ ----
const KEEP = {
  off: 'このサーバーでは、追加したスタンプは再起動すると消えます。', saved: '保存済みです。サーバーが再起動しても残ります。',
  saving: '保存しています。', loading: '保存先を読み込んでいます。', failed: 'まだ保存できていません。自動でやり直しています。',
};
const WHY = {
  token: '鍵（STAMP_TOKEN）が正しくないか、期限が切れています。', repo: '保存場所（STAMP_REPO）が見つからないか、鍵で選ばれていません。',
  denied: '鍵に書き込みの許可がありません。', network: 'GitHubにつながりません。', STAMP_TOKEN: 'STAMP_TOKEN が入っていません。', STAMP_REPO: 'STAMP_REPO が入っていません。',
};
const keepText = () => `${KEEP[backend.keep] ?? ''}${backend.why ? WHY[backend.why] ?? `（${backend.why}）` : ''}`;
async function stampAdmin() {
  let list = await attempt(() => backend.adminStamps());
  if (!list) return;
  show('stamps', `<main class="page"><header class="bar"><button class="btn ghost small" id="s-back">もどる</button><h1>スタンプの管理</h1></header>
    <section class="box"><h2>スタンプを追加</h2><form id="s-form"><label>言葉（12文字まで）<input id="s-label" maxlength="12" required></label><p class="lab">絵</p><div id="s-icon"></div><button class="btn red wide">追加する</button></form><p class="have">追加するとすぐに、遊んでいる全員が使えるようになります。</p></section>
    <h2>いまのスタンプ</h2><p class="have" id="s-keep"></p><div id="s-list" class="stamplist"></div></main>`);
  const draw = () => { $('#s-keep').textContent = keepText(); $('#s-list').innerHTML = list.map((s) => `<div class="${s.active ? '' : 'off'}">${stampHtml(s)}<button class="btn small ghost" data-id="${esc(s.id)}" data-on="${s.active ? '' : '1'}">${s.active ? '停止する' : 'また使う'}</button><button class="btn small ghost del" data-del="${esc(s.id)}" aria-label="${esc(s.label)}を削除">削除</button></div>`).join('') || '<p class="have">スタンプはありません</p>'; };
  const pick = iconPicker($('#s-icon'), null, { size: 256, max: 145 * 1024 });
  draw();
  $('#s-back').onclick = home;
  $('#s-form').onsubmit = (e) => {
    e.preventDefault();
    attempt(async () => { list = await backend.addStamp({ label: $('#s-label').value, icon: pick.value() }); $('#s-label').value = ''; draw(); toast('追加しました'); }, $('#s-form > .btn'));
  };
  $('#s-list').onclick = async (e) => {
    const x = e.target.closest('[data-del]');
    if (x) {
      const s = list.find((v) => v.id === x.dataset.del);
      if (await confirmBox('スタンプを削除', `「${s.label}」を削除します。元には戻せません。あとでまた使うかもしれないときは「停止する」を選んでください。`, '削除する')) attempt(async () => { list = await backend.deleteStamp(s.id); draw(); toast('削除しました'); }, x);
      return;
    }
    const b = e.target.closest('[data-id]');
    if (b) attempt(async () => { list = await backend.setStamp(b.dataset.id, !!b.dataset.on); draw(); }, b);
  };
}


enter();
