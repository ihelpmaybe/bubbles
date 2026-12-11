/* News strip — Pulse Paperboy first (local /api/paperboy-news), else empty. */
(function (global) {
  const CACHE_MS = 5 * 60 * 1000;
  let cache = null;
  let inflight = null;

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  async function fetchPaperboy() {
    const res = await fetch("/api/paperboy-news");
    if (!res.ok) return [];
    const data = await res.json();
    if (!data || !data.ok || !Array.isArray(data.items)) return [];
    return data.items.filter(function (n) {
      return n && n.title && n.url;
    });
  }

  async function load(force) {
    if (!force && cache && Date.now() - cache.at < CACHE_MS) return cache.items;
    if (inflight) return inflight;
    inflight = fetchPaperboy()
      .then(function (items) {
        cache = { at: Date.now(), items: items.slice(0, 20) };
        inflight = null;
        return cache.items;
      })
      .catch(function () {
        inflight = null;
        return (cache && cache.items) || [];
      });
    return inflight;
  }

  function itemHtml(n) {
    const hot = /pulsechain|pulse\b|plsx|\bhex\b|richard heart/i.test(n.title)
      ? " is-hot"
      : "";
    return (
      '<a class="news-item' +
      hot +
      '" href="' +
      esc(n.url) +
      '" target="_blank" rel="noopener noreferrer" title="' +
      esc(n.title) +
      '"><span class="news-src">' +
      esc(n.source || "Pulse Paperboy") +
      '</span><span class="news-title">' +
      esc(n.title) +
      "</span></a>"
    );
  }

  function tuneSpeed(el) {
    const track = el.querySelector(".news-track");
    if (!track) return;
    // Half the track = one sequence. Target ~42px/s so long headlines stay readable.
    const w = Math.max(track.scrollWidth, 1);
    const half = w / 2;
    const pxPerSec = 42;
    const secs = Math.max(80, Math.round(half / pxPerSec));
    el.style.setProperty("--news-secs", secs + "s");
  }

  function paint(el, items) {
    if (!el) return;
    if (!items || !items.length) {
      el.hidden = true;
      el.innerHTML = "";
      return;
    }
    el.hidden = false;
    const seq = items.map(itemHtml).join("");
    // Duplicate sequence so the marquee loops without a gap
    el.innerHTML =
      '<div class="news-track">' +
      '<div class="news-seq">' +
      seq +
      "</div>" +
      '<div class="news-seq" aria-hidden="true">' +
      seq +
      "</div>" +
      "</div>";
    // Fallback before layout; then measure real width
    const fallback = Math.max(90, items.length * 10 + 40);
    el.style.setProperty("--news-secs", fallback + "s");
    requestAnimationFrame(function () {
      tuneSpeed(el);
    });
  }

  global.BubblesNews = { load: load, paint: paint };
})(window);
