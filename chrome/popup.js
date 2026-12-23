let rules = null;

function fmt(sec) {
  const m = Math.round(sec / 60);
  return m >= 60 ? Math.floor(m / 60) + "h " + (m % 60) + "m" : m + " min";
}

function render(state) {
  rules = state.rules;
  document.getElementById("enabledToggle").checked = rules.enabled;

  const list = document.getElementById("usageList");
  list.innerHTML = "";
  let any = false;
  for (const site of rules.sites) {
    const used = state.today[site.domain] || 0;
    const budget = (site.dailyMinutes == null ? rules.defaultDailyMinutes : site.dailyMinutes) * 60;
    const row = document.createElement("div");
    row.className = "usage-row";
    row.innerHTML = "<span></span><span class='bar'><i></i></span><span class='mins'></span>";
    row.children[0].textContent = site.domain;
    row.querySelector("i").style.width = Math.min(100, budget ? (used / budget) * 100 : 0) + "%";
    row.querySelector(".mins").textContent = fmt(used) + " / " + fmt(budget);
    list.appendChild(row);
    any = true;
  }
  if (!any) list.textContent = "No sites on your list yet.";

  const status = document.getElementById("focusStatus");
  const endBtn = document.getElementById("endFocus");
  if (rules.focusUntil && rules.focusUntil > Date.now()) {
    const mins = Math.ceil((rules.focusUntil - Date.now()) / 60000);
    status.textContent = "Training Wheels: " + mins + " min left. Listed sites are hard blocked.";
    endBtn.style.display = "";
  } else {
    status.textContent = "No Training Wheels session running";
    endBtn.style.display = "none";
  }
}

function refresh() {
  chrome.runtime.sendMessage({ type: "getState" }, render);
}

document.getElementById("enabledToggle").addEventListener("change", (e) => {
  rules.enabled = e.target.checked;
  chrome.runtime.sendMessage({ type: "setRules", rules }, refresh);
});

document.querySelectorAll("[data-focus]").forEach(btn => {
  btn.addEventListener("click", () => {
    rules.focusUntil = Date.now() + Number(btn.dataset.focus) * 60000;
    chrome.runtime.sendMessage({ type: "setRules", rules }, refresh);
  });
});

document.getElementById("endFocus").addEventListener("click", () => {
  rules.focusUntil = null;
  chrome.runtime.sendMessage({ type: "setRules", rules }, refresh);
});

document.getElementById("openOptions").addEventListener("click", () => chrome.runtime.openOptionsPage());

document.getElementById("addCurrent").addEventListener("click", async () => {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tabs[0] || !tabs[0].url) return;
  const host = new URL(tabs[0].url).hostname.replace(/^www\./, "");
  if (host && !rules.sites.some(s => s.domain === host)) {
    rules.sites.push({ id: host, domain: host, dailyMinutes: null });
    chrome.runtime.sendMessage({ type: "setRules", rules }, refresh);
  }
});

chrome.storage.local.get("updateInfo", ({ updateInfo }) => {
  if (updateInfo && updateInfo.available) {
    const banner = document.getElementById("updateBanner");
    banner.style.display = "";
    banner.innerHTML = "Update available: v<span></span>. <a href='#'>Get it</a>";
    banner.querySelector("span").textContent = updateInfo.latest;
    banner.querySelector("a").addEventListener("click", () => {
      chrome.tabs.create({ url: updateInfo.releaseUrl || "https://github.com/benjaminknkirk/focusmirror/releases" });
    });
  }
});

refresh();
