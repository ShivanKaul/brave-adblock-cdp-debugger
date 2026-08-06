import { Feed, type FeedElements } from './view.ts';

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

const tabId = Number(new URLSearchParams(location.search).get('tab'));
const status = $('status');
if (!Number.isInteger(tabId)) {
  status.textContent = 'No tab specified.';
} else {
  const feed = new Feed(tabId, elements());
  $('clear').addEventListener('click', () => feed.send({ cmd: 'clear' }));
  document.title = `Brave Adblock CDP Debugger (tab ${tabId})`;
}
