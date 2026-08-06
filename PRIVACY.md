---
title: Privacy Policy
permalink: /privacy/
---

# Privacy Policy for Brave Adblock CDP Debugger

_Last updated: 2026-08-06_

This extension does not collect, store, transmit, or sell any personal data. All code runs client-side on the user's device.

## What the extension does

The extension attaches Chrome's DevTools Protocol debugger to a tab you choose
and displays the adblock engine verdicts that Brave reports for each network
request, so you can inspect what was blocked, allowed, or rewritten.

## Data collection

- The extension does **not** transmit any browsing data anywhere.
- The extension does **not** collect any personal or identifying information.
- The extension does **not** send any data to external or third-party servers.
- Captured adblock events are held only in memory while the tab is open and are
  discarded when you clear them, detach the debugger, or close the tab. The only
  value written to local storage is the on/off state of the auto-attach setting.

## Permissions

- `debugger`: attaches the DevTools Protocol to the tab you select in order to
  receive Brave's per-request adblock information. Chromium displays a banner
  whenever the debugger is attached.
- `tabs`: identifies the active tab so events are shown for the right page.
- `storage`: remembers whether auto-attach option is enabled.
- `windows`: opens the standalone viewer window.
- `<all_urls>`: allows attaching the debugger to whichever page you are
  inspecting. The extension only acts on a tab after you attach to it.

## Contact

For questions about this privacy policy, please open an issue at
<https://github.com/ShivanKaul/brave-adblock-debugger-extension/issues>.
