/* Pump.tires coins — PulseChain launchpad graduates tracked via DexDenom seeds + DexScreener. */
(function (global) {
  const PLATFORM_PUMP = "0xec4252e62c6de3d655ca9ce3afc12e553ebba274";

  // Premiere = first-night creates by RH deployer 0xcf6402…828c (2025-02-01→02).
  // Ordered by creation tx time. Not later same-wallet coins (BONNIE+) or other creators (PCOCK/ZERØ/TOPHAT/RHPEPE).
  const PREMIERE = [
    PLATFORM_PUMP, // 0 PUMP.tires platform (23:21)
    "0x8cc6d99114edd628249fabc8a4d64f9a759a77bf", // 1 Trump
    "0xe33a5ae21f93acec5cfc0b7b0fdbb65a0f0be5cc", // 2 MOST
    "0x1b71505d95ab3e7234ed2239b8ec7aa65b94ae7b", // 3 PEPE
    "0x435363a7c8c63057aad5d9903c154b4d43e00093", // 4 ELON
    "0xdde9164e7e0da7ae48b58f36b42c1c9f80e7245f", // 5 DOGE
    "0xbfcfa52225baa5feec5fbb54e6458957d53ddd94", // 6 ETH
    "0xf7bf2a938f971d7e4811a1170c43d651d21a0f81", // 7 BTC
    "0x35cf97ec047f93660c27c21fdd846dea72bc66d7", // 8 XRP (earlier of two)
    "0x873301f2b4b83feaff04121b68ec9231b29ce0df", // 9 SOL
    "0xf598cb1d27fb2c5c731f535ad6c1d0ec5efe1320", // 10 DAI
    "0x080f7a005834c84240f25b2df4aed8236bd57812", // 11 USDC
    "0x279d6564a78cc9f126ec630e8a826dd55294f875", // 12 USDT
    "0x4774e075c16989be68c26cc146fe707ef4393661", // 13 ADA
    "0x0392fbd58918e7ecbb2c68f4ebe4e2225c9a6468", // 14 TRX
    "0xd73731bda87c3464e76268c094d959c1b35b9bf1", // 15 PLSX
    "0x260e5da7ef6e30e0a647d1adf47628198dcb0709", // 16 PLS
    "0x55c50875e890c7ee5621480bab02511c380e12c6", // 17 HEX
    "0x709e07230860fe0543dcbc359fdf1d1b5ed13305", // 18 MARS (last of first-night wave)
  ].map(function (a) {
    return String(a).toLowerCase();
  });
  const PREMIERE_SET = new Set(PREMIERE);
  const PREMIERE_SYMBOL = {
    "0xec4252e62c6de3d655ca9ce3afc12e553ebba274": "PUMP",
    "0x8cc6d99114edd628249fabc8a4d64f9a759a77bf": "TRUMP",
    "0xe33a5ae21f93acec5cfc0b7b0fdbb65a0f0be5cc": "MOST",
    "0x1b71505d95ab3e7234ed2239b8ec7aa65b94ae7b": "PEPE",
    "0x435363a7c8c63057aad5d9903c154b4d43e00093": "ELON",
    "0xdde9164e7e0da7ae48b58f36b42c1c9f80e7245f": "DOGE",
    "0xbfcfa52225baa5feec5fbb54e6458957d53ddd94": "ETH",
    "0xf7bf2a938f971d7e4811a1170c43d651d21a0f81": "BTC",
    "0x35cf97ec047f93660c27c21fdd846dea72bc66d7": "XRP",
    "0x873301f2b4b83feaff04121b68ec9231b29ce0df": "SOL",
    "0xf598cb1d27fb2c5c731f535ad6c1d0ec5efe1320": "DAI",
    "0x080f7a005834c84240f25b2df4aed8236bd57812": "USDC",
    "0x279d6564a78cc9f126ec630e8a826dd55294f875": "USDT",
    "0x4774e075c16989be68c26cc146fe707ef4393661": "ADA",
    "0x0392fbd58918e7ecbb2c68f4ebe4e2225c9a6468": "TRX",
    "0xd73731bda87c3464e76268c094d959c1b35b9bf1": "PLSX",
    "0x260e5da7ef6e30e0a647d1adf47628198dcb0709": "PLS",
    "0x55c50875e890c7ee5621480bab02511c380e12c6": "HEX",
    "0x709e07230860fe0543dcbc359fdf1d1b5ed13305": "MARS",
  };

  const SIZE_OPTIONS = [
    { value: "liquidity", label: "Liquidity" },
    { value: "volume", label: "Volume 24h" },
    { value: "mcap", label: "Market cap" },
    { value: "change", label: "Abs % move" },
  ];

  const COLOR_OPTIONS = [{ value: "change", label: "Performance %" }];

  const FILTER_OPTIONS = [
    { value: "all", label: "All" },
    { value: "premiere", label: "Premiere" },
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

  /** Dex % is for the base leg — invert when our token is the quote. */
  function invertPct(p) {
    const x = Number(p);
    if (!Number.isFinite(x)) return 0;
    const denom = 1 + x / 100;
    if (!(Math.abs(denom) > 1e-9)) return 0;
    return (1 / denom - 1) * 100;
  }

  function rowFromPair(pair, opts) {
    opts = opts || {};
    const base = pair.baseToken || {};
    const quote = pair.quoteToken || {};
    const want = opts.address ? String(opts.address).toLowerCase() : "";
    const baseAddr = String(base.address || "").toLowerCase();
    const quoteAddr = String(quote.address || "").toLowerCase();
    const isQuoteSide = want && want === quoteAddr && want !== baseAddr;
    const tok = isQuoteSide ? quote : base;
    const addr = String(tok.address || want || baseAddr || "").toLowerCase();
    const isBase = !isQuoteSide;
    const pc = (pair.priceChange) || {};
    const windows = isBase
      ? {
          m5: Number(pc.m5) || 0,
          h1: Number(pc.h1) || 0,
          h6: Number(pc.h6) || 0,
          h24: Number(pc.h24) || 0,
        }
      : {
          m5: invertPct(pc.m5),
          h1: invertPct(pc.h1),
          h6: invertPct(pc.h6),
          h24: invertPct(pc.h24),
        };
    const symbol = opts.symbol || tok.symbol || "?";
    const premiereRank = PREMIERE.indexOf(addr);
    const premiere = premiereRank >= 0;
    const pin = premiere;
    const tier =
      addr === PLATFORM_PUMP ? "platform" : premiere ? "premiere" : "pumptires";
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
      name: opts.name || tok.name || symbol,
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
      tier: tier,
      premiereRank: premiere ? premiereRank : -1,
      pairAddress: pair.pairAddress || "",
      sparkline: spark,
      quoteSide: isQuoteSide,
    };
  }

  async function fetchTokens(addresses) {
    const dex = global.BubblesDexBatch;
    if (!dex) throw new Error("BubblesPumpTires: kit/dex-batch.js required");
    const byAddr = await dex.fetchBestPairsByToken(addresses, {
      chainId: "pulsechain",
      sides: "both",
      pairScore: pairScore,
    });
    return Array.from(byAddr.entries()).map(function (entry) {
      return { address: entry[0], pair: entry[1] };
    });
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

  function skipFace(addr) {
    return !!(global.BubblesFaceKeys && BubblesFaceKeys.quiet(addr));
  }

  function rowFromSnap(meta) {
    meta = meta || {};
    const addr = String(meta.address || "").toLowerCase();
    const premiereRank = PREMIERE.indexOf(addr);
    const premiere = premiereRank >= 0;
    const pin = premiere;
    const symbol =
      meta.symbol || PREMIERE_SYMBOL[addr] || (addr ? addr.slice(2, 6).toUpperCase() : "?");
    const pc = meta.priceChange || {};
    const windows = {
      m5: Number(pc.m5) || 0,
      h1: Number(pc.h1) || 0,
      h6: Number(pc.h6) || 0,
      h24: Number(pc.h24) || 0,
    };
    const c = windows;
    const spark = [0, c.h24 - c.h6, c.h24 - c.h1, c.h24 - c.m5, c.h24];
    spark._approx = true;
    return {
      id: "pt:" + addr,
      kind: "coin",
      shape: "circle",
      label: symbol,
      name: meta.name || symbol,
      symbol: symbol,
      imageUrl: letterAvatar(symbol, pin ? "#5c3d12" : "#3b2a14"),
      href:
        meta.url ||
        (meta.pairAddress
          ? "https://dexscreener.com/pulsechain/" + meta.pairAddress
          : "https://dexscreener.com/pulsechain/" + addr),
      liquidity: Number(meta.liquidityUsd || meta.liquidity) || 0,
      volume: Number(meta.volumeH24 || meta.volume) || 0,
      mcap: Number(meta.mcap) || 0,
      priceUsd: Number(meta.priceUsd) || 0,
      change: windows,
      buys24: 0,
      sells24: 0,
      chainId: "pulsechain",
      address: addr,
      pin: pin,
      tier: addr === PLATFORM_PUMP ? "platform" : premiere ? "premiere" : "pumptires",
      premiereRank: premiere ? premiereRank : -1,
      pairAddress: String(meta.pairAddress || "").toLowerCase(),
      sparkline: spark,
      quoteSide: false,
      fromPi: true,
    };
  }

  /** Website drinks Pi snapshots only — never live DexScreener. */
  async function loadFromPi() {
    const byId = new Map();
    let tokens = null;
    let pack = null;
    let wants = null;
    try {
      const res = await fetch("data/snapshots/pulse-tokens.json", { cache: "no-store" });
      if (res.ok) tokens = await res.json();
    } catch (_) {}
    try {
      const res = await fetch("data/snapshots/ohlcv-pack.json", { cache: "no-store" });
      if (res.ok) pack = await res.json();
    } catch (_) {}
    try {
      const res = await fetch("data/wants.json", { cache: "no-store" });
      if (res.ok) wants = await res.json();
    } catch (_) {}

    const pairByAddr = Object.create(null);
    Object.keys((pack && pack.byPair) || {}).forEach(function (pair) {
      const body = pack.byPair[pair];
      const addr = String((body && body.address) || "").toLowerCase();
      if (/^0x[a-f0-9]{40}$/.test(addr) && !pairByAddr[addr]) {
        pairByAddr[addr] = {
          pairAddress: pair,
          symbol: (body && body.symbol) || "",
          address: addr,
        };
      }
    });
    ((wants && wants.wants) || []).forEach(function (w) {
      const addr = String((w && w.address) || "").toLowerCase();
      const pair = String((w && w.pairAddress) || "").toLowerCase();
      if (!/^0x[a-f0-9]{40}$/.test(addr)) return;
      if (!pairByAddr[addr] && /^0x[a-f0-9]{40}$/.test(pair)) {
        pairByAddr[addr] = { pairAddress: pair, symbol: (w && w.symbol) || "", address: addr };
      }
    });
    ((tokens && tokens.rows) || []).forEach(function (r) {
      const addr = String((r && r.address) || "").toLowerCase();
      if (!/^0x[a-f0-9]{40}$/.test(addr) || skipFace(addr)) return;
      const row = rowFromSnap(r);
      if (pairByAddr[addr] && !row.pairAddress) row.pairAddress = pairByAddr[addr].pairAddress;
      byId.set(row.id, row);
    });

    // Every premiere seat exists even if pulse-tokens missed it — Corr drinks ohlcv-pack by address.
    PREMIERE.forEach(function (addr) {
      if (skipFace(addr)) return;
      const id = "pt:" + addr;
      if (byId.has(id)) return;
      const hit = pairByAddr[addr] || {};
      byId.set(
        id,
        rowFromSnap({
          address: addr,
          symbol: hit.symbol || PREMIERE_SYMBOL[addr] || "",
          pairAddress: hit.pairAddress || "",
          name: PREMIERE_SYMBOL[addr] || hit.symbol || "",
        })
      );
    });

    // Seed list extras that already have Pi chart/token rows
    try {
      const seeds = await loadSeedAddresses();
      seeds.forEach(function (addr) {
        addr = String(addr || "").toLowerCase();
        if (!/^0x[a-f0-9]{40}$/.test(addr) || skipFace(addr)) return;
        const id = "pt:" + addr;
        if (byId.has(id)) return;
        const hit = pairByAddr[addr];
        if (!hit) return;
        byId.set(
          id,
          rowFromSnap({
            address: addr,
            symbol: hit.symbol || "",
            pairAddress: hit.pairAddress || "",
          })
        );
      });
    } catch (_) {}

    const rows = Array.from(byId.values());
    rows.sort(function (a, b) {
      if (a.pin !== b.pin) return a.pin ? -1 : 1;
      if (a.premiereRank !== b.premiereRank && a.pin && b.pin) return a.premiereRank - b.premiereRank;
      return b.volume - a.volume || b.liquidity - a.liquidity;
    });
    return rows;
  }

  async function load() {
    // Law: Pi fishes DexScreener; the website only loads delivered snapshots.
    const rows = await loadFromPi();
    return {
      mode: "pumptires",
      rows: rows,
      sizeOptions: SIZE_OPTIONS,
      colorOptions: COLOR_OPTIONS,
      filterOptions: FILTER_OPTIONS,
      windowOptions: WINDOW_OPTIONS,
      defaults: { size: "volume", color: "change", window: "h24", filter: "premiere" },
      fetchedAt: Date.now(),
      source: "pi-snapshots",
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
    if (filter === "premiere") {
      return rows.filter(function (r) {
        return r.pin || r.tier === "premiere" || r.tier === "platform";
      });
    }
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
      sub:
        (row.tier === "platform"
          ? "Platform PUMP · "
          : row.tier === "premiere" || row.pin
            ? "Premiere · "
            : "") + "Pump.tires · DexScreener",
      imageUrl: row.imageUrl,
      href: row.href,
      linkLabel: "DexScreener ↗",
      sparkline: row.sparkline || [],
      stats: stats,
      _pairAddress: row.pairAddress || "",
      _token: row.address || "",
      _priceUsd: row.priceUsd || 0,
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
