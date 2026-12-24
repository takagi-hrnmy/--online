// チャットとスタンプ。1つの部屋につき1つ作り、ロビーとゲームで同じものを使う。
import { COLORS, esc, iconHtml, stampHtml } from './icons.js';
import { $ } from './ui.js';
import { sfx } from './sfx.js';

// 吹き出しの飾りは、文字の発言にだけ付く
export const bubbleClass = (id) => (/^[a-z]+$/.test(id ?? '') ? `bub bub-${id}` : '');
const textHtml = (l) => `<p class="${bubbleClass(l.bubble)}">${esc(l.text)}</p>`;

export class Chat {
  constructor(send, me) {
    this.send = send; this.me = me; this.stamps = []; this.unread = 0; this.last = 0;
    this.el = document.createElement('section');
    this.el.className = 'chat';
    this.el.setAttribute('aria-label', 'チャット');
    this.el.innerHTML = `<div class="chathead"><h2>チャット</h2><button class="x" data-chat="close" aria-label="チャットを閉じる">×</button></div>
      <div class="log" aria-live="polite"></div><div class="tray" aria-label="スタンプ"></div>
      <form class="say"><input id="chat-text" maxlength="80" placeholder="メッセージ" autocomplete="off" aria-label="メッセージ" enterkeyhint="send"><button class="btn small">送る</button></form>`;
    this.log = $('.log', this.el);
    // 削除されたスタンプの画像は、もう読み込めない
    this.log.addEventListener('error', (e) => { const s = e.target.closest?.('.stamp'); if (s) s.outerHTML = '<p>（削除されたスタンプ）</p>'; }, true);
    this.log.onclick = (e) => { const b = e.target.closest('[data-who]'); if (b) this.onWho?.(b.dataset.who); };
    $('form', this.el).onsubmit = (e) => {
      e.preventDefault();
      const i = $('input', this.el);
      if (i.value.trim() && this.send({ type: 'chat', text: i.value })) i.value = '';
    };
    $('.tray', this.el).onclick = (e) => { const b = e.target.closest('[data-stamp]'); if (b) this.send({ type: 'stamp', id: b.dataset.stamp }); };
    $('[data-chat]', this.el).onclick = () => this.open(false);
    this.empty();
  }

  empty() { this.log.innerHTML = '<p class="none">あいさつを送ってみよう</p>'; }
  setStamps(list) {
    this.stamps = list;
    $('.tray', this.el).innerHTML = list.map((s) => `<button type="button" data-stamp="${esc(s.id)}">${stampHtml(s)}</button>`).join('');
  }

  get visible() { return this.el.isConnected && getComputedStyle(this.el).visibility !== 'hidden'; }
  open(on) { document.body.classList.toggle('chat-open', on); if (on) { this.unread = 0; this.badge(); this.bottom(); } }
  badge() { for (const b of document.querySelectorAll('.badge')) { b.textContent = this.unread || ''; b.hidden = !this.unread; } }
  bottom() { this.log.scrollTop = this.log.scrollHeight; }

  row(l) {
    const mine = l.from === this.me;
    return `<div class="line${mine ? ' mine' : ''}" style="--c:${COLORS[l.color]}"><button type="button" class="who" data-who="${esc(l.from ?? '')}" aria-label="${esc(l.name)}さんのプロフィール">${iconHtml(l.icon)}</button><div><small>${esc(l.name)}</small>${l.stamp ? stampHtml(l.stamp) : textHtml(l)}</div></div>`;
  }

  load(list) {
    const fresh = list.filter((l) => l.n > this.last && this.last);
    if (list.length) this.log.innerHTML = list.map((l) => this.row(l)).join(''); else this.empty();
    this.last = list.at(-1)?.n ?? 0;
    if (!this.visible) { this.unread += fresh.length; this.badge(); }
    this.bottom();
  }

  add(l) {
    if (l.n <= this.last) return;
    if (!this.last) this.log.innerHTML = '';
    this.last = l.n;
    this.log.insertAdjacentHTML('beforeend', this.row(l));
    while (this.log.children.length > 120) this.log.firstChild.remove();
    this.bottom();
    if (l.from !== this.me) sfx.chat();
    const said = this.onSay?.(l); // 対戦中は、コマから吹き出しを出す
    if (this.visible) return;
    if (l.from !== this.me) { this.unread += 1; this.badge(); }
    if (said) return;
    const b = document.createElement('div');
    b.className = 'bubble'; b.innerHTML = this.row({ ...l, from: null });
    $('#bubbles').append(b);
    while ($('#bubbles').children.length > 3) $('#bubbles').firstChild.remove();
    setTimeout(() => b.remove(), 4000);
  }
}
