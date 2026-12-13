/* PulseChain coin adapter (DexScreener). BTC/ETH live on the Global tab. */
(function (global) {
  // PulseChain token addresses only (no ETH-main BTC/ETH). Fed by seeds + Dex search.
  const PULSE_SEEDS = [
    "0xa1077a294dde1b09bb078844df40758a5d0f9a27", // WPLS
    "0x95b303987a60c71504d99aa1b13b4da07b0790ab", // PLSX
    "0x2fa878ab3f87cc1c9737fc071108f904c0b0c95d", // INC
    "0x2b591e99afe9f32eaa6214f7b7629768c40eeb39", // HEX
    "0x57fde0a71132198bbec939b98976993d8d89d225", // eHEX
    "0xf6f8db0aba00007681f8faf16a0fda1c9b030b11", // PRVX
    "0xefd766ccb38eaf1dfd701853bfce31359239f305", // DAI
    "0x15d38573d2feeb82e7ad5187ab8c1d52810b1f07", // eUSDC
    "0x0cb6f5a34ad42ec934882a05265a7d5f59b51a2f", // eUSDT
    "0x0deed1486bc52aa0d3e6f8849cec5add6598a162", // USDL
    "0xeb6b7932da20c6d7b3a899d5887d86dfb09a6408", // PXDC
    "0x02dcdd04e3f455d838cd1249292c58f3b79e3c3c", // WETH (Pulse)
    "0xb17d901469b9208b17d916112988a3fed19b5ca1", // eWBTC
    "0xcc78a0acdf847a2c1714d2a925bb4477df5d48a6", // ATROPA
    "0xd6c31ba0754c4383a41c0e9df042c62b5e918f6d", // TEDDY BEAR
    "0xec4252e62c6de3d655ca9ce3afc12e553ebba274", // PUMP
    "0xe33a5ae21f93acec5cfc0b7b0fdbb65a0f0be5cc", // MOST
    "0x94534eeee131840b1c0f61847c572228bdfdde93", // pTGC
    "0x8da17db850315a34532108f0f5458fc0401525f6", // SOLIDX
    "0x49ed499433bee42dd34c169470fef2c8f9fae6e6", // UFO
    "0xc10a4ed9b4042222d69ff0b374eddd47ed90fc1f", // PCOCK
    "0xf6703dbff070f231eed966d33b1b6d7ef5207d26", // ZERO
    "0x9159f1d2a9f51998fc9ab03fbd8f265ab14a1b3b", // LOAN
    "0x7b39712ef45f7dced2bbdf11f3d5046ba61da719", // 9MM
    "0xa27ade5806ded801b93499c6fa23cc8dc9ac55ea", // MAFIA
    "0x562866b6483894240739211049e109312e9a9a67", // MAFIA (alt)
    "0x6b175474e89094c44da98b954eedeac495271d0f", // DAI (Pulse copy)
    "0x1b43c527564ec6c2c0e0f5a6c777895294f44bbd", // Smithore
    "0x2fa670f58092fb8a2f4b83f292506b88ec34ec45", // Crystite
    "0xaa46fa6cf4f81b087ec3a968946fb2e705c6b89e", // MULE
    "0xf1f402518b025194eeb14ec00124160fd0db7a0c", // NananaX
    "0x463413c579d29c26d59a65312657dfce30d545a1", // TREASURY BILL
    "0xff640cbd35a618df1348d861b5e47f7eab05b422", // pMINT
    "0xc2472877f596d5052883b93777325dd7f7d11c96", // TOPHAT
    "0xc70cf25dfcf5c5e9757002106c096ab72fab299e", // UNITY
    "0x228f44570b44654051eef80a4e91cf57c8c920d3", // SLOAD
    "0x2a06a971fe6ffa002fd242d437e3db2b5cc5b433", // PTS
    "0x8b36a1a4b1964aaabfbe34957e966b44427b8d27", // RICH
    "0x3ca80d83277e721171284667829c686527b8b3c5", // 9INCH
    "0x8b4cfb020af9acad95ad80020ce8f67fbb2c700e", // BBC
    "0x6312c29a4b3ed71b114451934705c6d2d5aec56e", // HRT
    "0x1162104a7b8766784153dd2d6ac0eceaecd28117", // HOST
    "0x6ba0876e30cce2a9afc4b82d8bd8a8349df4ca96", // DOUBT
    "0xb709276c0e8d3a5372a13d4fea886496f396fea1", // pNAS
    "0x1fe0319440a672526916c232eaee4808254bdb00", // HEXDC
    "0x0888c06dde834516b9988c0ab74d84fd2591eb77", // XYZ
    "0x0b1307dc5d90a0b60be18d2634843343ebc098af", // LEGAL
    "0x8bdb63033b02c15f113de51ea1c3a96af9e8ecb5", // AXIS
    "0xfc4913214444af5c715cc9f7b52655e788a569ed", // ICSA
    "0xD34f5ADC24d8Cc55C1e832Bdf65fFfDF80D1314f", // VOUCH
    "0x988acabe384d80454995d6c9e105a4f67ea9947c", // SOLIDX alt
  ];

  const PIN_PULSE = new Set([
    "0xa1077a294dde1b09bb078844df40758a5d0f9a27",
    "0x95b303987a60c71504d99aa1b13b4da07b0790ab",
    "0x2b591e99afe9f32eaa6214f7b7629768c40eeb39",
    "0x2fa878ab3f87cc1c9737fc071108f904c0b0c95d",
  ]);

  const SEED_SET = new Set(PULSE_SEEDS.map(function (a) { return a.toLowerCase(); }));

  function skipFace(addr) {
    return !!(global.BubblesFaceKeys && BubblesFaceKeys.quiet(addr));
  }

  // Quote assets that make a Pulse pair trustworthy enough to surface from search.
  const QUOTE_OK = new Set([
    "0xa1077a294dde1b09bb078844df40758a5d0f9a27", // WPLS
    "0x95b303987a60c71504d99aa1b13b4da07b0790ab", // PLSX
    "0x2b591e99afe9f32eaa6214f7b7629768c40eeb39", // HEX
    "0x15d38573d2feeb82e7ad5187ab8c1d52810b1f07", // eUSDC
    "0x0cb6f5a34ad42ec934882a05265a7d5f59b51a2f", // eUSDT
    "0xefd766ccb38eaf1dfd701853bfce31359239f305", // DAI
    "0x0deed1486bc52aa0d3e6f8849cec5add6598a162", // USDL
    "0x02dcdd04e3f455d838cd1249292c58f3b79e3c3c", // WETH
    "0xb17d901469b9208b17d916112988a3fed19b5ca1", // eWBTC
  ]);

  const SIZE_OPTIONS = [
    { value: "change", label: "Abs % move" },
    { value: "liquidity", label: "Liquidity" },
    { value: "mcap", label: "Market cap" },
    { value: "volume", label: "Volume 24h" },
  ];

  const COLOR_OPTIONS = [
    { value: "change", label: "Performance %" },
  ];

  const FILTER_OPTIONS = [
    { value: "all", label: "All coins" },
    { value: "cores", label: "Cores" },
    { value: "gainers", label: "Gainers" },
    { value: "losers", label: "Losers" },
  ];

  const WINDOW_OPTIONS = [
    { value: "m5", label: "5m" },
    { value: "h1", label: "1h" },
    { value: "h6", label: "6h" },
    { value: "h24", label: "24h" },
  ];

  const SEARCH_QUERIES = [
    "WPLS", "PLSX", "HEX", "INC", "eHEX", "PRVX", "ATROPA", "PCOCK", "9MM", "LOAN",
    "TEDDY", "BEAR", "UFO", "MAFIA", "SOLIDX", "ZERO", "PUMP", "MOST", "RICH", "BBC",
    "AXIS", "ICSA", "PTS", "HEXDC", "PXDC", "USDL", "TOPHAT", "UNITY", "HOST", "HRT",
    "9INCH", "SLOAD", "MULE", "pTGC", "pMINT", "LEGAL", "DOUBT", "XYZ", "VOUCH", "PHIAT",
  ];

  /** When our token is the quote leg, Dex % is for the base — invert for the token. */
  function invertPct(p) {
    const x = Number(p);
    if (!Number.isFinite(x)) return 0;
    const denom = 1 + x / 100;
    if (!(Math.abs(denom) > 1e-9)) return 0;
    return (1 / denom - 1) * 100;
  }

  function changeOf(pair, window) {
    const pc = (pair && pair.priceChange) || {};
    if (window === "m5") return Number(pc.m5);
    if (window === "h1") return Number(pc.h1);
    if (window === "h6") return Number(pc.h6);
    return Number(pc.h24);
  }

  function pairScore(p) {
    const liq = Number(p.liquidity && p.liquidity.usd) || 0;
    const vol = Number(p.volume && p.volume.h24) || 0;
    const quote = String((p.quoteToken && p.quoteToken.address) || "").toLowerCase();
    let boost = 0;
    if (quote === "0xa1077a294dde1b09bb078844df40758a5d0f9a27") boost = 1e15; // WPLS
    else if (QUOTE_OK.has(quote)) boost = 1e14;
    // Prefer active books over idle locked liquidity theater
    return boost + liq + vol * 0.25;
  }

  function bestPair(pairs) {
    if (!pairs || !pairs.length) return null;
    return pairs.slice().sort(function (a, b) {
      return pairScore(b) - pairScore(a);
    })[0];
  }

  const LOCAL_LOGO = {
    "0xa1077a294dde1b09bb078844df40758a5d0f9a27": "logos/pls.png",
    "0x95b303987a60c71504d99aa1b13b4da07b0790ab": "logos/plsx.png",
    "0x2fa878ab3f87cc1c9737fc071108f904c0b0c95d": "logos/inc.png",
    "0x2b591e99afe9f32eaa6214f7b7629768c40eeb39": "logos/hex.png",
    "0x57fde0a71132198bbec939b98976993d8d89d225": "logos/ehex.png",
    "0xf6f8db0aba00007681f8faf16a0fda1c9b030b11": "logos/prvx.png",
    "0xefd766ccb38eaf1dfd701853bfce31359239f305": "logos/dai.png",
    "0x15d38573d2feeb82e7ad5187ab8c1d52810b1f07": "logos/eusdc.png",
    "0x0cb6f5a34ad42ec934882a05265a7d5f59b51a2f": "logos/eusdt.png",
    "0x02dcdd04e3f455d838cd1249292c58f3b79e3c3c": "logos/weth.png",
    "0xb17d901469b9208b17d916112988a3fed19b5ca1": "logos/ewbtc.png",
    "0xcc78a0acdf847a2c1714d2a925bb4477df5d48a6": "logos/atropa.png",
    "0x6b175474e89094c44da98b954eedeac495271d0f": "logos/pdai.png",
    "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2": "logos/pweth.png",
    "0x2260fac5e5542a773aa44fbcfedf7c193bc2c599": "logos/pwbtc.png",
    "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48": "logos/pusdc.png",
    "0xdac17f958d2ee523a2206206994597c13d831ec7": "logos/pusdt.png",
    "0xd6c31ba0754c4383a41c0e9df042c62b5e918f6d": "logos/bear.png",
    "0xec4252e62c6de3d655ca9ce3afc12e553ebba274": "logos/pump.png",
    "0x8da17db850315a34532108f0f5458fc0401525f6": "logos/solidx.png",
    "0x1c81b4358246d3088ab4361ab755f3d8d4dd62d2": "logos/finvesta.png",
    btc: "logos/btc.png",
    eth: "logos/eth.png",
  };

  const CHECKSUM = {
    "0x2b591e99afe9f32eaa6214f7b7629768c40eeb39": "0x2b591e99afE9f32eAA6214f7B7629768c40Eeb39",
    "0x95b303987a60c71504d99aa1b13b4da07b0790ab": "0x95B303987A60C71504D99Aa1b13B4DA07b0790ab",
    "0x2fa878ab3f87cc1c9737fc071108f904c0b0c95d": "0x2fa878Ab3F87CC1C9737Fc071108F904c0B0C95d",
    "0x57fde0a71132198bbec939b98976993d8d89d225": "0x57fde0a71132198BBeC939B98976993d8D89D225",
    "0xefd766ccb38eaf1dfd701853bfce31359239f305": "0xefD766CcB38EaF1dfd701853BFCe31359239F305",
    "0x15d38573d2feeb82e7ad5187ab8c1d52810b1f07": "0x15D38573d2feeb82e7ad5187aB8c1D52810B1f07",
    "0x0cb6f5a34ad42ec934882a05265a7d5f59b51a2f": "0x0Cb6f5a34Ad42ec934882A05265A7d5F59B51A2f",
    "0x02dcdd04e3f455d838cd1249292c58f3b79e3c3c": "0x02Ddd04e3F455D838cd1249292C58f3B79e3C3C",
    "0xb17d901469b9208b17d916112988a3fed19b5ca1": "0xb17D901469B9208B17d916112988A3FeD19b5cA1",
    "0xcc78a0acdf847a2c1714d2a925bb4477df5d48a6": "0xCc78A0acDF847A2C1714D2A925bB4477df5d48a6",
    "0x2260fac5e5542a773aa44fbcfedf7c193bc2c599": "0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599",
    "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2": "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2",
  };

  function letterAvatar(symbol, tint) {
    const s = String(symbol || "?").slice(0, 3).toUpperCase();
    const bg = tint || "#2a3344";
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128">' +
      '<circle cx="64" cy="64" r="64" fill="' +
      bg +
      '"/>' +
      '<text x="64" y="72" text-anchor="middle" font-family="Segoe UI,Arial,sans-serif" font-size="' +
      (s.length > 2 ? 36 : 48) +
      '" font-weight="700" fill="#fff">' +
      s.replace(/&/g, "&amp;").replace(/</g, "&lt;") +
      "</text></svg>";
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }

  function logoFrom(pair, address, opts) {
    opts = opts || {};
    if (opts.id && LOCAL_LOGO[opts.id]) return LOCAL_LOGO[opts.id];
    const addr = String(address || "").toLowerCase();
    if (addr && LOCAL_LOGO[addr]) return LOCAL_LOGO[addr];
    const info = pair && pair.info;
    if (info && info.imageUrl) return info.imageUrl;
    const mixed = CHECKSUM[addr];
    if (mixed) {
      return "https://raw.githubusercontent.com/piteasio/app-tokens/main/token-logo/" + mixed + ".png";
    }
    // Trust Wallet ethereum assets (majors / bridged)
    if (opts.chainId === "ethereum" && addr) {
      const checksum =
        mixed ||
        (addr.slice(0, 2) +
          addr
            .slice(2)
            .replace(/[a-f]/g, function (c) {
              return c;
            }));
      // Prefer known checksum map; else lowercase path often 404 — skip to avatar
      if (CHECKSUM[addr]) {
        return (
          "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/assets/" +
          CHECKSUM[addr] +
          "/logo.png"
        );
      }
    }
    // Always return a face — never a blank orb
    return letterAvatar(opts.symbol || (pair && pair.baseToken && pair.baseToken.symbol) || "?", "#334155");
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
    const quote = pair.quoteToken || {};
    const want = opts.address ? String(opts.address).toLowerCase() : "";
    const baseAddr = String(base.address || "").toLowerCase();
    const quoteAddr = String(quote.address || "").toLowerCase();
    const isQuoteSide = want && want === quoteAddr && want !== baseAddr;
    const tok = isQuoteSide ? quote : base;
    const addr = String(tok.address || want || "").toLowerCase();
    const symbol = opts.symbol || tok.symbol || "?";
    const liq = Number(pair.liquidity && pair.liquidity.usd) || 0;
    const vol = Number(pair.volume && pair.volume.h24) || 0;
    // marketCap/fdv are base-token fields on DexScreener.
    const mcap = isQuoteSide ? 0 : Number(pair.marketCap || pair.fdv) || 0;
    const pc = (pair.priceChange) || {};
    const windows = isQuoteSide
      ? {
          m5: invertPct(pc.m5),
          h1: invertPct(pc.h1),
          h6: invertPct(pc.h6),
          h24: invertPct(pc.h24),
        }
      : {
          m5: Number(pc.m5) || 0,
          h1: Number(pc.h1) || 0,
          h6: Number(pc.h6) || 0,
          h24: Number(pc.h24) || 0,
        };
    const pin = !!opts.pin || PIN_PULSE.has(addr);
    const tx = (pair.txns && pair.txns.h24) || {};
    const buys = Number(tx.buys) || 0;
    const sells = Number(tx.sells) || 0;
    return {
      id: opts.id || (pair.chainId + ":" + addr),
      kind: "coin",
      shape: "circle",
      label: symbol,
      name: opts.name || tok.name || symbol,
      symbol: symbol,
      imageUrl: logoFrom(pair, addr, Object.assign({ symbol: symbol, chainId: pair.chainId }, opts)),
      href: pair.url || ("https://dexscreener.com/" + pair.chainId + "/" + (pair.pairAddress || addr)),
      liquidity: liq,
      volume: vol,
      mcap: mcap,
      priceUsd: tokenUsdFromPair(pair, addr),
      change: windows,
      buys24: buys,
      sells24: sells,
      chainId: pair.chainId,
      address: addr,
      pin: pin,
      tier: opts.tier || (pin ? "core" : "pulse"),
      pairAddress: pair.pairAddress || "",
    };
  }

  async function fetchTokens(chainId, addresses) {
    const dex = global.BubblesDexBatch;
    if (!dex) throw new Error("BubblesCoins: kit/dex-batch.js required");
    const byAddr = await dex.fetchBestPairsByToken(addresses, {
      chainId: chainId,
      sides: "both",
      pairScore: pairScore,
    });
    return Array.from(byAddr.entries()).map(function (entry) {
      return { address: entry[0], pair: entry[1] };
    });
  }

  function pairTrusted(p, fromSearch) {
    if (!p || p.chainId !== "pulsechain") return false;
    const liq = Number(p.liquidity && p.liquidity.usd) || 0;
    const vol = Number(p.volume && p.volume.h24) || 0;
    const base = String((p.baseToken && p.baseToken.address) || "").toLowerCase();
    const quote = String((p.quoteToken && p.quoteToken.address) || "").toLowerCase();
    if (!base) return false;
    if (SEED_SET.has(base)) return liq >= 800;
    if (!fromSearch) return liq >= 1200;
    // Search hits: prefer priced vs known quotes; allow thinner books so more Pulse names show
    if (QUOTE_OK.has(quote) || QUOTE_OK.has(base)) {
      return liq >= 2500 || (liq >= 1200 && vol >= 400);
    }
    return liq >= 6000 && vol >= 800;
  }

  function considerSearchPair(byAddr, p) {
    if (!pairTrusted(p, true)) return;
    const base = String((p.baseToken && p.baseToken.address) || "").toLowerCase();
    const quote = String((p.quoteToken && p.quoteToken.address) || "").toLowerCase();
    // Prefer the non-quote side when the pair is vs WPLS/PLSX/HEX/stables
    let pick = p;
    let addr = base;
    if (QUOTE_OK.has(base) && !QUOTE_OK.has(quote) && quote) {
      // Flip view: treat quote as the traded name by swapping into a synthetic-best via tokens fetch later
      addr = quote;
    }
    const prev = byAddr.get(addr);
    if (!prev || pairScore(p) > pairScore(prev.pair || prev)) {
      byAddr.set(addr, { pair: p, addr: addr });
    }
  }

  async function fetchSearchPulse() {
    const byAddr = new Map();
    // Parallel search — seeds already cover cores; this only fills gaps
    await Promise.all(
      SEARCH_QUERIES.map(async function (q) {
        try {
          const res = await fetch(
            "https://api.dexscreener.com/latest/dex/search?q=" + encodeURIComponent(q)
          );
          if (!res.ok) return;
          const data = await res.json();
          (data.pairs || []).forEach(function (p) {
            if (p.chainId !== "pulsechain") return;
            considerSearchPair(byAddr, p);
          });
        } catch (_) { /* ignore */ }
      })
    );
    return Array.from(byAddr.values());
  }

  // Pull every pair Dex lists against major Pulse quotes — real breadth, not seed theater
  const HUB_QUOTES = [
    "0xa1077a294dde1b09bb078844df40758a5d0f9a27", // WPLS
    "0x95b303987a60c71504d99aa1b13b4da07b0790ab", // PLSX
    "0x2b591e99afe9f32eaa6214f7b7629768c40eeb39", // HEX
    "0x2fa878ab3f87cc1c9737fc071108f904c0b0c95d", // INC
    "0x15d38573d2feeb82e7ad5187ab8c1d52810b1f07", // eUSDC
    "0x0cb6f5a34ad42ec934882a05265a7d5f59b51a2f", // eUSDT
    "0xefd766ccb38eaf1dfd701853bfce31359239f305", // DAI
    "0x0deed1486bc52aa0d3e6f8849cec5add6598a162", // USDL
  ];

  async function fetchHubPairs() {
    const byPair = new Map();
    const addrs = new Set();
    await Promise.all(
      HUB_QUOTES.map(async function (hub) {
        try {
          const res = await fetch(
            "https://api.dexscreener.com/token-pairs/v1/pulsechain/" + hub
          );
          if (!res.ok) return;
          const data = await res.json();
          const list = Array.isArray(data) ? data : data.pairs || [];
          list.forEach(function (p) {
            if (!p || p.chainId !== "pulsechain") return;
            const key = String(p.pairAddress || "").toLowerCase();
            if (key) byPair.set(key, p);
            const base = String((p.baseToken && p.baseToken.address) || "").toLowerCase();
            const quote = String((p.quoteToken && p.quoteToken.address) || "").toLowerCase();
            if (base) addrs.add(base);
            if (quote) addrs.add(quote);
          });
        } catch (_) { /* ignore */ }
      })
    );
    return { pairs: Array.from(byPair.values()), addrs: Array.from(addrs) };
  }

  function collectBoostAddrs(lists) {
    const addrs = new Set();
    (lists || []).forEach(function (list) {
      (Array.isArray(list) ? list : []).forEach(function (row) {
        if (!row || row.chainId !== "pulsechain") return;
        const a = String(row.tokenAddress || "").toLowerCase();
        if (a) addrs.add(a);
      });
    });
    return addrs;
  }

  const BOOST_SNAP_MAX_AGE_MS = 20 * 60 * 1000;

  function boostSnapFresh(body) {
    const stamp = (body && (body.delivered || body.updated)) || "";
    const t = Date.parse(stamp);
    if (!Number.isFinite(t)) return false;
    return Date.now() - t <= BOOST_SNAP_MAX_AGE_MS;
  }

  async function readBoostSnapshot() {
    try {
      const res = await fetch("data/snapshots/pulse-raw.json", { cache: "no-store" });
      if (!res.ok) return null;
      const body = await res.json();
      const addrs = collectBoostAddrs([
        body && body.boostsLatest,
        body && body.boostsTop,
        body && body.profiles,
      ]);
      if (!addrs.size) return null;
      return { addrs: addrs, fresh: boostSnapFresh(body) };
    } catch (_) {
      return null;
    }
  }

  async function fetchBoostPulseAddrsLive() {
    const urls = [
      "https://api.dexscreener.com/token-boosts/latest/v1",
      "https://api.dexscreener.com/token-boosts/top/v1",
      "https://api.dexscreener.com/token-profiles/latest/v1",
    ];
    const addrs = new Set();
    await Promise.all(
      urls.map(async function (url) {
        try {
          const res = await fetch(url);
          if (!res.ok) return;
          const data = await res.json();
          collectBoostAddrs([data]).forEach(function (a) {
            addrs.add(a);
          });
        } catch (_) { /* ignore */ }
      })
    );
    return addrs;
  }

  async function fetchBoostPulseAddrs() {
    // Pi snapshot only on the public face. Desk may refresh live.
    const snap = await readBoostSnapshot();
    if (snap && snap.addrs && snap.addrs.size) return Array.from(snap.addrs);
    if (sparkLiveOk()) {
      const live = await fetchBoostPulseAddrsLive();
      if (live.size) return Array.from(live);
    }
    return snap ? Array.from(snap.addrs) : [];
  }

  /** Website drinks Pi snapshots — pulse-tokens + pulse-raw. No live DexScreener on Pages. */
  async function loadFromPi() {
    const byId = new Map();
    let tokens = null;
    let raw = null;
    try {
      const res = await fetch("data/snapshots/pulse-tokens.json", { cache: "no-store" });
      if (res.ok) tokens = await res.json();
    } catch (_) {}
    try {
      const res = await fetch("data/snapshots/pulse-raw.json", { cache: "no-store" });
      if (res.ok) raw = await res.json();
    } catch (_) {}

    function addSnapRow(r) {
      if (!r) return;
      const addr = String(r.address || "").toLowerCase();
      if (!/^0x[a-f0-9]{40}$/.test(addr) || skipFace(addr)) return;
      const pc = r.priceChange || {};
      const windows = {
        m5: Number(pc.m5) || 0,
        h1: Number(pc.h1) || 0,
        h6: Number(pc.h6) || 0,
        h24: Number(pc.h24) || 0,
      };
      const c = windows;
      const spark = [0, c.h24 - c.h6, c.h24 - c.h1, c.h24 - c.m5, c.h24];
      spark._approx = true;
      const symbol = r.symbol || "?";
      const pin = SEED_SET.has(addr);
      const row = {
        id: addr,
        kind: "coin",
        shape: "circle",
        label: symbol,
        name: r.name || symbol,
        symbol: symbol,
        imageUrl: letterAvatar(symbol, pin ? "#1a3a2a" : "#1e2430"),
        href: r.url || "https://dexscreener.com/pulsechain/" + (r.pairAddress || addr),
        liquidity: Number(r.liquidityUsd) || 0,
        volume: Number(r.volumeH24) || 0,
        mcap: 0,
        priceUsd: Number(r.priceUsd) || 0,
        change: windows,
        buys24: 0,
        sells24: 0,
        chainId: "pulsechain",
        address: addr,
        pin: pin,
        pairAddress: String(r.pairAddress || "").toLowerCase(),
        sparkline: spark,
        fromPi: true,
      };
      const prev = byId.get(row.id);
      if (!prev || row.volume + row.liquidity > prev.volume + prev.liquidity) byId.set(row.id, row);
    }

    ((tokens && tokens.rows) || []).forEach(addSnapRow);

    // Seeds always seated from Pi pack address map even if pulse-tokens thin
    try {
      const packRes = await fetch("data/snapshots/ohlcv-pack.json", { cache: "no-store" });
      if (packRes.ok) {
        const pack = await packRes.json();
        Object.keys((pack && pack.byPair) || {}).forEach(function (pair) {
          const body = pack.byPair[pair];
          const addr = String((body && body.address) || "").toLowerCase();
          if (!SEED_SET.has(addr) || byId.has(addr) || skipFace(addr)) return;
          addSnapRow({
            address: addr,
            symbol: (body && body.symbol) || "",
            pairAddress: pair,
            priceUsd: 0,
            liquidityUsd: 0,
            volumeH24: 0,
            priceChange: {},
          });
        });
      }
    } catch (_) {}

    void raw; // boosts used via fetchBoostPulseAddrs → seated after hydrate in board growth
    const rows = Array.from(byId.values());
    rows.sort(function (a, b) {
      if (a.pin !== b.pin) return a.pin ? -1 : 1;
      return b.liquidity - a.liquidity;
    });
    return rows;
  }

  async function load() {
    // Law: Pi fishes; website loads delivered snapshots only (Pages).
    if (!sparkLiveOk()) {
      const rows = await loadFromPi();
      return {
        mode: "coins",
        rows: rows,
        sizeOptions: SIZE_OPTIONS,
        colorOptions: COLOR_OPTIONS,
        filterOptions: FILTER_OPTIONS,
        windowOptions: WINDOW_OPTIONS,
        defaults: { size: "change", color: "change", window: "h24", filter: "all" },
        fetchedAt: Date.now(),
        source: "pi-snapshots",
      };
    }

    const [pulsePairs, searchHits, hub, boostAddrs] = await Promise.all([
      fetchTokens("pulsechain", PULSE_SEEDS),
      fetchSearchPulse(),
      fetchHubPairs(),
      fetchBoostPulseAddrs(),
    ]);

    const discovery = new Set();
    searchHits.forEach(function (h) {
      if (h.addr && !SEED_SET.has(h.addr) && !skipFace(h.addr)) discovery.add(h.addr);
    });
    (hub.addrs || []).forEach(function (a) {
      if (a && !SEED_SET.has(a) && !QUOTE_OK.has(a) && !skipFace(a)) discovery.add(a);
    });
    boostAddrs.forEach(function (a) {
      if (a && !SEED_SET.has(a) && !skipFace(a)) discovery.add(a);
    });

    const uniqueExtra = Array.from(discovery).filter(function (a) {
      return a && !skipFace(a);
    });
    const searchPairs = uniqueExtra.length
      ? await fetchTokens("pulsechain", uniqueExtra)
      : [];

    const byId = new Map();

    function addPair(p, opts) {
      if (!p || p.chainId !== "pulsechain") return;
      const baseAddr = String((p.baseToken && p.baseToken.address) || "").toLowerCase();
      const wantAddr = String((opts && opts.address) || baseAddr).toLowerCase();
      if (skipFace(wantAddr) || skipFace(baseAddr)) return;
      const row = rowFromPair(p, opts);
      if (skipFace(row.address)) return;
      const vol = row.volume || 0;
      if (!row.pin && row.liquidity < 800 && vol < 300) return;
      if (!row.pin && row.liquidity < 400) return;
      const prev = byId.get(row.id);
      if (!prev || row.volume + row.liquidity > prev.volume + prev.liquidity) byId.set(row.id, row);
    }

    pulsePairs.forEach(function (hit) {
      addPair(hit.pair, { address: hit.address });
    });
    searchPairs.forEach(function (hit) {
      addPair(hit.pair, { address: hit.address });
    });
    searchHits.forEach(function (h) {
      if (h.pair) addPair(h.pair, h.addr ? { address: h.addr } : undefined);
    });
    (hub.pairs || []).forEach(function (p) {
      const base = String((p.baseToken && p.baseToken.address) || "").toLowerCase();
      if (!base || QUOTE_OK.has(base)) return;
      addPair(p, { address: base });
    });

    const rows = Array.from(byId.values());
    rows.sort(function (a, b) {
      if (a.pin !== b.pin) return a.pin ? -1 : 1;
      return b.liquidity - a.liquidity;
    });

    return {
      mode: "coins",
      rows: rows,
      sizeOptions: SIZE_OPTIONS,
      colorOptions: COLOR_OPTIONS,
      filterOptions: FILTER_OPTIONS,
      windowOptions: WINDOW_OPTIONS,
      defaults: { size: "change", color: "change", window: "h24", filter: "all" },
      fetchedAt: Date.now(),
      source: "desk-live",
    };
  }

  function activeLiquidity(row) {
    const liq = Math.max(0, row.liquidity || 0);
    const vol = Math.max(0, row.volume || 0);
    // Soft-cap idle locked liquidity so one quiet pool can't erase the board
    const cap = Math.max(80000, vol * 30);
    return Math.min(liq, cap);
  }

  function rawMetric(row, metric, window) {
    if (metric === "mcap") return Math.max(0, row.mcap || 0);
    if (metric === "volume") return Math.max(0, row.volume || 0);
    if (metric === "change") return Math.abs(Number(row.change && row.change[window]) || 0);
    return activeLiquidity(row);
  }

  function sizeValue(row, metric, window) {
    return rawMetric(row, metric, window);
  }

  function cohortMax(rows, metric, window) {
    let pulse = 0;
    rows.forEach(function (r) {
      pulse = Math.max(pulse, rawMetric(r, metric, window));
    });
    return { pulse: pulse, major: 0 };
  }

  function colorValue(row, _metric, window) {
    return Number(row.change && row.change[window]) || 0;
  }

  function filterRows(rows, filter, window) {
    if (filter === "cores") {
      return rows.filter(function (r) { return r.pin || r.tier === "core"; });
    }
    if (filter === "gainers") {
      return rows.filter(function (r) { return (Number(r.change && r.change[window]) || 0) > 0; });
    }
    if (filter === "losers") {
      return rows.filter(function (r) { return (Number(r.change && r.change[window]) || 0) < 0; });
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
      " · liq " +
      F.money(row.liquidity) +
      " · vol " +
      F.money(row.volume)
    );
  }

  function sparkFromWindows(change) {
    const c = change || {};
    const h24 = Number(c.h24) || 0;
    const h6 = Number(c.h6) || 0;
    const h1 = Number(c.h1) || 0;
    const m5 = Number(c.m5) || 0;
    // Rough path until real OHLCV lands — mark as approx
    const pts = [0, h24 - h6, h24 - h1, h24 - m5, h24];
    pts._approx = true;
    return pts;
  }

  const sparkCache = Object.create(null);
  const sparkFailAt = Object.create(null);
  const sparkRefreshAt = Object.create(null);
  const SPARK_STORE_KEY = "bubbles-ohlcv-v3";
  // Fresh vs stale-while-revalidate — never throw away usable charts on reopen
  const SPARK_STORE_TTL = 12 * 60 * 60 * 1000;
  const SPARK_STALE_MAX = 7 * 24 * 60 * 60 * 1000;
  const SPARK_FAIL_TTL = 75 * 1000;
  const SPARK_REFRESH_GAP = 90 * 1000;

  function storageBucket() {
    try {
      if (window.localStorage) return window.localStorage;
    } catch (_) {}
    try {
      if (window.sessionStorage) return window.sessionStorage;
    } catch (_) {}
    return null;
  }

  function readSparkStore(allowStale) {
    const bag = storageBucket();
    if (!bag) return Object.create(null);
    try {
      const raw = bag.getItem(SPARK_STORE_KEY);
      if (!raw) return Object.create(null);
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return Object.create(null);
      const now = Date.now();
      const maxAge = allowStale ? SPARK_STALE_MAX : SPARK_STORE_TTL;
      const out = Object.create(null);
      Object.keys(parsed).forEach(function (k) {
        const hit = parsed[k];
        if (
          hit &&
          hit.at &&
          now - hit.at < maxAge &&
          Array.isArray(hit.closes) &&
          hit.closes.length >= 12
        ) {
          out[k] = hit;
        }
      });
      return out;
    } catch (_) {
      return Object.create(null);
    }
  }

  function writeSparkStore(store) {
    const bag = storageBucket();
    if (!bag) return;
    try {
      bag.setItem(SPARK_STORE_KEY, JSON.stringify(store));
    } catch (_) {
      try {
        const keys = Object.keys(store || {}).sort(function (a, b) {
          return (store[b].at || 0) - (store[a].at || 0);
        });
        const slim = Object.create(null);
        keys.slice(0, 200).forEach(function (k) {
          slim[k] = store[k];
        });
        bag.setItem(SPARK_STORE_KEY, JSON.stringify(slim));
      } catch (_) {}
    }
  }

  function sparkCacheKeysForRow(row) {
    const keys = [];
    const pair = String((row && row.pairAddress) || "").toLowerCase();
    const token = String((row && row.address) || "").toLowerCase();
    const alts = (row && Array.isArray(row.altPairs) ? row.altPairs : []) || [];
    if (/^0x[a-f0-9]{40}$/.test(pair)) keys.push(pair);
    alts.forEach(function (p) {
      const k = String(p || "").toLowerCase();
      if (/^0x[a-f0-9]{40}$/.test(k) && keys.indexOf(k) < 0) keys.push(k);
    });
    if (/^0x[a-f0-9]{40}$/.test(token)) keys.push("tok:" + token);
    return keys;
  }

  /**
   * Public Pages / non-desk hosts: charts come from the Pi snapshot pack only.
   * Live Gecko / Dex OHLCV thrash is blocked there — it rate-limits and starves Corr.
   * Local desk (127.0.0.1 / localhost) may still use /api + optional live fill.
   */
  function sparkLiveOk() {
    try {
      const h = String((location && location.hostname) || "").toLowerCase();
      return h === "127.0.0.1" || h === "localhost" || h === "::1";
    } catch (_) {
      return false;
    }
  }

  let packWarmPromise = null;
  function ensureSnapshotPackWarm() {
    if (packWarmPromise) return packWarmPromise;
    packWarmPromise = (async function () {
      try {
        const res = await fetch("data/snapshots/ohlcv-pack.json", { cache: "no-store" });
        if (!res.ok) return null;
        const data = await res.json();
        const map = (data && data.byPair) || {};
        const store = readSparkStore(true);
        Object.keys(map).forEach(function (pair) {
          const body = map[pair];
          const closes = body && Array.isArray(body.closes) ? body.closes : null;
          if (!closes || closes.length < 12) return;
          rememberSpark(pair, closes, store);
          const addr = String((body && body.address) || "").toLowerCase();
          if (/^0x[a-f0-9]{40}$/.test(addr)) rememberSpark("tok:" + addr, closes, store);
        });
        return map;
      } catch (_) {
        return null;
      }
    })();
    return packWarmPromise;
  }

  /** Attach saved OHLCV onto rows so Corr can paint without waiting on the network. */
  function hydrateSparks(rows) {
    const list = rows || [];
    const store = readSparkStore(true);
    let n = 0;
    list.forEach(function (row) {
      if (!row) return;
      if (row.sparkline && row.sparkline.length >= 12 && !row.sparkline._approx) return;
      const ref = Number(row.priceUsd) || 0;
      const keys = sparkCacheKeysForRow(row);
      for (let i = 0; i < keys.length; i++) {
        const k = keys[i];
        let closes = sparkCache[k];
        if (!(closes && closes.length >= 12)) {
          const hit = store[k];
          if (hit && hit.closes && hit.closes.length >= 12) {
            closes = hit.closes;
            sparkCache[k] = closes;
          }
        }
        if (closes && closes.length >= 12 && closesMatchRef(closes, ref)) {
          row.sparkline = closes;
          n++;
          return;
        }
      }
    });
    return n;
  }

  /** Apply a byPair closes map onto rows; returns how many rows got real sparks. */
  function applyOhlcvMap(byPair, list, store, opts) {
    opts = opts || {};
    const trustPack = !!opts.trustPack || !sparkLiveOk();
    let n = 0;
    const map = byPair || {};
    // Token → pack row (Pump / premiere often remint a different pool than the pack key)
    const byAddr = Object.create(null);
    Object.keys(map).forEach(function (pairKey) {
      const body = map[pairKey];
      const addr = String((body && body.address) || "").toLowerCase();
      if (/^0x[a-f0-9]{40}$/.test(addr) && !byAddr[addr]) {
        byAddr[addr] = { pairKey: pairKey, body: body };
      }
    });
    (list || []).forEach(function (row) {
      if (!row) return;
      if (row.sparkline && row.sparkline.length >= 12 && !row.sparkline._approx) return;
      const pair = String(row.pairAddress || "").toLowerCase();
      const tok = String(row.address || "").toLowerCase();
      let body = /^0x[a-f0-9]{40}$/.test(pair) ? map[pair] : null;
      let rememberAs = pair;
      if (!(body && Array.isArray(body.closes) && body.closes.length >= 12) && /^0x[a-f0-9]{40}$/.test(tok) && byAddr[tok]) {
        body = byAddr[tok].body;
        rememberAs = /^0x[a-f0-9]{40}$/.test(pair) ? pair : byAddr[tok].pairKey;
      }
      const closes = body && Array.isArray(body.closes) ? body.closes : null;
      if (!closes || closes.length < 12) return;
      if (/^0x[a-f0-9]{40}$/.test(rememberAs)) rememberSpark(rememberAs, closes, store);
      if (/^0x[a-f0-9]{40}$/.test(tok)) rememberSpark("tok:" + tok, closes, store);
      const ref = Number(row.priceUsd) || 0;
      // Pi pack is the site backend — don't reject it for a drifted Dex USD tick on Pages.
      if (!trustPack && !closesMatchRef(closes, ref)) return;
      row.sparkline = closes;
      n++;
    });
    return n;
  }

  /** Pages + desk: Pi-delivered pack under data/snapshots (no live Gecko). */
  async function hydrateFromSnapshotPack(rows) {
    const list = rows || [];
    try {
      const map = (await ensureSnapshotPackWarm()) || {};
      if (!Object.keys(map).length) return 0;
      return applyOhlcvMap(map, list, readSparkStore(true), { trustPack: true });
    } catch (_) {
      return 0;
    }
  }

  /** One-shot warm — prefer Pi snapshot pack, then local desk disk API. */
  async function hydrateFromDeskDisk(rows) {
    const list = rows || [];
    let n = await hydrateFromSnapshotPack(list);
    const need = [];
    const byPair = Object.create(null);
    list.forEach(function (row) {
      if (!row) return;
      if (row.sparkline && row.sparkline.length >= 12 && !row.sparkline._approx) return;
      const pair = String(row.pairAddress || "").toLowerCase();
      if (!/^0x[a-f0-9]{40}$/.test(pair)) return;
      if (!byPair[pair]) {
        byPair[pair] = [];
        need.push(pair);
      }
      byPair[pair].push(row);
    });
    if (!need.length) return n;
    const store = readSparkStore(true);
    for (let i = 0; i < need.length; i += 80) {
      const chunk = need.slice(i, i + 80);
      try {
        const res = await fetch(
          "/api/pool-ohlcv-disk?pairs=" + encodeURIComponent(chunk.join(","))
        );
        if (!res.ok) continue;
        const data = await res.json();
        const map = (data && data.byPair) || {};
        Object.keys(map).forEach(function (pair) {
          const body = map[pair];
          const closes = body && Array.isArray(body.closes) ? body.closes : null;
          if (!closes || closes.length < 12) return;
          rememberSpark(pair, closes, store);
          (byPair[pair] || []).forEach(function (row) {
            const ref = Number(row.priceUsd) || 0;
            if (!closesMatchRef(closes, ref)) return;
            if (!(row.sparkline && row.sparkline.length >= 12 && !row.sparkline._approx)) {
              row.sparkline = closes;
              n++;
            }
          });
        });
      } catch (_) {
        /* desk-only helper / Pages has no /api */
      }
    }
    return n;
  }

  /** Background-fill top pairs so the next Corr open is instant. */
  function warmSparks(rows, limit) {
    const list = (rows || []).slice(0, Math.max(0, limit || 40));
    // Public face: warm from Pi pack only — never open a live OHLCV crawl.
    if (!sparkLiveOk()) {
      hydrateFromSnapshotPack(list).catch(function () {});
      return;
    }
    let i = 0;
    function next() {
      if (i >= list.length) return;
      const row = list[i++];
      if (!row || !(row.pairAddress || row.address)) {
        setTimeout(next, 0);
        return;
      }
      if (row.sparkline && row.sparkline.length >= 12 && !row.sparkline._approx) {
        setTimeout(next, 0);
        return;
      }
      fetchPoolSpark(row.pairAddress || row.address, {
        token: row.address,
        priceUsd: row.priceUsd,
        altPairs: row.altPairs || [],
      })
        .then(function (pts) {
          if (pts && pts.length >= 12) row.sparkline = pts;
        })
        .catch(function () {})
        .then(function () {
          setTimeout(next, 40);
        });
    }
    setTimeout(next, 200);
  }

  function closesFromOhlcvList(list) {
    const rows = (list || []).slice();
    if (rows.length >= 2) {
      const t0 = Number(rows[0] && rows[0][0]);
      const t1 = Number(rows[rows.length - 1] && rows[rows.length - 1][0]);
      if (Number.isFinite(t0) && Number.isFinite(t1) && t0 > t1) rows.reverse();
    }
    return rows
      .map(function (row) {
        return Number(row && row[4]);
      })
      .filter(function (n) {
        return Number.isFinite(n) && n > 0;
      });
  }

  /** Last close must sit near Dex USD — catches stable-side pool OHLCV (~$1 vs tiny token). */
  function closesMatchRef(closes, priceUsd) {
    const ref = Number(priceUsd);
    // Missing ref used to return true and admit junk (~$1 legs). Fail closed.
    if (!(ref > 0) || !closes || !closes.length) return false;
    const last = Number(closes[closes.length - 1]);
    if (!(last > 0)) return false;
    const ratio = last / ref;
    return ratio >= 0.05 && ratio <= 20;
  }

  function rememberSpark(cacheKey, closes, store) {
    sparkCache[cacheKey] = closes;
    store[cacheKey] = { at: Date.now(), closes: closes };
    writeSparkStore(store);
    return closes;
  }

  async function fetchPoolSpark(pairAddress, opts) {
    opts = opts || {};
    const key = String(pairAddress || "").toLowerCase();
    const token = String(opts.token || opts.address || "").toLowerCase();
    const ref = Number(opts.priceUsd) || 0;
    const alts = Array.isArray(opts.altPairs) ? opts.altPairs : [];
    const liveOk = sparkLiveOk() && !opts.packOnly;
    const pairs = [key]
      .concat(alts)
      .map(function (p) {
        return String(p || "").toLowerCase();
      })
      .filter(function (p, i, arr) {
        return /^0x[a-f0-9]{40}$/.test(p) && arr.indexOf(p) === i;
      });

    if (!pairs.length && !/^0x[a-f0-9]{40}$/.test(token)) return null;

    const cacheKey = pairs[0] || "tok:" + token;
    function acceptCached(closes) {
      if (!(closes && closes.length >= 12)) return null;
      // Pages trusts Pi/local cache; desk still guards against wrong-side pools.
      if (liveOk && !closesMatchRef(closes, ref)) return null;
      return closes;
    }
    if (acceptCached(sparkCache[cacheKey])) return sparkCache[cacheKey];
    if (/^0x[a-f0-9]{40}$/.test(token) && acceptCached(sparkCache["tok:" + token])) {
      return sparkCache["tok:" + token];
    }
    if (sparkFailAt[cacheKey] && Date.now() - sparkFailAt[cacheKey] < SPARK_FAIL_TTL) return null;

    // Public site: load Pi pack into cache, then stop — no Gecko / Dex OHLCV crawl.
    if (!liveOk) {
      await ensureSnapshotPackWarm();
      if (acceptCached(sparkCache[cacheKey])) return sparkCache[cacheKey];
      if (/^0x[a-f0-9]{40}$/.test(token) && acceptCached(sparkCache["tok:" + token])) {
        return sparkCache["tok:" + token];
      }
      const storePack = readSparkStore(true);
      const hitPack = storePack[cacheKey] || (token ? storePack["tok:" + token] : null);
      if (hitPack && acceptCached(hitPack.closes)) {
        sparkCache[cacheKey] = hitPack.closes;
        return hitPack.closes;
      }
      return null;
    }

    const storeFresh = readSparkStore(false);
    const storeStale = readSparkStore(true);
    const hit = storeFresh[cacheKey] || storeStale[cacheKey];
    if (
      hit &&
      hit.at &&
      Array.isArray(hit.closes) &&
      hit.closes.length >= 12 &&
      closesMatchRef(hit.closes, ref)
    ) {
      sparkCache[cacheKey] = hit.closes;
      const age = Date.now() - hit.at;
      const shortMonth = hit.closes.length < 400;
      // Stale-while-revalidate: paint now, refresh quietly (also refill week-only → ~30d)
      if (age >= SPARK_STORE_TTL || shortMonth) {
        const lastKick = sparkRefreshAt[cacheKey] || 0;
        if (Date.now() - lastKick > SPARK_REFRESH_GAP) {
          sparkRefreshAt[cacheKey] = Date.now();
          refreshSparkNetwork(pairs, token, ref, cacheKey).catch(function () {});
        }
      }
      return hit.closes;
    }

    async function fromPoolProxy(pair) {
      const url =
        "/api/pool-ohlcv?pair=" +
        encodeURIComponent(pair) +
        (ref > 0 ? "&ref=" + encodeURIComponent(String(ref)) : "");
      const res = await fetch(url);
      if (!res.ok) return null;
      const data = await res.json();
      if (!data || data.ok === false || !Array.isArray(data.closes) || data.closes.length < 12) return null;
      const closes = data.closes.filter(function (n) {
        return Number.isFinite(n) && n > 0;
      });
      return closesMatchRef(closes, ref) ? closes : null;
    }

    async function fromTokenProxy() {
      if (!/^0x[a-f0-9]{40}$/.test(token)) return null;
      const url =
        "/api/token-ohlcv?token=" +
        encodeURIComponent(token) +
        (ref > 0 ? "&ref=" + encodeURIComponent(String(ref)) : "");
      const res = await fetch(url);
      if (!res.ok) return null;
      const data = await res.json();
      if (!data || data.ok === false || !Array.isArray(data.closes) || data.closes.length < 12) return null;
      const closes = data.closes.filter(function (n) {
        return Number.isFinite(n) && n > 0;
      });
      return closesMatchRef(closes, ref) ? closes : null;
    }

    async function fromGeckoPool(pair) {
      const url =
        "https://api.geckoterminal.com/api/v2/networks/pulsechain/pools/" +
        pair +
        "/ohlcv/hour?aggregate=1&limit=1000";
      for (let attempt = 0; attempt < 3; attempt++) {
        const res = await fetch(url);
        if (res.status === 429) {
          await new Promise(function (r) {
            setTimeout(r, 700 * (attempt + 1));
          });
          continue;
        }
        if (!res.ok) return null;
        const data = await res.json();
        const list =
          (data && data.data && data.data.attributes && data.data.attributes.ohlcv_list) || [];
        const closes = closesFromOhlcvList(list);
        if (closes.length < 12) return null;
        return closesMatchRef(closes, ref) ? closes : null;
      }
      return null;
    }

    try {
      const closes = await refreshSparkNetwork(pairs, token, ref, cacheKey);
      return closes;
    } catch (_) {
      sparkFailAt[cacheKey] = Date.now();
      return null;
    }

    async function refreshSparkNetwork(pairList, tok, priceRef, ck) {
      let closes = null;
      // Pool first (fast when cached). Token USD is fallback — free Gecko often 401s it
      // and each miss still burns the paced proxy queue.
      for (let i = 0; !closes && i < pairList.length; i++) {
        try {
          closes = await fromPoolProxy(pairList[i]);
        } catch (_) {
          closes = null;
        }
      }
      // Token OHLCV is slow / often 401 — opt-in only. Fail per token, never a global latch
      // (one bad pair used to set tok-dead and starve the whole Corr board for ~75s).
      const tokFailKey = tok ? "tok:" + tok : "";
      if (!closes && opts.allowToken && tok && !(tokFailKey && sparkFailAt[tokFailKey])) {
        try {
          closes = await fromTokenProxy();
          if (!closes && tokFailKey) sparkFailAt[tokFailKey] = Date.now();
        } catch (_) {
          if (tokFailKey) sparkFailAt[tokFailKey] = Date.now();
          closes = null;
        }
      }
      for (let i = 0; !closes && i < pairList.length; i++) {
        closes = await fromGeckoPool(pairList[i]);
      }
      if (!closes || closes.length < 12) {
        sparkFailAt[ck] = Date.now();
        return null;
      }
      return rememberSpark(ck, closes, storeStale);
    }
  }

  function inspect(row, window) {
    const F = global.BubblesFormat;
    const ch = Number(row.change && row.change[window]) || 0;
    const stats = [
      { k: "Price", v: row.priceUsd ? "$" + Number(row.priceUsd).toPrecision(4) : "—" },
      { k: window.toUpperCase(), v: F.pct(ch), cls: ch >= 0 ? "up" : "down" },
      { k: "Liquidity", v: F.money(row.liquidity) },
      { k: "Volume 24h", v: F.money(row.volume) },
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
    const spark =
      row.sparkline && row.sparkline.length > 4 && !row.sparkline._approx
        ? row.sparkline
        : sparkFromWindows(row.change);
    return {
      title: row.symbol,
      sub: row.name + " · PulseChain · DexScreener",
      imageUrl: row.imageUrl,
      href: row.href,
      linkLabel: "DexScreener ↗",
      sparkline: spark,
      stats: stats,
      _pairAddress: row.pairAddress || "",
      _token: row.address || "",
      _priceUsd: row.priceUsd || 0,
    };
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
    const win = String(windowKey || "h24").toUpperCase();
    return "DexScreener books · Size = " + size + " · Color = " + win + " % (green up / red down)";
  }

  function movers(rows, window, n) {
    return rows
      .slice()
      .sort(function (a, b) {
        return Math.abs(Number(b.change && b.change[window]) || 0) - Math.abs(Number(a.change && a.change[window]) || 0);
      })
      .slice(0, n || 5);
  }

  const WANT_STORE_KEY = "bubbles-chart-wants-v1";
  const wantPosted = Object.create(null);

  function readWantStore() {
    try {
      const bag = global.localStorage;
      if (!bag) return [];
      const raw = JSON.parse(bag.getItem(WANT_STORE_KEY) || "[]");
      return Array.isArray(raw) ? raw : [];
    } catch (_) {
      return [];
    }
  }

  function writeWantStore(list) {
    try {
      const bag = global.localStorage;
      if (!bag) return;
      bag.setItem(WANT_STORE_KEY, JSON.stringify((list || []).slice(-200)));
    } catch (_) {}
  }

  /**
   * Summon chart data for a coin we are not holding yet.
   * Desk: POST /api/want-chart → local fish + wants.json for Pi.
   * Pages: stash want locally; next Pi summon/deliver picks it up from the desk bridge.
   */
  function requestChart(opts) {
    opts = opts || {};
    const address = String(opts.address || opts.token || "").toLowerCase();
    const pairAddress = String(opts.pairAddress || opts.pair || "").toLowerCase();
    const symbol = String(opts.symbol || "");
    if (!/^0x[a-f0-9]{40}$/.test(address) && !/^0x[a-f0-9]{40}$/.test(pairAddress)) {
      return Promise.resolve({ ok: false, queued: false });
    }
    const key = pairAddress || address;
    const entry = {
      address: /^0x[a-f0-9]{40}$/.test(address) ? address : "",
      pairAddress: /^0x[a-f0-9]{40}$/.test(pairAddress) ? pairAddress : "",
      symbol: symbol,
      at: new Date().toISOString(),
    };
    const list = readWantStore().filter(function (w) {
      const k = String((w && (w.pairAddress || w.address)) || "").toLowerCase();
      return k && k !== key;
    });
    list.push(entry);
    writeWantStore(list);

    if (wantPosted[key] && Date.now() - wantPosted[key] < 60 * 1000) {
      return Promise.resolve({ ok: true, queued: true, deduped: true });
    }
    wantPosted[key] = Date.now();

    return fetch("/api/want-chart", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(entry),
    })
      .then(function (res) {
        if (!res.ok) return { ok: false, queued: true, local: true };
        return res.json();
      })
      .catch(function () {
        // Pages has no desk API — local want still matters once the bridge runs.
        return { ok: true, queued: true, local: true };
      });
  }

  global.BubblesCoins = {
    load: load,
    sizeValue: sizeValue,
    rawMetric: rawMetric,
    rawMetric: rawMetric,
    cohortMax: cohortMax,
    colorValue: colorValue,
    filterRows: filterRows,
    searchMatch: searchMatch,
    hoverText: hoverText,
    inspect: inspect,
    legend: legend,
    changeOf: changeOf,
    movers: movers,
    letterAvatar: letterAvatar,
    fetchPoolSpark: fetchPoolSpark,
    hydrateSparks: hydrateSparks,
    hydrateFromDeskDisk: hydrateFromDeskDisk,
    hydrateFromSnapshotPack: hydrateFromSnapshotPack,
    warmSparks: warmSparks,
    sparkLiveOk: sparkLiveOk,
    requestChart: requestChart,
    WINDOW_OPTIONS: WINDOW_OPTIONS,
  };
  if (global.BubblesAdapter) global.BubblesAdapter.register("coins", global.BubblesCoins);
})(window);
