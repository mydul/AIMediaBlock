const $ = id => document.getElementById(id);
$("version").textContent = "v" + chrome.runtime.getManifest().version;

async function render() {
  const cfg = await chrome.storage.local.get({ enabled: true, mode: "blur", tags: true, sites: {}, blockedAccounts: [], trustedAccounts: [] });
  $("enabled").checked = cfg.enabled;
  $("status").textContent = cfg.enabled ? "On: blocking AI media" : "Off: nothing is blocked";
  $("mode").value = cfg.mode;
  $("tags").checked = cfg.tags;
  for (const box of document.querySelectorAll("[data-site]")) box.checked = cfg.sites[box.dataset.site] !== false;

  const list = $("accounts");
  list.querySelectorAll(".account").forEach(n => n.remove());
  for (const [field, word] of [["blockedAccounts", "Blocked"], ["trustedAccounts", "Trusted"]]) {
    for (const name of cfg[field]) {
      const row = list.appendChild(document.createElement("div"));
      row.className = "account";
      row.appendChild(document.createElement("span")).textContent = `${word}: ${name.replace(":", " · ")}`;
      const x = row.appendChild(document.createElement("button"));
      x.textContent = "Remove";
      x.onclick = () => chrome.storage.local.set({ [field]: cfg[field].filter(n => n !== name) });
    }
  }
  list.hidden = !list.querySelector(".account");
}

$("enabled").onchange = e => chrome.storage.local.set({ enabled: e.target.checked });
$("mode").onchange = e => chrome.storage.local.set({ mode: e.target.value });
$("tags").onchange = e => chrome.storage.local.set({ tags: e.target.checked });
for (const box of document.querySelectorAll("[data-site]")) box.onchange = async () => {
  const { sites = {} } = await chrome.storage.local.get("sites");
  chrome.storage.local.set({ sites: { ...sites, [box.dataset.site]: box.checked } });
};
$("clear").onclick = async () => {
  await chrome.storage.local.set({ blocked: [], notAI: [], known: [] });
  $("clear").textContent = "Reset done";
};

async function showCounts() {
  const { images = 0, videos = 0 } = await chrome.storage.session.get(["images", "videos"]);
  $("images").textContent = images;
  $("videos").textContent = videos;
  $("total").textContent = images + videos;
}
render();
showCounts();
chrome.storage.local.onChanged.addListener(render);
chrome.storage.session.onChanged.addListener(showCounts);

const SITE = "https://www.mydul.me/AIMediaBlock/";
for (const a of document.querySelectorAll("[data-page]")) {
  a.href = SITE + a.dataset.page;
  a.target = "_blank";
  a.rel = "noopener";
}
$("info").onclick = () => {
  const open = $("about").hidden;
  $("about").hidden = !open;
  document.querySelector("main").hidden = open;
  $("info").setAttribute("aria-expanded", open);
};
