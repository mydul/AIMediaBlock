(async () => {
  const site = window.AIBLOCK_SITE;
  const DEFAULTS = { enabled: true, mode: "blur", tags: true, sites: {}, blocked: [], notAI: [],
    blockedAccounts: [], trustedAccounts: [], known: [] };
  let cfg = await chrome.storage.local.get(DEFAULTS);

  // Disclosure labels that platforms put next to AI posts (English and German)
  const LABEL = /^(made with ai|ai[- ]generated|ai info|ai content|ai-generated page|imagined with ai|altered or synthetic content|creator labeled as ai-generated|contains ai-generated media|ki[- ]infos?|ki[- ]inhalte?|mit ki (erstellt|generiert)|ki[- ]generiert|.*als ki[- ]generiert gekennzeichnet)$/i;
  // Hashtags and phrases creators put in their own captions
  const TAG = /#(aigenerated|aiart|aiartwork|aivideo|aivideos|aiimage|aifilm|midjourney|sora2|soraai|veo3|klingai|stablediffusion)\b|\bmade with (sora|veo|midjourney|kling)\b/i;
  const STOP = "[role=feed], [role=main], body";

  const files = new Map();      // url -> reason from the file itself (null = none)
  const revealed = new Set();   // items the user double-clicked
  const random = new WeakMap(); // stable key for media with no URL or post id

  // After the extension is reloaded or updated, the old copy of this script stays in
  // open tabs but can no longer reach the extension. It must shut itself down quietly.
  const life = new AbortController();
  let observer, bannerTimer, timer;
  function alive() {
    if (life.signal.aborted) return false;
    if (chrome.runtime?.id) return true;
    life.abort();
    observer?.disconnect();
    clearInterval(bannerTimer);
    clearTimeout(timer);
    document.querySelectorAll("[data-aiblock]").forEach(unblock);
    document.querySelectorAll(".aiblock-banner").forEach(b => b.remove());
    return false;
  }
  const send = msg => alive() ? chrome.runtime.sendMessage(msg).catch(() => null) : Promise.resolve(null);
  const save = data => { if (alive()) chrome.storage.local.set(data).catch(() => {}); };
  const listen = (on, type, fn) => on.addEventListener(type, e => { if (alive()) fn(e); }, { capture: true, signal: life.signal });

  const urlOf = el => {
    const u = el.tagName === "IMG" ? el.currentSrc || el.src : el.poster || el.currentSrc || el.src || el.querySelector("source")?.src;
    return u && !u.startsWith("blob:") ? u : null;
  };
  const sized = (el, w, h) => { const r = el.getBoundingClientRect(); return r.width >= w && r.height >= h; };
  const inside = (node, sel) => node.closest(sel) !== null;

  function checkFile(url) {
    if (files.has(url)) return;
    files.set(url, null);
    send({ type: "check", url }).then(r => {
      if (r) { files.set(url, r); schedule(); }
    });
  }

  const isLabel = (text, extra) => (text || "").split(/[·•]/).some(p => LABEL.test(p.trim()) || extra?.test(p.trim()));

  // Which photos and videos do the site's AI labels belong to?
  function labelled(page) {
    const out = new Set();
    for (const node of document.querySelectorAll("span, a, div, yt-formatted-string, [aria-label]")) {
      const text = node.textContent;
      const inPage = page?.labelArea?.contains(node);
      const short = inPage ? page.shortLabel : null;
      const hit = (text.length < 70 && isLabel(text, short)) || isLabel(node.getAttribute("aria-label"));
      if (!hit || inside(node, site.comments) || inside(node, ".aiblock-banner, nav, [contenteditable=true]")) continue;
      if (page?.info?.contains(node) && !node.closest(site.card)) { page.media.forEach(m => out.add(m)); continue; }
      if (node.closest("ytd-watch-flexy, ytd-shorts")) continue; // never spill onto recommendations
      for (let el = node; el && !el.matches(STOP); el = el.parentElement) {
        const media = [...el.querySelectorAll("img, video")].filter(m => sized(m, 150, 100));
        if (media.length) { media.forEach(m => out.add(m)); break; }
        if (el.matches(site.card)) break;
      }
    }
    return out;
  }

  function hasTag(root, title) {
    if (!cfg.tags) return false;
    if (TAG.test(title || "")) return true;
    return [...(root?.querySelectorAll("a") || [])].some(a =>
      a.textContent.length < 40 && TAG.test(a.textContent) && !inside(a, site.comments));
  }

  // Post id, account and caption of the item an element belongs to
  function context(el, page) {
    if (page?.media.includes(el)) return { id: page.id, author: page.author, root: page.info, title: page.title };
    const card = el.closest(site.card);
    if (!card) return {};
    return { id: site.id(card), author: site.author(card), root: card, title: site.title?.(card) };
  }

  const account = a => a ? `${site.name}:${a}` : null;
  const postId = id => id ? `${site.name}:${id}` : null;

  function keyOf(el, ctx) {
    const known = postId(ctx.id) || urlOf(el);
    if (known) return known;
    const src = el.currentSrc || el.src;
    if (random.get(el)?.src !== src) random.set(el, { src, key: crypto.randomUUID() });
    return random.get(el).key;
  }

  function block(el, reason, key) {
    if (el.dataset.aiKey !== key) {
      el.dataset.aiKey = key;
      send({ type: "count", key, video: el.tagName === "VIDEO" });
    }
    el.dataset.aiblock = cfg.mode;
    el.title = `Blocked: ${reason}. Double-click to show.`;
    if (el.tagName === "VIDEO") {
      el.dataset.aiMuted ??= String(el.muted);
      el.muted = true;
      el.pause();
    }
  }

  function unblock(el) {
    if (!el.dataset.aiblock) return;
    delete el.dataset.aiblock;
    delete el.dataset.aiKey;
    el.removeAttribute("title");
    if (el.dataset.aiMuted) { el.muted = el.dataset.aiMuted === "true"; delete el.dataset.aiMuted; }
  }

  // Decide the state of every photo and video from scratch, so reused elements
  // (infinite scroll, next Short) never keep an old verdict.
  function scan() {
    if (!alive()) return;
    const active = cfg.enabled && cfg.sites[site.name] !== false;
    if (!active) { document.querySelectorAll("[data-aiblock]").forEach(unblock); return syncBanners(); }
    const page = site.page();
    const labels = labelled(page);
    const learned = [];
    for (const el of document.querySelectorAll("img, video")) {
      const url = urlOf(el);
      if (url && (el.tagName === "VIDEO" || sized(el, 100, 60))) checkFile(url);
      const ctx = context(el, page);
      const key = keyOf(el, ctx);
      const id = postId(ctx.id), who = account(ctx.author);
      const big = el.tagName === "VIDEO" || sized(el, 100, 60);
      let reason = null;
      if (cfg.blocked.includes(url) || cfg.blocked.includes(id)) reason = "Blocked by you";
      else if (revealed.has(key) || cfg.notAI.includes(key) || cfg.trustedAccounts.includes(who)) reason = null;
      else if (labels.has(el)) { reason = "Labelled as AI by this site"; if (id) learned.push(id); }
      else if (url && files.get(url)) reason = files.get(url);
      else if (big && cfg.blockedAccounts.includes(who)) reason = "Account you blocked";
      else if (big && cfg.known.includes(id)) reason = "You saw this labelled as AI before";
      else if (big && ctx.root && ctx.root !== document.body && hasTag(ctx.root, ctx.title)) reason = "Creator's caption says AI";
      reason ? block(el, reason, key) : unblock(el);
    }
    // Remember labelled posts, so their thumbnails are flagged elsewhere too
    const fresh = [...new Set(learned)].filter(id => !cfg.known.includes(id));
    if (fresh.length) {
      cfg.known = [...cfg.known, ...fresh].slice(-3000);
      save({ known: cfg.known });
    }
    syncBanners();
  }

  // Warning banners laid over blocked media
  const banners = new Map();
  function syncBanners() {
    if (!alive()) return;
    for (const el of document.querySelectorAll("[data-aiblock]")) {
      if (banners.has(el)) continue;
      const b = document.createElement("div");
      b.className = "aiblock-banner";
      for (const [tag, text] of [["strong", "⚠️ This is AI Generated"], ["small", "Double-click to show"]]) {
        b.appendChild(document.createElement(tag)).textContent = text;
      }
      banners.set(el, b);
    }
    for (const [el, b] of banners) {
      if (!el.isConnected || !el.dataset.aiblock) { b.remove(); banners.delete(el); continue; }
      if (b.previousSibling !== el) el.after(b);
      b.style.left = b.style.top = "0px";
      const m = el.getBoundingClientRect(), r = b.getBoundingClientRect();
      Object.assign(b.style, { left: `${m.left - r.left}px`, top: `${m.top - r.top}px`, width: `${m.width}px`, height: `${m.height}px` });
      b.classList.toggle("aiblock-small", m.width < 240 || m.height < 160);
    }
  }

  function schedule() { if (alive()) timer ??= setTimeout(() => { timer = null; scan(); }, 400); }
  (observer = new MutationObserver(schedule)).observe(document.documentElement,
    { childList: true, subtree: true, attributes: true, attributeFilter: ["src", "srcset", "poster", "is-active", "href"] });
  listen(document, "load", schedule);
  listen(document, "play", e => { e.target.dataset?.aiblock ? e.target.pause() : schedule(); });
  bannerTimer = setInterval(syncBanners, 300);

  // The blocked item under the pointer, unless a real button or a dialog is on top of it
  function blockedAt(e) {
    const el = document.elementsFromPoint(e.clientX, e.clientY).find(n => n.dataset?.aiblock);
    if (!el) return null;
    let box = el;
    for (let i = 0; i < 6 && box.parentElement && !box.contains(e.target); i++) box = box.parentElement;
    if (!box.contains(e.target)) return null;
    const button = e.target.closest("button, [role=button]");
    return button && button.getBoundingClientRect().width < el.getBoundingClientRect().width / 2 ? null : el;
  }

  // Single clicks are swallowed so the site does not open the item; double-click reveals
  listen(window, "click", e => {
    if (!blockedAt(e)) return;
    e.preventDefault(); e.stopImmediatePropagation();
  });
  listen(window, "dblclick", e => {
    const el = blockedAt(e);
    if (!el) return;
    e.preventDefault(); e.stopImmediatePropagation();
    revealed.add(el.dataset.aiKey);
    unblock(el);
    getSelection()?.removeAllRanges();
    scan();
  });

  // Right-click menu. Sites often cover media with overlays, so look under the pointer.
  let target = null;
  listen(window, "contextmenu", e => {
    target = document.elementsFromPoint(e.clientX, e.clientY).find(n => n.matches("img, video")) || null;
  });

  const add = (list, value) => [...new Set([...list, value])];
  const drop = (list, ...values) => list.filter(v => !values.includes(v));

  chrome.runtime.onMessage.addListener(msg => {
    if (msg.type !== "menu" || !target) return;
    const ctx = context(target, site.page());
    const url = urlOf(target), id = postId(ctx.id), who = account(ctx.author), key = keyOf(target, ctx);
    const item = id || url;
    let change = null;
    if (msg.action === "block" && item) {
      revealed.delete(key);
      change = { blocked: add(cfg.blocked, item), notAI: drop(cfg.notAI, key) };
    } else if (msg.action === "notai") {
      change = { notAI: add(cfg.notAI, key), blocked: drop(cfg.blocked, url, id), known: drop(cfg.known, id) };
    } else if (msg.action === "blockAccount" && who) {
      change = { blockedAccounts: add(cfg.blockedAccounts, who), trustedAccounts: drop(cfg.trustedAccounts, who) };
    } else if (msg.action === "trustAccount" && who) {
      change = { trustedAccounts: add(cfg.trustedAccounts, who), blockedAccounts: drop(cfg.blockedAccounts, who) };
    }
    if (change) save(change);
    else alert("AI Block could not find the post or account for this item.");
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    for (const [k, v] of Object.entries(changes)) cfg[k] = v.newValue ?? DEFAULTS[k];
    scan();
  });

  scan();
})();
