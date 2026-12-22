import { checkUrl, checkBytes } from "./detect.js";

const LIMIT = 768 * 1024; // read at most this much of each file
const cache = new Map();

async function readStart(url) {
  const res = await fetch(url, { credentials: "omit", cache: "force-cache", headers: { Range: `bytes=0-${LIMIT - 1}` } });
  if (!res.ok || !res.body) return new Uint8Array();
  const reader = res.body.getReader();
  const out = new Uint8Array(LIMIT);
  let size = 0;
  while (size < LIMIT) {
    const { done, value } = await reader.read();
    if (done) break;
    const part = value.subarray(0, LIMIT - size);
    out.set(part, size);
    size += part.length;
  }
  reader.cancel().catch(() => {});
  return out.subarray(0, size);
}

function check(url) {
  if (!cache.has(url)) {
    if (cache.size > 2000) cache.clear();
    cache.set(url, (async () =>
      checkUrl(url) || (/^(https?|data):/.test(url) ? checkBytes(await readStart(url)) : null)
    )().catch(() => { cache.delete(url); return null; }));
  }
  return cache.get(url);
}

// Session storage is emptied when the browser closes, so the counter restarts
let queue = Promise.resolve();
async function count(key, video) {
  const { keys = [], images = 0, videos = 0 } = await chrome.storage.session.get(["keys", "images", "videos"]);
  const data = new TextEncoder().encode(key);
  const hash = [...new Uint8Array(await crypto.subtle.digest("SHA-1", data)).slice(0, 8)].join(".");
  if (keys.includes(hash)) return;
  const next = { keys: [...keys, hash], images: images + !video, videos: videos + !!video };
  await chrome.storage.session.set(next);
  await chrome.action.setBadgeBackgroundColor({ color: "#111827" });
  await chrome.action.setBadgeText({ text: String(next.images + next.videos) });
}

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg.type === "count") { queue = queue.then(() => count(msg.key, msg.video)).catch(() => {}); return; }
  if (msg.type === "check") { check(msg.url).then(reply); return true; }
});

const MENU = { block: "Block this as AI", notai: "This is not AI", blockAccount: "Always block this account", trustAccount: "Always trust this account" };
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    for (const [id, title] of Object.entries(MENU)) chrome.contextMenus.create({ id, title, contexts: ["all"] });
  });
});
chrome.contextMenus.onClicked.addListener((info, tab) => {
  chrome.tabs.sendMessage(tab.id, { type: "menu", action: info.menuItemId }, { frameId: info.frameId }).catch(() => {});
});
