import type { AdblockEvent, FromUI, ToUI } from './types.ts';

const MAX_EVENTS = 5000;

export interface FeedElements {
  list: HTMLElement;
  status: HTMLElement;
  toggle: HTMLButtonElement;
  count: HTMLElement;
  filter: HTMLInputElement;
  auto: HTMLInputElement;
  preserve: HTMLInputElement;
  popout?: HTMLButtonElement;
}

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ESCAPES[c]!);

type Verdict = { kind: 'blocked' | 'exception' | 'matched' | 'checked'; label: string };

function verdict(e: AdblockEvent): Verdict {
  if (e.blocked) return { kind: 'blocked', label: 'blocked' };
  if (e.didMatchException) return { kind: 'exception', label: 'allowed' };
  if (e.didMatchRule) return { kind: 'matched', label: 'matched' };
  return { kind: 'checked', label: 'checked' };
}

function tags(e: AdblockEvent): string {
  const out: string[] = [];
  if (e.didMatchImportantRule) out.push('important');
  if (e.aggressive) out.push('aggressive');
  if (e.rewrittenUrl) out.push('rewritten');
  if (e.hasMockData) out.push('mock');
  return out.map((t) => `<span class="tag">${t}</span>`).join('');
}

export class Feed {
  private port: chrome.runtime.Port | null = null;
  private attached = false;
  private events: AdblockEvent[] = [];
  private expanded = new Set<AdblockEvent>();

  constructor(private tabId: number, private el: FeedElements) {
    el.toggle.addEventListener('click', () =>
      this.send({ cmd: this.attached ? 'detach' : 'attach' }));
    el.filter.addEventListener('input', () => this.render());
    el.auto.addEventListener('change', () =>
      this.send({ cmd: 'setAutoAttach', value: el.auto.checked }));
    el.preserve.addEventListener('change', () =>
      this.send({ cmd: 'setPreserve', value: el.preserve.checked }));
    el.popout?.addEventListener('click', () => {
      this.send({ cmd: 'openWindow' });
      window.close();
    });
    el.list.addEventListener('click', (ev) => {
      const row = (ev.target as HTMLElement).closest<HTMLElement>('.row');
      if (!row?.dataset.idx) return;
      const e = this.events[Number(row.dataset.idx)];
      if (!e) return;
      if (this.expanded.has(e)) this.expanded.delete(e);
      else this.expanded.add(e);
      this.render();
    });
    this.connect();
  }

  send(msg: FromUI) {
    this.port?.postMessage(msg);
  }

  private setAttached(on: boolean) {
    this.attached = on;
    this.el.status.textContent = on ? 'Attached, capturing' : 'Detached';
    this.el.status.classList.toggle('on', on);
    this.el.toggle.textContent = on ? 'Detach' : 'Attach';
    this.el.toggle.classList.toggle('primary', !on);
  }

  private setViewerOpen(open: boolean) {
    if (this.el.popout) this.el.popout.textContent = open ? 'Focus debugger' : 'Pop out';
  }

  private connect() {
    this.port = chrome.runtime.connect({ name: `adblock:${this.tabId}` });
    this.port.onMessage.addListener((msg: ToUI) => {
      switch (msg.type) {
        case 'state':
          this.setAttached(msg.attached);
          this.el.auto.checked = msg.autoAttach;
          this.el.preserve.checked = msg.preserve;
          this.setViewerOpen(msg.viewerOpen);
          this.events = msg.events;
          this.render();
          break;
        case 'attached': this.setAttached(true); break;
        case 'detached': this.setAttached(false); break;
        case 'autoAttach': this.el.auto.checked = msg.value; break;
        case 'preserve': this.el.preserve.checked = msg.value; break;
        case 'viewer': this.setViewerOpen(msg.open); break;
        case 'event':
          this.events.push(msg.event);
          if (this.events.length > MAX_EVENTS) this.events.shift();
          this.render();
          break;
        case 'cleared': this.events = []; this.expanded.clear(); this.render(); break;
        case 'error': this.el.status.textContent = 'Error: ' + msg.message; break;
      }
    });
    this.port.onDisconnect.addListener(() => { this.port = null; });
  }

  private render() {
    const q = this.el.filter.value.trim().toLowerCase();
    const filtered = this.events
      .map((e, idx) => ({ e, idx }))
      .filter(({ e }) =>
        !q ||
        [e.requestUrl, e.checkedUrl, e.sourceHost, e.resourceType, verdict(e).label]
          .some((f) => (f ?? '').toLowerCase().includes(q)));

    this.el.count.textContent = filtered.length ? String(filtered.length) : '';

    if (!filtered.length) {
      this.el.list.innerHTML = `<div class="empty">${
        this.attached
          ? 'No adblock activity yet. Reload the page. (Requires Brave; the engine only reports requests that matched a rule or exception.)'
          : 'Attach the debugger, then reload the page to capture adblock activity.'
      }</div>`;
      return;
    }

    this.el.list.innerHTML = filtered.reverse().map(({ e, idx }) => {
      const v = verdict(e);
      const open = this.expanded.has(e);
      return `<div class="row${open ? ' open' : ''}" data-idx="${idx}">` +
        `<span class="badge ${v.kind}">${esc(v.label)}</span>` +
        `<div>` +
          `<div class="url"><span class="caret">${open ? '▾' : '▸'}</span>${esc(e.requestUrl) || '<em>(unknown URL)</em>'}</div>` +
          `<div class="meta">${esc(e.resourceType || '?')}` +
            `${e.sourceHost ? ` · from ${esc(e.sourceHost)}` : ''}${tags(e)}</div>` +
          `${open ? this.detail(e) : ''}` +
        `</div>` +
      `</div>`;
    }).join('');
  }

  private detail(e: AdblockEvent): string {
    const rows: Array<[string, string]> = [
      ['Request URL', e.requestUrl],
      ['Checked URL', e.checkedUrl],
      ['Source host', e.sourceHost],
      ['Resource type', e.resourceType ?? '(unknown)'],
      ['Aggressive', String(e.aggressive)],
      ['Blocked', String(e.blocked)],
      ['Did match important rule', String(e.didMatchImportantRule)],
      ['Did match rule', String(e.didMatchRule)],
      ['Did match exception', String(e.didMatchException)],
      ['Has mock data', String(e.hasMockData)],
    ];
    if (e.rewrittenUrl) rows.push(['Rewritten URL', e.rewrittenUrl]);
    const body = rows
      .map(([k, val]) => `<tr><th>${esc(k)}</th><td>${esc(val)}</td></tr>`)
      .join('');
    return `<table class="detail">${body}</table>`;
  }
}

export function activeTabId(): Promise<number | null> {
  return chrome.tabs.query({ active: true, currentWindow: true })
    .then(([tab]) => tab?.id ?? null);
}
