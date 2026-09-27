// Mirrors Brave's Network.AdblockFilterRuleInfo CDP type.
export interface AdblockFilterRule {
  rawLine: string;
  sourceIndex: number;
  lineNumber: number;
  sourceTitle?: string;
}

// Mirrors Brave's Network.AdblockInfo CDP type, plus a local timestamp.
export interface AdblockEvent {
  requestUrl: string;
  checkedUrl: string;
  sourceHost: string;
  resourceType?: string;
  aggressive: boolean;
  blocked: boolean;
  didMatchImportantRule: boolean;
  didMatchRule: boolean;
  didMatchException: boolean;
  hasMockData: boolean;
  rewrittenUrl?: string;
  filter?: AdblockFilterRule;
  exception?: AdblockFilterRule;
  ts: number;
}

export type FromUI =
  | { cmd: 'attach' }
  | { cmd: 'detach' }
  | { cmd: 'clear' }
  | { cmd: 'setAutoAttach'; value: boolean }
  | { cmd: 'setPreserve'; value: boolean }
  | { cmd: 'openWindow' };

export type ToUI =
  | { type: 'state'; attached: boolean; autoAttach: boolean; preserve: boolean; viewerOpen: boolean; events: AdblockEvent[] }
  | { type: 'attached' }
  | { type: 'detached' }
  | { type: 'event'; event: AdblockEvent }
  | { type: 'cleared' }
  | { type: 'autoAttach'; value: boolean }
  | { type: 'preserve'; value: boolean }
  | { type: 'viewer'; open: boolean }
  | { type: 'error'; message: string };
