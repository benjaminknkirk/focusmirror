FocusMirror, cross device screen time system

One brain, three shells:
- shared/rules.schema.json: the one rules format every client reads (sites, pause length, daily budgets, focus sessions, schedules)
- chrome/: the Chrome extension (v0.1.0, built). Rules in chrome.storage.sync, so they already sync across Ben's Chrome browsers. Usage is local per device in v1.
- iPhone: the FocusMirror iOS scaffold in ~/workspace/opal-mirror, to be pointed at the same rules format next
- Mac app: later, shares the Chrome TypeScript rules logic conceptually; Friday style Electron is an option

Sync plan:
- v1 (now): Chrome sync storage carries rules between Chrome installs. No server, no account to build.
- v2: small Supabase backend carrying the same JSON shape, so iPhone and Mac join the same totals. Daily budgets then count across devices, not per device.

How updates work:
- Best path, true auto update: publish once to the Chrome Web Store as an Unlisted listing (only people with the link can install it). Chrome then updates every installed copy by itself, no downloads, no action from Ben. GitHub holds the source, and the publish-web-store workflow uploads new versions from a tag push once Ben adds the store API secrets.
- GitHub alone cannot auto update an extension. Chrome only auto updates extensions that come from the Web Store (or an enterprise policy). An unpacked developer mode install never updates itself.
- Fallback while unpacked: the extension checks chrome/version.json in the GitHub repo once a day. If a newer version exists, the popup shows an update banner linking to the latest GitHub Release. One click to the release, but the reload is still manual. That is a Chrome rule, not a missing feature.
- Self hosted CRX with an update URL is blocked by Chrome on Mac and Windows for normal installs, so it is not a real third path.

Load the extension (unpacked, no store needed):
1. On your Mac, open chrome://extensions
2. Turn on Developer mode (top right)
3. Load unpacked, pick the chrome folder from this project (or unzip focusmirror-chrome-0.1.0.zip first)
4. Open instagram.com to see the pause page

Known v1 limits, honest list:
- Usage ticks once a minute, so totals are accurate to about a minute
- The pause triggers once per tab per site per 10 minutes; in-site navigation is not re-paused
- Schedules are in the shared schema but not enforced in Chrome yet (focus sessions and budgets are)
- Chrome on iPhone cannot run extensions at all; iOS coverage comes from the iPhone app
