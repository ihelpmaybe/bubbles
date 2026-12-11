/* Creator channels — PulseChain / HEX streamers only (not BTC/ETH/Solana warehouse). */
(function (global) {
  const SIZE_OPTIONS = [
    { value: "subs", label: "Subscribers" },
    { value: "liveBoost", label: "Live priority" },
  ];

  const COLOR_OPTIONS = [
    { value: "live", label: "Live state" },
  ];

  const FILTER_OPTIONS = [
    { value: "all", label: "All" },
    { value: "youtube", label: "YouTube" },
    { value: "twitch", label: "Twitch" },
    { value: "live", label: "Live now" },
    { value: "upcoming", label: "Upcoming" },
  ];

  const PULSE_NET = /pulse\s*chain|pulsechain|pulseex|pulsex|hex\s*chain|\bhex\b|hedron|ehex|phiat/i;
  const PULSE_TITLE = /pulse|hex|hedron|richard\s*heart|hexadian|hexican|hexologist|pulsex|ehex|phiat|hexagon/i;

  function isPulseCreator(c) {
    const nets = (c.networks || []).join(" ");
    const title = c.title || "";
    if (PULSE_NET.test(nets) || PULSE_TITLE.test(title)) return true;
    return (c.networks || []).some(function (n) {
      const s = String(n || "").toLowerCase();
      return s.indexOf("pulse") >= 0 || s === "hex" || s === "hex chain";
    });
  }

  function ts(v) {
    if (typeof v === "number" && Number.isFinite(v)) return v > 1e12 ? Math.floor(v / 1000) : v;
    if (v == null || v === "") return 0;
    const n = Number(v);
    if (Number.isFinite(n) && n > 1e9) return n > 1e12 ? Math.floor(n / 1000) : n;
    const d = Date.parse(String(v));
    return Number.isFinite(d) ? Math.floor(d / 1000) : 0;
  }

  function hrefFor(c) {
    if (c.platform === "twitch" && c.twitch_login) {
      return "https://www.twitch.tv/" + encodeURIComponent(c.twitch_login);
    }
    if ((c.is_livestream === "live" || c.is_livestream === "upcoming") && c.livestream_video_id) {
      return "https://www.youtube.com/watch?v=" + encodeURIComponent(c.livestream_video_id);
    }
    if (c.latest_video_id) {
      return "https://www.youtube.com/watch?v=" + encodeURIComponent(c.latest_video_id);
    }
    return "https://www.youtube.com/channel/" + encodeURIComponent(c.channel_id);
  }

  // channels.json is a scrape snapshot — never invent live/soon; only trust sane timestamps
  function liveState(c, scrapedAtSec) {
    const now = Math.floor(Date.now() / 1000);
    const start = Number(c.livestream_start_time) || 0;
    const scrapeAge = scrapedAtSec > 0 ? now - scrapedAtSec : 86400 * 30;
    const scrapeFresh = scrapeAge >= 0 && scrapeAge <= 3 * 3600; // 3h window

    if (c.is_livestream === "upcoming") {
      // Year-2000 placeholders (946684800) and past schedules are NOT soon
      const sane = start > 1600000000;
      const inFuture = start > now;
      const withinTwoWeeks = start - now < 14 * 86400;
      if (sane && inFuture && withinTwoWeeks) {
        return { live: false, upcoming: true };
      }
      return { live: false, upcoming: false };
    }

    if (c.is_livestream === "live") {
      // Stale scrape → don't claim "LIVE NOW" (lies on the face)
      if (!scrapeFresh) return { live: false, upcoming: false };
      // If schedule start is days in the past with no fresh scrape, drop it
      if (start > 1600000000 && now - start > 18 * 3600) {
        return { live: false, upcoming: false };
      }
      return { live: true, upcoming: false };
    }

    return { live: false, upcoming: false };
  }

  function toRow(c, scrapedAtSec) {
    const state = liveState(c, scrapedAtSec);
    return {
      id: String(c.channel_id),
      kind: "creator",
      shape: "hex",
      label: c.title || "Channel",
      name: c.title || "Channel",
      imageUrl: c.avatar_url || c.profile_image_url || "",
      href: hrefFor(c),
      subscribers: Number(c.subscriberCount) || 0,
      live: state.live,
      upcoming: state.upcoming,
      platform: c.platform || "youtube",
      livestream_start_time: Number(c.livestream_start_time) || 0,
      livestream_video_title: c.livestream_video_title || "",
      latest_video_title: c.latest_video_title || "",
      latest_video_published_date: c.latest_video_published_date,
      pin: state.live,
      raw: c,
    };
  }

  async function load() {
    const res = await fetch("data/channels.json");
    if (!res.ok) throw new Error("channels missing");
    const list = await res.json();
    if (!Array.isArray(list)) throw new Error("bad channels");

    let scrapedAtSec = 0;
    const lm = res.headers.get("Last-Modified");
    if (lm) {
      const t = Date.parse(lm);
      if (Number.isFinite(t)) scrapedAtSec = Math.floor(t / 1000);
    }
    // Optional sidecar from the scrape pipeline
    try {
      const metaRes = await fetch("data/channels-meta.json");
      if (metaRes.ok) {
        const meta = await metaRes.json();
        const t = Date.parse(meta.scrapedAt || meta.fetchedAt || "");
        if (Number.isFinite(t)) scrapedAtSec = Math.floor(t / 1000);
      }
    } catch (_) { /* optional */ }

    const rows = list.filter(isPulseCreator).map(function (c) {
      return toRow(c, scrapedAtSec);
    });
    rows.sort(function (a, b) {
      if (a.live !== b.live) return a.live ? -1 : 1;
      if (a.upcoming !== b.upcoming) return a.upcoming ? -1 : 1;
      return b.subscribers - a.subscribers;
    });

    const liveN = rows.filter(function (r) { return r.live; }).length;
    const soonN = rows.filter(function (r) { return r.upcoming; }).length;
    const scrapeAgeH =
      scrapedAtSec > 0 ? Math.round((Date.now() / 1000 - scrapedAtSec) / 3600) : null;

    return {
      mode: "creators",
      rows: rows,
      sizeOptions: SIZE_OPTIONS,
      colorOptions: COLOR_OPTIONS,
      filterOptions: FILTER_OPTIONS,
      windowOptions: [],
      defaults: { size: "liveBoost", color: "live", window: "h24", filter: "all" },
      fetchedAt: Date.now(),
      scrapedAt: scrapedAtSec ? scrapedAtSec * 1000 : null,
      liveCount: liveN,
      soonCount: soonN,
      scrapeAgeH: scrapeAgeH,
    };
  }

  function sizeValue(row, metric) {
    if (metric === "liveBoost") {
      if (row.live) return 1e12;
      if (row.upcoming) return 5e11;
      return row.subscribers;
    }
    return Math.max(0, row.subscribers || 0);
  }

  function colorValue(row) {
    if (row.live) return 1;
    if (row.upcoming) return 0.5;
    return 0;
  }

  function filterRows(rows, filter) {
    if (filter === "youtube") return rows.filter(function (r) { return r.platform !== "twitch"; });
    if (filter === "twitch") return rows.filter(function (r) { return r.platform === "twitch"; });
    if (filter === "live") return rows.filter(function (r) { return r.live; });
    if (filter === "upcoming") return rows.filter(function (r) { return r.upcoming; });
    return rows.slice();
  }

  function searchMatch(row, q) {
    const n = q.toLowerCase();
    return (
      (row.name || "").toLowerCase().includes(n) ||
      (row.livestream_video_title || "").toLowerCase().includes(n) ||
      (row.latest_video_title || "").toLowerCase().includes(n)
    );
  }

  function hoverText(row) {
    const F = global.BubblesFormat;
    const subs = F.compact(row.subscribers) + " subs";
    if (row.live) {
      return row.name + " · LIVE · " + (row.livestream_video_title || "Live") + " · " + subs;
    }
    if (row.upcoming) {
      return row.name + " · upcoming · " + (row.livestream_video_title || "") + " · " + subs;
    }
    const when = F.ago(ts(row.latest_video_published_date));
    return row.name + " · " + subs + (when ? " · " + when : "");
  }

  function inspect(row) {
    const F = global.BubblesFormat;
    const state = row.live ? "LIVE NOW" : row.upcoming ? "Upcoming" : "Offline";
    const stats = [
      { k: "State", v: state, cls: row.live ? "up" : "" },
      { k: "Platform", v: row.platform === "twitch" ? "Twitch" : "YouTube" },
      { k: "Subscribers", v: Number(row.subscribers).toLocaleString() },
    ];
    if (row.livestream_video_title) stats.push({ k: "Stream", v: row.livestream_video_title });
    else if (row.latest_video_title) stats.push({ k: "Latest", v: row.latest_video_title });
    const when = F.ago(ts(row.latest_video_published_date));
    if (when) stats.push({ k: "Published", v: when });
    return {
      title: row.name,
      sub: state + " · " + F.compact(row.subscribers) + " subscribers",
      imageUrl: row.imageUrl,
      href: row.href,
      stats: stats,
    };
  }

  function legend(sizeKey, _window, bundle) {
    const size = sizeKey === "liveBoost" ? "live priority" : "subscribers";
    const age = bundle && bundle.scrapeAgeH != null ? bundle.scrapeAgeH : null;
    if (age != null && age > 3) {
      return (
        "HEX · Pulse creators · Size = " +
        size +
        " · Live/Soon hidden — channel scrape is ~" +
        age +
        "h old (not inventing status)"
      );
    }
    return (
      "HEX · Pulse creators · Size = " +
      size +
      " · Red/purple = LIVE · Amber = scheduled soon (from last scrape only)"
    );
  }

  function movers(rows, _window, n) {
    const live = rows.filter(function (r) { return r.live; });
    const upcoming = rows.filter(function (r) { return r.upcoming && !r.live; });
    const rest = rows
      .filter(function (r) { return !r.live && !r.upcoming; })
      .sort(function (a, b) { return b.subscribers - a.subscribers; });
    return live.concat(upcoming, rest).slice(0, n || 6);
  }

  function badgeText(row) {
    if (row.live) return "LIVE";
    if (row.upcoming) {
      const start = row.livestream_start_time || 0;
      const e = start - Math.floor(Date.now() / 1000);
      if (e > 0 && e < 3600) return Math.floor(e / 60) + "m";
      if (e > 0 && e < 86400) return Math.floor(e / 3600) + "h";
      return "SOON";
    }
    return "";
  }

  function badgeStroke(row) {
    if (row.live) return row.platform === "twitch" ? "#a970ff" : "#ff2a2a";
    if (row.upcoming) return "#3ddc5a";
    return "#ffffff";
  }

  global.BubblesCreators = {
    load: load,
    sizeValue: sizeValue,
    colorValue: colorValue,
    filterRows: filterRows,
    searchMatch: searchMatch,
    hoverText: hoverText,
    inspect: inspect,
    legend: legend,
    movers: movers,
    badgeText: badgeText,
    badgeStroke: badgeStroke,
  };
  if (global.BubblesAdapter) global.BubblesAdapter.register("creators", global.BubblesCreators);
})(window);
