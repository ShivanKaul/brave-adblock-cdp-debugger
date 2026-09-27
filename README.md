# Brave Adblock CDP Debugger

Web extension that surfaces debugging information related to adblock-rust's blocking in Brave browser by attaching `chrome.debugger` to tabs.

https://chromewebstore.google.com/detail/jjdnadjeikhfdamncnleihglcbllhiia/

## How it works

Consumes exactly one CDP event: `Network.requestAdblockInfoReceived` (a
Brave-only extension to the DevTools protocol, defined in brave-core's
`browser_protocol.pdl`).

Each event carries `Network.AdblockInfo`.

The matched rule (`filter` / `exception`, an optional `Network.AdblockFilterRuleInfo`)
is only populated when Brave's adblock debug mode is on, since the engine
otherwise doesn't keep rule text or source locations. Everything still works
without it; the row detail just says so. `sourceIndex` is the "source ID" column
in `brave://adblock-internals`, and the list title is rendered instead when Brave
sends one.

### Why do I see a scary warning saying "XYZ started debugging this browser"?

This extension uses [Chrome DevTools Protocol (CDP)](https://chromedevtools.github.io/devtools-protocol/) (or rather, Brave's additions to it) to show debugging information coming in from adblock-rust.

See [PRIVACY.md](/PRIVACY.md) for why the extension needs the permissions it does.

brave-core source:

- PDL: [`type AdblockInfo`](https://github.com/brave/brave-core/blob/df5bd689d4b9b9e32d50d6d118f6688f00fadd03/chromium_src/third_party/blink/public/devtools_protocol/browser_protocol.pdl#L30) /
  [`event requestAdblockInfoReceived`](https://github.com/brave/brave-core/blob/df5bd689d4b9b9e32d50d6d118f6688f00fadd03/chromium_src/third_party/blink/public/devtools_protocol/browser_protocol.pdl#L44)
- Populated: [`brave_ad_block_tp_network_delegate_helper.cc#L251`](https://github.com/brave/brave-core/blob/04d22c890676332d280dcb3f86d12905577f1480/browser/net/brave_ad_block_tp_network_delegate_helper.cc#L251)
- Emitted: [`adblock_devtools_instrumentation.cc#L65`](https://github.com/brave/brave-core/blob/5b7a479719280356da58a1f05f9c5fee8206bd54/content/browser/devtools/adblock_devtools_instrumentation.cc#L65)

## Build

esbuild bundles `src/*.ts`; `tsc --noEmit` typechecks.

```bash
npm install
npm run build            # -> dist/, load unpacked from there
npm run build -- --minify
npm run typecheck
```

`manifest.json` and `package.json` versions must match (enforced by
`scripts/build.mjs`).

## Layout

- `src/background.ts`: service worker; owns CDP sessions, buffers events per
  tab, relays to UI ports.
- `src/view.ts`: shared `Feed` (port client + rendering).
- `src/popup.ts`, `src/viewer.ts`: popup and floating-window entry points.
- `src/types.ts`: `AdblockEvent` and the port message protocol.
