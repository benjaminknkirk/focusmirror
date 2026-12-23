let rules = null;

chrome.runtime.sendMessage({ type: "getState" }, (state) => {
  rules = state.rules;
  document.getElementById("pauseSeconds").value = rules.pauseSeconds;
  document.getElementById("defaultDailyMinutes").value = rules.defaultDailyMinutes;
  document.getElementById("sites").value = rules.sites
    .map(s => s.dailyMinutes == null ? s.domain : s.domain + "=" + s.dailyMinutes)
    .join("\n");
  const yt = Object.assign(
    { hideSidebar: true, hideShorts: true, hideComments: false, hideHomeFeed: false, hideEndScreens: true },
    ((rules.siteFeatures || {}).youtube || {})
  );
  document.getElementById("ytSidebar").checked = yt.hideSidebar;
  document.getElementById("ytShorts").checked = yt.hideShorts;
  document.getElementById("ytComments").checked = yt.hideComments;
  document.getElementById("ytHomeFeed").checked = yt.hideHomeFeed;
  document.getElementById("ytEndScreens").checked = yt.hideEndScreens;
  document.getElementById("customHides").value = (rules.customHides || [])
    .map(e => e.domain + ": " + (e.selectors || []).join(", "))
    .join("\n");
});

document.getElementById("save").addEventListener("click", () => {
  const lines = document.getElementById("sites").value.split("\n").map(x => x.trim()).filter(Boolean);
  rules.sites = lines.map(line => {
    const [domainPart, minPart] = line.split("=");
    const domain = domainPart.trim().replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0].toLowerCase();
    const mins = minPart ? parseInt(minPart, 10) : null;
    return { id: domain, domain, dailyMinutes: Number.isFinite(mins) ? mins : null };
  }).filter(s => s.domain.includes("."));
  rules.siteFeatures = rules.siteFeatures || {};
  rules.siteFeatures.youtube = {
    hideSidebar: document.getElementById("ytSidebar").checked,
    hideShorts: document.getElementById("ytShorts").checked,
    hideComments: document.getElementById("ytComments").checked,
    hideHomeFeed: document.getElementById("ytHomeFeed").checked,
    hideEndScreens: document.getElementById("ytEndScreens").checked
  };
  rules.customHides = document.getElementById("customHides").value.split("\n")
    .map(x => x.trim()).filter(Boolean)
    .map(line => {
      const idx = line.indexOf(":");
      if (idx < 1) return null;
      const domain = line.slice(0, idx).trim().replace(/^www\./, "").toLowerCase();
      const selectors = line.slice(idx + 1).split(",").map(s => s.trim()).filter(Boolean);
      return domain && selectors.length ? { domain, selectors } : null;
    }).filter(Boolean);
  rules.pauseSeconds = Math.max(0, Math.min(120, parseInt(document.getElementById("pauseSeconds").value, 10) || 20));
  rules.defaultDailyMinutes = Math.max(1, parseInt(document.getElementById("defaultDailyMinutes").value, 10) || 30);
  chrome.runtime.sendMessage({ type: "setRules", rules }, () => {
    const el = document.getElementById("saved");
    el.textContent = "Saved and syncing";
    setTimeout(() => el.textContent = "", 2000);
  });
});
