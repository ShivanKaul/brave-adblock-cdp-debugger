import type { AdblockEvent, AdblockFilterRule, FromUI, ToUI } from './types.ts';

const PROTOCOL_VERSION = '1.3';
const MAX_EVENTS = 5000;

interface Session {
  attached: boolean;
  events: AdblockEvent[];
}

const sessions = new Map<number, Session>();
const listeners = new Map<number, Set<chrome.runtime.Port>>();
const viewers = new Map<number, number>();
let autoAttach = false;
let preserve = false;

chrome.storage.local.get(['autoAttach', 'preserve']).then((v) => {
  autoAttach = !!v.autoAttach;
  preserve = !!v.preserve;
});

const attachable = (url?: string) => !!url && /^(https?|file):/i.test(url);

const rule = (r: any): AdblockFilterRule | undefined => r ? {
  rawLine: String(r.rawLine ?? ''),
  sourceIndex: Number(r.sourceIndex),
  lineNumber: Number(r.lineNumber),
  sourceTitle: r.sourceTitle ? String(r.sourceTitle) : undefined,
} : undefined;

function session(tabId: number): Session {
  let s = sessions.get(tabId);
  if (!s) sessions.set(tabId, (s = { attached: false, events: [] }));
  return s;
}

function send(tabId: number | null, msg: ToUI) {
  const sets = tabId === null ? [...listeners.values()] : [listeners.get(tabId)];
  for (const set of sets) set?.forEach((p) => p.postMessage(msg));
}

async function attach(tabId: number) {
  await chrome.debugger.attach({ tabId }, PROTOCOL_VERSION);
  await chrome.debugger.sendCommand({ tabId }, 'Network.enable');
  session(tabId).attached = true;
  send(tabId, { type: 'attached' });
}

async function detach(tabId: number) {
  await chrome.debugger.detach({ tabId }).catch(() => {});
  session(tabId).attached = false;
  send(tabId, { type: 'detached' });
}

chrome.debugger.onEvent.addListener((source, method, params: any) => {
  const tabId = source.tabId;
  if (tabId == null || method !== 'Network.requestAdblockInfoReceived') return;
  const s = session(tabId);
  const info = params.info ?? {};
  const event: AdblockEvent = {
    requestUrl: info.requestUrl,
    checkedUrl: info.checkedUrl,
    sourceHost: info.sourceHost,
    resourceType: info.resourceType,
    aggressive: !!info.aggressive,
    blocked: !!info.blocked,
    didMatchImportantRule: !!info.didMatchImportantRule,
    didMatchRule: !!info.didMatchRule,
    didMatchException: !!info.didMatchException,
    hasMockData: !!info.hasMockData,
    rewrittenUrl: info.rewrittenUrl,
    filter: rule(info.filter),
    exception: rule(info.exception),
    ts: Date.now(),
  };
  s.events.push(event);
  if (s.events.length > MAX_EVENTS) s.events.shift();
  send(tabId, { type: 'event', event });
});

chrome.debugger.onDetach.addListener((source) => {
  if (source.tabId == null) return;
  session(source.tabId).attached = false;
  send(source.tabId, { type: 'detached' });
});

chrome.tabs.onRemoved.addListener((tabId) => {
  sessions.delete(tabId);
  listeners.delete(tabId);
  viewers.delete(tabId);
});

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (changeInfo.status !== 'loading') return;
  const s = session(tabId);
  if (s.attached) {
    if (preserve) return;
    s.events = [];
    send(tabId, { type: 'cleared' });
  } else if (autoAttach && attachable(tab.url)) {
    await attach(tabId).catch(() => {});
  }
});

async function setAutoAttach(value: boolean) {
  autoAttach = value;
  await chrome.storage.local.set({ autoAttach });
  send(null, { type: 'autoAttach', value });
  if (!value) return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id != null && attachable(tab.url) && !session(tab.id).attached) {
    await attach(tab.id).catch(() => {});
  }
}

async function setPreserve(value: boolean) {
  preserve = value;
  await chrome.storage.local.set({ preserve });
  send(null, { type: 'preserve', value });
}

async function openViewer(tabId: number) {
  const existing = viewers.get(tabId);
  if (existing != null) {
    await chrome.windows.update(existing, { focused: true }).catch(() => {});
    return;
  }
  const win = await chrome.windows.create({
    url: chrome.runtime.getURL(`viewer.html?tab=${tabId}`),
    type: 'popup',
    width: 520,
    height: 640,
  });
  if (win?.id == null) return;
  viewers.set(tabId, win.id);
  send(tabId, { type: 'viewer', open: true });
}

chrome.windows.onRemoved.addListener((windowId) => {
  for (const [tabId, id] of viewers) {
    if (id !== windowId) continue;
    viewers.delete(tabId);
    send(tabId, { type: 'viewer', open: false });
  }
});

chrome.runtime.onConnect.addListener((port) => {
  const m = /^adblock:(\d+)$/.exec(port.name);
  if (!m) return;
  const tabId = Number(m[1]);

  let set = listeners.get(tabId);
  if (!set) listeners.set(tabId, (set = new Set()));
  set.add(port);

  const s = session(tabId);
  port.postMessage({ type: 'state', attached: s.attached, autoAttach, preserve, viewerOpen: viewers.has(tabId), events: s.events } satisfies ToUI);

  port.onMessage.addListener(async (msg: FromUI) => {
    try {
      if (msg.cmd === 'attach') await attach(tabId);
      else if (msg.cmd === 'detach') await detach(tabId);
      else if (msg.cmd === 'setAutoAttach') await setAutoAttach(msg.value);
      else if (msg.cmd === 'setPreserve') await setPreserve(msg.value);
      else if (msg.cmd === 'openWindow') await openViewer(tabId);
      else if (msg.cmd === 'clear') {
        session(tabId).events = [];
        send(tabId, { type: 'cleared' });
      }
    } catch (e) {
      port.postMessage({ type: 'error', message: String((e as Error)?.message ?? e) } satisfies ToUI);
    }
  });

  port.onDisconnect.addListener(() => {
    const cur = listeners.get(tabId);
    if (cur?.delete(port) && cur.size === 0) listeners.delete(tabId);
  });
});
