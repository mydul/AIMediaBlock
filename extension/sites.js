// Everything that is specific to one platform lives here. When a site changes its
// layout, this is the file to update.
const pick = (root, sel) => root?.querySelector(sel);
const idFrom = (href, re) => { const m = (href || "").match(re); return m ? m[1] : null; };
const linkId = (root, sel, re) => idFrom(pick(root, sel)?.href, re);
const handle = a => a ? (a.getAttribute("href") || "").replace(/^https?:\/\/[^/]+/, "").split("?")[0].replace(/^\/|\/$/g, "") || null : null;
const largestVideo = root => [...(root?.querySelectorAll("video") || [])]
  .sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0];

const YT_ID = /(?:[?&]v=|\/shorts\/)([\w-]{11})/;

window.AIBLOCK_SITE = (() => {
  const host = location.hostname;
  const is = d => host === d || host.endsWith("." + d);

  if (is("youtube.com")) return {
    name: "youtube",
    card: "ytd-rich-item-renderer, ytd-video-renderer, ytd-grid-video-renderer, ytd-compact-video-renderer, yt-lockup-view-model, ytm-shorts-lockup-view-model",
    comments: "ytd-comments",
    id: c => linkId(c, 'a[href*="watch?v="], a[href^="/shorts/"]', YT_ID),
    author: c => handle(pick(c, 'a[href^="/@"], a[href^="/channel/"]')),
    title: c => pick(c, "#video-title, h3")?.textContent,
    // The open video (watch page or Short)
    page() {
      const shorts = location.pathname.startsWith("/shorts/");
      if (!shorts && location.pathname !== "/watch") return null;
      const root = shorts
        ? pick(document, "ytd-reel-video-renderer[is-active]") || pick(document, "ytd-shorts")
        : pick(document, "ytd-watch-flexy");
      const info = shorts ? root : pick(root, "ytd-watch-metadata");
      const video = pick(document, shorts ? "#shorts-player video, ytd-shorts video" : "#movie_player video");
      return {
        media: video ? [video] : [],
        id: idFrom(location.href, YT_ID),
        author: handle(pick(info, 'ytd-channel-name a, a[href^="/@"]')),
        title: pick(info, "h1, h2")?.textContent,
        info,
        // YouTube's current label is just the word "AI" under the player or on the Short
        labelArea: info, shortLabel: /^AI$/
      };
    }
  };

  if (is("tiktok.com")) return {
    name: "tiktok",
    card: "article, [data-e2e=recommend-list-item-container], [data-e2e=user-post-item], [data-e2e=search_top-item], [data-e2e=search_video-item]",
    comments: "[data-e2e^=comment]",
    id: c => linkId(c, 'a[href*="/video/"], a[href*="/photo/"]', /\/(?:video|photo)\/(\d+)/),
    author: c => handle(pick(c, 'a[href^="/@"]'))?.split("/")[0],
    page() {
      const id = idFrom(location.pathname, /\/(?:video|photo)\/(\d+)/);
      if (!id) return null;
      const video = largestVideo(document);
      return { media: video ? [video] : [], id, author: location.pathname.split("/")[1], info: document.body };
    }
  };

  if (is("instagram.com")) return {
    name: "instagram",
    card: "article",
    comments: "ul ul",
    id: c => linkId(c, 'a[href*="/p/"], a[href*="/reel/"]', /\/(?:p|reel)\/([\w-]+)/),
    author: c => handle(pick(c, 'header a[href^="/"]'))?.split("/")[0],
    page: () => null
  };

  if (is("facebook.com")) return {
    name: "facebook",
    card: "[aria-posinset]",
    comments: "[role=article][aria-label^=Comment], [role=article][aria-label^=Kommentar]",
    id: c => linkId(c, 'a[href*="/posts/"], a[href*="/videos/"], a[href*="/reel/"], a[href*="fbid="]',
      /(?:posts\/|videos\/|reel\/|fbid=)([\w]+)/),
    author: c => handle(pick(c, "h2 a, h3 a, h4 a")),
    page: () => null
  };

  return { name: "other", card: "article, figure", comments: "#comments", id: () => null, author: () => null, page: () => null };
})();
