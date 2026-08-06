import { Feed, activeTabId, type FeedElements } from './view.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

function elements(): FeedElements {
  return {
    list: $('list'),
    status: $('status'),
    toggle: $<HTMLButtonElement>('toggle'),
    count: $('count'),
    filter: $<HTMLInputElement>('filter'),
    auto: $<HTMLInputElement>('auto'),
    preserve: $<HTMLInputElement>('preserve'),
  };
}

(async () => {
  const tabId = await activeTabId();
  const status = $('status');
  if (tabId == null) { status.textContent = 'No active tab.'; return; }

  const feed = new Feed(tabId, elements());
  $('clear').addEventListener('click', () => feed.send({ cmd: 'clear' }));
  $('popout').addEventListener('click', () => feed.send({ cmd: 'openWindow' }));
})();
