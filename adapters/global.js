/* Global top-market adapter — CoinGecko markets (wrap, not a homemade feed). */
(function (global) {
  const STABLES = new Set([
    "usdt", "usdc", "dai", "fdusd", "usde", "usds", "busd", "tusd", "usdd", "pyusd", "usd1",
  ]);

  const SIZE_OPTIONS = [
    { value: "mcap", label: "Market cap" },
    { value: "volume", label: "Volume 24h" },
    { value: "change", label: "Abs % move" },
  ];

  const COLOR_OPTIONS = [{ value: "change", label: "Performance %" }];

  const FILTER_OPTIONS = [
    { value: "all", label: "Top markets" },
    { value: "gainers", label: "Gainers" },
    { value: "losers", label: "Losers" },
  ];

  const WINDOW_OPTIONS = [
    { value: "h1", label: "1h" },
    { value: "h24", label: "24h" },
    { value: "d7", label: "7d" },
    { value: "d30", label: "30d" },
    { value: "y1", label: "1y" },
  ];

  function marketsUrl(page) {
    return (
      "https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=250&page=" +
      page +
      "&sparkline=true&price_change_percentage=1h%2C24h%2C7d%2C30d%2C1y"
    );
  }

  function rowFromMarket(c) {
    const symbol = String(c.symbol || "?").toUpperCase();
    const change = {
      h1: Number(c.price_change_percentage_1h_in_currency) || 0,
      h24: Number(c.price_change_percentage_24h_in_currency || c.price_change_percentage_24h) || 0,
      d7: Number(c.price_change_percentage_7d_in_currency) || 0,
      d30: Number(c.price_change_percentage_30d_in_currency) || 0,
      y1: Number(c.price_change_percentage_1y_in_currency) || 0,
    };
    const spark = (c.sparkline_in_7d && c.sparkline_in_7d.price) || [];
    return {
      id: "cg:" + c.id,
      kind: "coin",
      shape: "circle",
      label: symbol,
      name: c.name || symbol,
      symbol: symbol,
      imageUrl: c.image || "",
      href: "https://www.coingecko.com/en/coins/" + encodeURIComponent(c.id),
      liquidity: Number(c.total_volume) || 0,
      volume: Number(c.total_volume) || 0,
      mcap: Number(c.market_cap) || 0,
      priceUsd: Number(c.current_price) || 0,
      change: change,
      sparkline: spark,
      athChange: Number(c.ath_change_percentage) || 0,
      rank: Number(c.market_cap_rank) || 0,
      chainId: "global",
      address: "",
      pin: c.id === "bitcoin" || c.id === "ethereum",
      tier: c.id === "bitcoin" || c.id === "ethereum" ? "major" : "global",
      cgId: c.id,
    };
  }

  // Prefer Pi/Pages snapshot while fresh; after this, live CoinGecko wins.
  const SNAP_MAX_AGE_MS = 20 * 60 * 1000;

  function snapIsFresh(body) {
    const stamp = (body && (body.delivered || body.updated)) || "";
    const t = Date.parse(stamp);
    if (!Number.isFinite(t)) return false;
    return Date.now() - t <= SNAP_MAX_AGE_MS;
  }

  async function readSnapshotMarkets() {
    try {
      const res = await fetch("data/snapshots/global-latest.json", { cache: "no-store" });
      if (!res.ok) return null;
      const body = await res.json();
      const markets = body && Array.isArray(body.markets) ? body.markets : null;
      if (!markets || !markets.length) return null;
      return { markets: markets, fresh: snapIsFresh(body) };
    } catch (_) {
      return null;
    }
  }

  async function loadMarketsLive() {
    // Two pages × 250 — denser than a thin top-100 strip; pack still caps who paints
    const pages = await Promise.all(
      [1, 2].map(async function (page) {
        const res = await fetch(marketsUrl(page));
        if (!res.ok) throw new Error("CoinGecko " + res.status);
        const data = await res.json();
        if (!Array.isArray(data)) throw new Error("CoinGecko bad payload");
        return data;
      })
    );
    const seen = new Set();
    const merged = [];
    pages.forEach(function (chunk) {
      chunk.forEach(function (c) {
        if (!c || !c.id || seen.has(c.id)) return;
        seen.add(c.id);
        merged.push(c);
      });
    });
    return merged;
  }

  async function load() {
    // Fresh snapshot → live → stale snapshot (rate-limit shelter).
    const snap = await readSnapshotMarkets();
    let merged = null;
    let fromSnap = false;
    if (snap && snap.fresh) {
      merged = snap.markets;
      fromSnap = true;
    } else {
      try {
        merged = await loadMarketsLive();
      } catch (_) {
        if (snap) {
          merged = snap.markets;
          fromSnap = true;
        } else {
          throw new Error("CoinGecko unavailable and no snapshot");
        }
      }
    }

    const rows = merged
      .filter(function (c) {
        return c && !STABLES.has(String(c.symbol || "").toLowerCase());
      })
      .map(rowFromMarket)
      .sort(function (a, b) {
        if (a.pin !== b.pin) return a.pin ? -1 : 1;
        return b.mcap - a.mcap;
      });

    return {
      mode: "global",
      rows: rows,
      sizeOptions: SIZE_OPTIONS,
      colorOptions: COLOR_OPTIONS,
      filterOptions: FILTER_OPTIONS,
      windowOptions: WINDOW_OPTIONS,
      defaults: { size: "mcap", color: "change", window: "h24", filter: "all" },
      fetchedAt: Date.now(),
      source: fromSnap ? "snapshot" : "live",
    };
  }

  function rawMetric(row, metric, window) {
    if (metric === "volume") return Math.max(0, row.volume || 0);
    if (metric === "change") return Math.abs(Number(row.change && row.change[window]) || 0);
    return Math.max(0, row.mcap || 0);
  }

  function sizeValue(row, metric, window) {
    const raw = rawMetric(row, metric, window);
    // Compress giants so BTC doesn't erase mid-caps (area still rises with size)
    return Math.pow(Math.max(0, raw), 0.4);
  }

  function colorValue(row, _color, window) {
    return Number(row.change && row.change[window]) || 0;
  }

  function filterRows(rows, filter, window) {
    if (filter === "gainers") {
      return rows.filter(function (r) {
        return (Number(r.change && r.change[window]) || 0) > 0;
      });
    }
    if (filter === "losers") {
      return rows.filter(function (r) {
        return (Number(r.change && r.change[window]) || 0) < 0;
      });
    }
    return rows.slice();
  }

  function searchMatch(row, q) {
    const n = q.toLowerCase();
    return (
      (row.symbol || "").toLowerCase().includes(n) ||
      (row.name || "").toLowerCase().includes(n) ||
      (row.cgId || "").toLowerCase().includes(n)
    );
  }

  function hoverText(row, window) {
    const F = global.BubblesFormat;
    const ch = Number(row.change && row.change[window]) || 0;
    return (
      row.symbol +
      " · " +
      F.pct(ch) +
      " · mcap " +
      F.money(row.mcap) +
      " · vol " +
      F.money(row.volume)
    );
  }

  function inspect(row, window) {
    const F = global.BubblesFormat;
    const ch = Number(row.change && row.change[window]) || 0;
    const stats = [
      { k: "Price", v: row.priceUsd ? "$" + Number(row.priceUsd).toPrecision(4) : "—" },
      { k: String(window).toUpperCase(), v: F.pct(ch), cls: ch >= 0 ? "up" : "down" },
      { k: "Market cap", v: F.money(row.mcap) },
      { k: "Volume 24h", v: F.money(row.volume) },
      { k: "Rank", v: row.rank ? "#" + row.rank : "—" },
      { k: "vs ATH", v: F.pct(row.athChange), cls: row.athChange >= 0 ? "up" : "down" },
    ];
    ["h1", "h24", "d7", "d30", "y1"].forEach(function (w) {
      if (w === window) return;
      const v = Number(row.change && row.change[w]) || 0;
      stats.push({ k: w.toUpperCase(), v: F.pct(v), cls: v >= 0 ? "up" : "down" });
    });
    return {
      title: row.symbol,
      sub: row.name + " · Global",
      imageUrl: row.imageUrl,
      href: row.href,
      sparkline: row.sparkline || [],
      stats: stats,
    };
  }

  function movers(rows, window, n) {
    return rows
      .slice()
      .sort(function (a, b) {
        return (
          Math.abs(Number(b.change && b.change[window]) || 0) -
          Math.abs(Number(a.change && a.change[window]) || 0)
        );
      })
      .slice(0, n || 6);
  }

  function legend(sizeKey, windowKey) {
    const size =
      sizeKey === "volume" ? "volume" : sizeKey === "change" ? "abs % move" : "market cap";
    return "Size = " + size + " · Color = " + String(windowKey || "h24").toUpperCase() + " performance";
  }

  global.BubblesGlobal = {
    load: load,
    sizeValue: sizeValue,
    rawMetric: rawMetric,
    colorValue: colorValue,
    filterRows: filterRows,
    searchMatch: searchMatch,
    hoverText: hoverText,
    inspect: inspect,
    legend: legend,
    movers: movers,
    WINDOW_OPTIONS: WINDOW_OPTIONS,
  };
  if (global.BubblesAdapter) global.BubblesAdapter.register("global", global.BubblesGlobal);
})(window);
