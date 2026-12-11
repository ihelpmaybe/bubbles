/* Pump.tires coins — PulseChain launchpad graduates tracked via DexDenom seeds + DexScreener. */
(function (global) {
  const PLATFORM_PUMP = "0xec4252e62c6de3d655ca9ce3afc12e553ebba274";

  const SIZE_OPTIONS = [
    { value: "liquidity", label: "Liquidity" },
    { value: "volume", label: "Volume 24h" },
    { value: "mcap", label: "Market cap" },
    { value: "change", label: "Abs % move" },
  ];

  const COLOR_OPTIONS = [{ value: "change", label: "Performance %" }];

  const FILTER_OPTIONS = [
    { value: "all", label: "All" },
    { value: "gainers", label: "Gainers" },
    { value: "losers", label: "Losers" },
  ];

  const WINDOW_OPTIONS = [
    { value: "m5", label: "5m" },
    { value: "h1", label: "1h" },
    { value: "h6", label: "6h" },
    { value: "h24", label: "24h" },
  ];

  function pairScore(p) {
    const liq = Number(p.liquidity && p.liquidity.usd) || 0;
    const vol = Number(p.volume && p.volume.h24) || 0;
    return liq + vol * 0.35;
  }

  function letterAvatar(symbol, bg) {
    const letter = String(symbol || "?").slice(0, 1).toUpperCase();
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128">' +
      '<rect width="128" height="128" rx="64" fill="' +
      (bg || "#3b2a14") +
      '"/>' +
      '<text x="64" y="72" text-anchor="middle" font-size="64" font-family="Segoe UI,sans-serif" fill="#f5e6c8">' +
      letter +
      "</text></svg>";
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }

  function tokenUsdFromPair(pair, tokenLower) {
    const base = String((pair.baseToken && pair.baseToken.address) || "").toLowerCase();
    const quote = String((pair.quoteToken && pair.quoteToken.address) || "").toLowerCase();
    const raw = Number(pair.priceUsd) || 0;
    const native = Number(pair.priceNative) || 0;
    if (base === tokenLower) return raw > 0 ? raw : 0;
    if (quote === tokenLower && raw > 0 && native > 0) return raw / native;
    return 0;
  }

  function rowFromPair(pair, opts) {
    opts = opts || {};
    const base = pair.baseToken || {};
    const addr = String(base.address || opts.address || "").toLowerCase();
    const isBase = String((pair.baseToken && pair.baseToken.address) || "").toLowerCase() === addr;
    const windows = isBase
      ? {
          m5: Number(pair.priceChange && pair.priceChange.m5) || 0,
          h1: Number(pair.priceChange && pair.priceChange.h1) || 0,
          h6: Number(pair.priceChange && pair.priceChange.h6) || 0,
          h24: Number(pair.priceChange && pair.priceChange.h24) || 0,
        }
      : { m5: 0, h1: 0, h6: 0, h24: 0 };
    const symbol = opts.symbol || base.symbol || "?";
    const pin = addr === PLATFORM_PUMP;
    const tx = (pair.txns && pair.txns.h24) || {};
    const c = windows;
    // Window collage only — mark approx so correlation never treats it as OHLCV
    const spark = [0, c.h24 - c.h6, c.h24 - c.h1, c.h24 - c.m5, c.h24];
    spark._approx = true;
    return {
      id: "pt:" + addr,
      kind: "coin",
      shape: "circle",
      label: symbol,
      name: opts.name || base.name || symbol,
      symbol: symbol,
      imageUrl:
        (pair.info && pair.info.imageUrl) ||
        letterAvatar(symbol, pin ? "#5c3d12" : "#3b2a14"),
      href: pair.url || ("https://dexscreener.com/pulsechain/" + (pair.pairAddress || addr)),
      liquidity: Number(pair.liquidity && pair.liquidity.usd) || 0,
      volume: Number(pair.volume && pair.volume.h24) || 0,
      mcap: isBase ? Number(pair.marketCap || pair.fdv) || 0 : 0,
      priceUsd: tokenUsdFromPair(pair, addr),
      change: windows,
      buys24: Number(tx.buys) || 0,
      sells24: Number(tx.sells) || 0,
      chainId: "pulsechain",
      address: addr,
      pin: pin,
      tier: pin ? "platform" : "pumptires",
      pairAddress: pair.pairAddress || "",
      sparkline: spark,
    };
  }

  async function fetchTokens(addresses) {
    const chunks = [];
    for (let i = 0; i < addresses.length; i += 30) {
      chunks.push(addresses.slice(i, i + 30));
    }
    const parts = await Promise.all(
      chunks.map(async function (chunk) {
        try {
          const res = await fetch(
            "https://api.dexscreener.com/latest/dex/tokens/" + chunk.join(",")
          );
          if (!res.ok) return [];
          const data = await res.json();
          const byAddr = new Map();
          (data.pairs || []).forEach(function (p) {
            if (!p || p.chainId !== "pulsechain") return;
            const a = String((p.baseToken && p.baseToken.address) || "").toLowerCase();
            if (!a) return;
            const prev = byAddr.get(a);
            if (!prev || pairScore(p) > pairScore(prev)) byAddr.set(a, p);
          });
          return Array.from(byAddr.values());
        } catch (_) {
          return [];
        }
      })
    );
    const out = [];
    parts.forEach(function (arr) {
      arr.forEach(function (p) { out.push(p); });
    });
    return out;
  }

  async function loadSeedAddresses() {
    // Local first (fast). Live DexDenom scrape is optional and must not block the tab.
    const local = await fetch("data/pumptires-seeds.json");
    if (!local.ok) throw new Error("PumpTires seed list missing");
    const data = await local.json();
    return (data.addresses || []).map(function (a) {
      return String(a).toLowerCase();
    });
  }

  async function load() {
    let seeds = await loadSeedAddresses();
    if (seeds.indexOf(PLATFORM_PUMP) < 0) seeds = [PLATFORM_PUMP].concat(seeds);
    // DexDenom list is already busiest-first — don't quote all 300 on every open
    seeds = seeds.slice(0, 120);

    const pairs = await fetchTokens(seeds);
    const byId = new Map();
    pairs.forEach(function (p) {
      const row = rowFromPair(p);
      if (row.liquidity < 400 && !row.pin) return;
      const prev = byId.get(row.id);
      if (!prev || row.volume + row.liquidity > prev.volume + prev.liquidity) {
        byId.set(row.id, row);
      }
    });

    const rows = Array.from(byId.values());
    rows.sort(function (a, b) {
      if (a.pin !== b.pin) return a.pin ? -1 : 1;
      return b.volume - a.volume || b.liquidity - a.liquidity;
    });

    return {
      mode: "pumptires",
      rows: rows,
      sizeOptions: SIZE_OPTIONS,
      colorOptions: COLOR_OPTIONS,
      filterOptions: FILTER_OPTIONS,
      windowOptions: WINDOW_OPTIONS,
      defaults: { size: "volume", color: "change", window: "h24", filter: "all" },
      fetchedAt: Date.now(),
    };
  }

  function rawMetric(row, metric, window) {
    if (metric === "mcap") return Math.max(0, row.mcap || 0);
    if (metric === "liquidity") return Math.max(0, row.liquidity || 0);
    if (metric === "change") return Math.abs(Number(row.change && row.change[window]) || 0);
    return Math.max(0, row.volume || 0);
  }

  function sizeValue(row, metric, window) {
    // Soft-compress so one whale graduate doesn't erase the board
    return Math.pow(rawMetric(row, metric, window), 0.45);
  }

  function colorValue(row, _c, window) {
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
      (row.address || "").toLowerCase().includes(n)
    );
  }

  function hoverText(row, window) {
    const F = global.BubblesFormat;
    const ch = Number(row.change && row.change[window]) || 0;
    return (
      row.symbol +
      " · " +
      F.pct(ch) +
      " · vol " +
      F.money(row.volume) +
      " · liq " +
      F.money(row.liquidity)
    );
  }

  function inspect(row, window) {
    const F = global.BubblesFormat;
    const ch = Number(row.change && row.change[window]) || 0;
    const stats = [
      { k: "Price", v: row.priceUsd ? "$" + Number(row.priceUsd).toPrecision(4) : "—" },
      { k: window.toUpperCase(), v: F.pct(ch), cls: ch >= 0 ? "up" : "down" },
      { k: "Volume 24h", v: F.money(row.volume) },
      { k: "Liquidity", v: F.money(row.liquidity) },
      { k: "Market cap", v: F.money(row.mcap) },
    ];
    if (row.buys24 || row.sells24) {
      stats.push({
        k: "Txns 24h",
        v: (row.buys24 || 0) + " buy / " + (row.sells24 || 0) + " sell",
      });
    }
    ["m5", "h1", "h6", "h24"].forEach(function (w) {
      if (w === window) return;
      const v = Number(row.change && row.change[w]) || 0;
      stats.push({ k: w.toUpperCase(), v: F.pct(v), cls: v >= 0 ? "up" : "down" });
    });
    return {
      title: row.symbol,
      sub: (row.pin ? "Platform PUMP · " : "") + "Pump.tires · DexScreener",
      imageUrl: row.imageUrl,
      href: row.href,
      linkLabel: "DexScreener ↗",
      sparkline: row.sparkline || [],
      stats: stats,
      _pairAddress: row.pairAddress || "",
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
      sizeKey === "mcap"
        ? "market cap"
        : sizeKey === "volume"
          ? "volume"
          : sizeKey === "change"
            ? "abs % move"
            : "liquidity";
    return (
      "Pump.tires · DexScreener books · Size = " +
      size +
      " · Color = " +
      String(windowKey || "h24").toUpperCase() +
      " %"
    );
  }

  global.BubblesPumpTires = {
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
  if (global.BubblesAdapter) global.BubblesAdapter.register("pumptires", global.BubblesPumpTires);
})(window);
