const params = new URLSearchParams(location.search);
const targetUrl = params.get("url") || "https://www.google.com";
const domain = params.get("domain") || "";
const mode = params.get("mode") || "pause";

document.getElementById("domain").textContent = domain;

const countEl = document.getElementById("count");
const breathEl = document.getElementById("breath");
const subEl = document.getElementById("sub");
const goBtn = document.getElementById("goBtn");
const circle = document.getElementById("circle");

document.getElementById("leaveBtn").addEventListener("click", async () => {
  const tab = await chrome.tabs.getCurrent();
  if (tab) chrome.tabs.remove(tab.id);
  else location.href = "about:blank";
});

chrome.runtime.sendMessage({ type: "getState" }, (state) => {
  const usedMin = Math.round(((state && state.today[domain]) || 0) / 60);
  if (mode === "blocked") {
    document.getElementById("headline").firstChild.textContent = "Not right now. ";
    subEl.textContent = state && state.rules.focusUntil && state.rules.focusUntil > Date.now()
      ? "A focus session is running. This site stays closed until it ends."
      : "You have used your daily budget for this site (" + usedMin + " min). It reopens tomorrow.";
    countEl.textContent = "x";
    breathEl.textContent = "Let it pass";
    goBtn.style.display = "none";
    circle.classList.add("blocked");
    return;
  }
  subEl.textContent = "Used today: " + usedMin + " min. Still want to open it?";
  let left = (state && state.rules.pauseSeconds) || 20;
  countEl.textContent = left;
  const phases = ["Breathe in", "Hold", "Breathe out", "Hold"];
  let tick = 0;
  const timer = setInterval(() => {
    left -= 1;
    tick += 1;
    breathEl.textContent = phases[Math.floor(tick / 4) % 4];
    if (left <= 0) {
      clearInterval(timer);
      countEl.textContent = "ok";
      breathEl.textContent = "Your call now";
      goBtn.disabled = false;
      goBtn.textContent = "Continue to " + domain;
    } else {
      countEl.textContent = left;
    }
  }, 1000);
});

goBtn.addEventListener("click", async () => {
  const tab = await chrome.tabs.getCurrent();
  chrome.runtime.sendMessage(
    { type: "allowAndGo", tabId: tab ? tab.id : -1, domain },
    () => { location.replace(targetUrl); }
  );
});
