// FocusMirror content script: surgical, per-site element blocks.
// Unlike the pause page (whole site), these hide specific page elements:
// the distracting parts of a site you still want to use.
// Rules come from the same synced rules document as everything else.

const FM_STYLE_ID = "focusmirror-style";

const YOUTUBE_FEATURES = {
  // Ben's request: the suggested videos column on watch pages, gone entirely.
  hideSidebar: [
    "ytd-watch-flexy #secondary",
    "ytd-watch-flexy #related",
    "#secondary-inner"
  ],
  hideShorts: [
    "ytd-rich-shelf-renderer[is-shorts]",
    "ytd-reel-shelf-renderer",
    "ytd-guide-entry-renderer a[title='Shorts']",
    "ytd-mini-guide-entry-renderer[aria-label='Shorts']",
    "a.yt-simple-endpoint[href^='/shorts']"
  ],
  hideComments: [
    "ytd-comments#comments",
    "#comment-teaser"
  ],
  hideHomeFeed: [
    "ytd-browse[page-subtype='home'] ytd-rich-grid-renderer",
    "ytd-browse[page-subtype='home'] #contents"
  ],
  hideEndScreens: [
    ".ytp-endscreen-content",
    ".ytp-ce-element"
  ]
};

const DEFAULT_YOUTUBE = {
  hideSidebar: true,
  hideShorts: true,
  hideComments: false,
  hideHomeFeed: false,
  hideEndScreens: true
};

function buildCss(rules) {
  if (!rules || rules.enabled === false) return "";
  const host = location.hostname.replace(/^www\./, "");
  const selectors = [];

  if (host === "youtube.com" || host.endsWith(".youtube.com")) {
    const yt = Object.assign({}, DEFAULT_YOUTUBE, (rules.siteFeatures || {}).youtube || {});
    for (const key of Object.keys(YOUTUBE_FEATURES)) {
      if (yt[key]) selectors.push(...YOUTUBE_FEATURES[key]);
    }
    // When the sidebar is hidden on a watch page, let the video take the width.
    if (yt.hideSidebar) {
      selectors.push("ytd-watch-flexy #primary");
    }
  }

  // Custom hides for any site: rules.customHides = [{ domain, selectors: [...] }]
  for (const entry of rules.customHides || []) {
    if (host === entry.domain || host.endsWith("." + entry.domain)) {
      selectors.push(...(entry.selectors || []));
    }
  }

  const unique = [...new Set(selectors)].filter(s => s && s.length < 300);
  if (!unique.length) return "";
  // The width rule needs a different declaration, so handle it separately below.
  const widthTarget = "ytd-watch-flexy #primary";
  const hide = unique.filter(s => s !== widthTarget);
  let css = hide.length ? hide.join(",\n") + " { display: none !important; }\n" : "";
  if (unique.includes(widthTarget)) {
    css += "ytd-watch-flexy[flexy] #primary-inner { max-width: none !important; }\n";
  }
  return css;
}

function apply(rules) {
  let el = document.getElementById(FM_STYLE_ID);
  const css = buildCss(rules);
  if (!css) { if (el) el.remove(); return; }
  if (!el) {
    el = document.createElement("style");
    el.id = FM_STYLE_ID;
    (document.head || document.documentElement).appendChild(el);
  }
  el.textContent = css;
}

function load() {
  chrome.storage.sync.get("rules", ({ rules }) => apply(rules));
}
load();
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "sync" && changes.rules) apply(changes.rules.newValue);
});
// YouTube is a single-page app; injected CSS persists across in-app
// navigation, so no per-navigation work is needed. Re-apply on DOM ready
// in case the script ran before <head> existed.
document.addEventListener("DOMContentLoaded", load);
