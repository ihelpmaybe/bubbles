/* Shared formatters for Bubbles */
(function (global) {
  function money(n) {
    const v = Number(n);
    if (!Number.isFinite(v) || v <= 0) return "—";
    const abs = Math.abs(v);
    if (abs >= 1e9) return "$" + (v / 1e9).toFixed(2) + "B";
    if (abs >= 1e6) return "$" + (v / 1e6).toFixed(2) + "M";
    if (abs >= 1e3) return "$" + (v / 1e3).toFixed(1) + "K";
    return "$" + v.toFixed(0);
  }

  function compact(n) {
    const v = Number(n);
    if (!Number.isFinite(v)) return "—";
    if (v >= 1e6) return (v / 1e6).toFixed(1) + "M";
    if (v >= 1e3) return (v / 1e3).toFixed(1) + "K";
    return String(Math.round(v));
  }

  function pct(n, digits) {
    const v = Number(n);
    if (!Number.isFinite(v)) return "—";
    const d = digits == null ? 1 : digits;
    const sign = v > 0 ? "+" : "";
    return sign + v.toFixed(d) + "%";
  }

  function ago(sec) {
    const t = Number(sec);
    if (!Number.isFinite(t) || t <= 0) return "";
    const s = Math.floor(Date.now() / 1000) - (t > 1e12 ? Math.floor(t / 1000) : t);
    if (s < 60) return "just now";
    if (s < 3600) return Math.floor(s / 60) + "m ago";
    if (s < 86400) return Math.floor(s / 3600) + "h ago";
    const d = Math.floor(s / 86400);
    return d === 1 ? "1 day ago" : d + " days ago";
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  global.BubblesFormat = { money: money, compact: compact, pct: pct, ago: ago, esc: esc };
})(window);
