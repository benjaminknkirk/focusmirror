// FocusMirror background service worker (MV3)
// Enforces the shared rules: pause before opening, daily budgets, focus sessions.
// Rules live in chrome.storage.sync (synced by Chrome across your computers).
// Usage lives in chrome.storage.local (per device in v1; the shared backend will total it later).

const DEFAULT_RULES = {
  version: 1,
  enabled: true,
  pauseSeconds: 20,
  defaultDailyMinutes: 30,
  sites: [
    { id: "instagram.com", domain: "instagram.com", dailyMinutes: 30 },
    { id: "tiktok.com", domain: "tiktok.com", dailyMinutes: 30 },
    { id: "youtube.com", domain: "youtube.com", dailyMinutes: 60 },
    { id: "x.com", domain: "x.com", dailyMinutes: 30 },
    { id: "twitter.com", domain: "twitter.com", dailyMinutes: 30 },
    { id: "reddit.com", domain: "reddit.com", dailyMinutes: 30 },
    { id: "facebook.com", domain: "facebook.com", dailyMinutes: 30 }
  ],
  focusUntil: null,
  schedules: [],
  siteFeatures: {
    youtube: { hideSidebar: true, hideShorts: true, hideComments: false, hideHomeFeed: false, hideEndScreens: true }
  },
  customHides: []
};

async function getRules() {
  const { rules } = await chrome.storage.sync.get("rules");
  if (!rules) return DEFAULT_RULES;
  // Fill in fields added in later versions so old saved rules keep working.
  return Object.assign({}, DEFAULT_RULES, rules, {
    siteFeatures: Object.assign({}, DEFAULT_RULES.siteFeatures, rules.siteFeatures || {})
  });
}

async function getUsage() {
  const { usage } = await chrome.storage.local.get("usage");
  return usage || {};
}

function todayKey() {
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

function matchSite(rules, urlString) {
  let host;
  try { host = new URL(urlString).hostname.replace(/^www\./, ""); } catch (e) { return null; }
  return rules.sites.find(s => host === s.domain || host.endsWith("." + s.domain)) || null;
}

function budgetFor(rules, site) {
  return (site.dailyMinutes == null ? rules.defaultDailyMinutes : site.dailyMinutes) * 60;
}

function isFocusActive(rules) {
  return rules.focusUntil && rules.focusUntil > Date.now();
}

async function usedSeconds(domain) {
  const usage = await getUsage();
  const day = usage[todayKey()] || {};
  return day[domain] || 0;
}

// Intercept: first navigation to a listed site in a tab goes to the pause page.
chrome.webNavigation.onBeforeNavigate.addListener(async (details) => {
  if (details.frameId !== 0) return;
  if (!/^https?:/.test(details.url)) return;
  if (details.url.startsWith(chrome.runtime.getURL(""))) return;

  const rules = await getRules();
  if (!rules.enabled) return;
  const site = matchSite(rules, details.url);
  if (!site) return;

  const session = await chrome.storage.session.get("allowed");
  const allowed = (session.allowed || {})[details.tabId + "|" + site.domain];
  if (allowed && allowed > Date.now()) return; // already paused-and-continued in this tab

  const used = await usedSeconds(site.domain);
  const overBudget = used >= budgetFor(rules, site);
  const mode = (isFocusActive(rules) || overBudget) ? "blocked" : "pause";

  const target = chrome.runtime.getURL("intercept.html") +
    "?url=" + encodeURIComponent(details.url) +
    "&domain=" + encodeURIComponent(site.domain) +
    "&mode=" + mode;
  chrome.tabs.update(details.tabId, { url: target });
});

// Usage tick: every minute, credit the active tab's site and enforce budgets live.
chrome.alarms.create("usageTick", { periodInMinutes: 1 });
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === "updateCheck") { checkUpdate(); return; }
  if (alarm.name !== "usageTick") return;
  const rules = await getRules();
  if (!rules.enabled) return;

  const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  const tab = tabs[0];
  if (!tab || !tab.url) return;
  const site = matchSite(rules, tab.url);
  if (!site) return;

  const usage = await getUsage();
  const key = todayKey();
  usage[key] = usage[key] || {};
  usage[key][site.domain] = (usage[key][site.domain] || 0) + 60;
  // Keep only the last 14 days.
  Object.keys(usage).sort().slice(0, -14).forEach(k => delete usage[k]);
  await chrome.storage.local.set({ usage });

  if (usage[key][site.domain] >= budgetFor(rules, site)) {
    const target = chrome.runtime.getURL("intercept.html") +
      "?url=" + encodeURIComponent(tab.url) +
      "&domain=" + encodeURIComponent(site.domain) +
      "&mode=blocked";
    chrome.tabs.update(tab.id, { url: target });
  }
});

// Update check (for unpacked installs; Web Store installs update themselves via Chrome).
// Compares the running version against version.json on GitHub once a day and
// stashes the result so the popup can show an "update available" banner.
const VERSION_URL = "https://raw.githubusercontent.com/benjaminknkirk/focusmirror/main/chrome/version.json";
function isNewer(a, b) {
  const pa = String(a).split(".").map(Number), pb = String(b).split(".").map(Number);
  for (let i = 0; i < 3; i++) { if ((pa[i] || 0) > (pb[i] || 0)) return true; if ((pa[i] || 0) < (pb[i] || 0)) return false; }
  return false;
}
async function checkUpdate() {
  try {
    const res = await fetch(VERSION_URL, { cache: "no-store" });
    if (!res.ok) return;
    const info = await res.json();
    const current = chrome.runtime.getManifest().version;
    await chrome.storage.local.set({ updateInfo: { latest: info.version, releaseUrl: info.releaseUrl || "", available: isNewer(info.version, current), checkedAt: Date.now() } });
  } catch (e) { /* offline or repo not live yet; try again tomorrow */ }
}
chrome.alarms.create("updateCheck", { periodInMinutes: 1440 });
checkUpdate();

// Messages from intercept / popup pages.
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    if (msg.type === "allowAndGo") {
      const session = await chrome.storage.session.get("allowed");
      const allowed = session.allowed || {};
      // One pause per tab per site for 10 minutes; reopening after that pauses again.
      allowed[msg.tabId + "|" + msg.domain] = Date.now() + 10 * 60 * 1000;
      await chrome.storage.session.set({ allowed });
      sendResponse({ ok: true });
    } else if (msg.type === "getState") {
      const rules = await getRules();
      const usage = await getUsage();
      sendResponse({ rules, today: usage[todayKey()] || {} });
    } else if (msg.type === "setRules") {
      await chrome.storage.sync.set({ rules: msg.rules });
      sendResponse({ ok: true });
    }
  })();
  return true;
});

chrome.runtime.onInstalled.addListener(async () => {
  const { rules } = await chrome.storage.sync.get("rules");
  if (!rules) await chrome.storage.sync.set({ rules: DEFAULT_RULES });
});
