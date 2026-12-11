/* DexScreener token pulls — designed around the 30-address request cap. */
(function (global) {
  /** Hard upstream limit: /latest/dex/tokens/{a,b,…} accepts at most 30 addresses. */
  const SIZE = 30;

  /** Product waves = multiples of SIZE (open face → denser boards). */
  const WAVE = {
    open: SIZE, // 1 request — cold board
    pack: SIZE * 2, // 2 requests — Pulse corr / denser pack
    wide: SIZE * 4, // 4 requests — Pump-wide crawl
  };

  function chunkAddresses(addresses, size) {
    const n = size || SIZE;
    const list = (addresses || []).filter(Boolean);
    const chunks = [];
    for (let i = 0; i < list.length; i += n) {
      chunks.push(list.slice(i, i + n));
    }
    return chunks;
  }

  function defaultPairScore(p) {
    const liq = Number(p && p.liquidity && p.liquidity.usd) || 0;
    const vol = Number(p && p.volume && p.volume.h24) || 0;
    return liq * 2 + vol;
  }

  /**
   * Fetch DexScreener pairs for many token addresses in SIZE batches.
   * @param {string[]} addresses
   * @param {{ chainId?: string, sides?: "base"|"both", pairScore?: Function }} opts
   * @returns {Promise<Map<string, object>>} lowercased token address → best pair
   */
  async function fetchBestPairsByToken(addresses, opts) {
    const o = opts || {};
    const chainId = o.chainId == null ? "pulsechain" : o.chainId;
    const sides = o.sides === "both" ? "both" : "base";
    const score = typeof o.pairScore === "function" ? o.pairScore : defaultPairScore;
    const chunks = chunkAddresses(addresses, SIZE);
    const parts = await Promise.all(
      chunks.map(async function (chunk) {
        try {
          const res = await fetch(
            "https://api.dexscreener.com/latest/dex/tokens/" + chunk.join(",")
          );
          if (!res.ok) return [];
          const data = await res.json();
          return data.pairs || [];
        } catch (_) {
          return [];
        }
      })
    );

    const byAddr = new Map();
    parts.forEach(function (pairs) {
      pairs.forEach(function (p) {
        if (!p) return;
        if (chainId && p.chainId !== chainId) return;
        const base = String((p.baseToken && p.baseToken.address) || "").toLowerCase();
        const quote = String((p.quoteToken && p.quoteToken.address) || "").toLowerCase();
        const keys = sides === "both" ? [base, quote] : [base];
        keys.forEach(function (a) {
          if (!a) return;
          const prev = byAddr.get(a);
          if (!prev || score(p) > score(prev)) byAddr.set(a, p);
        });
      });
    });
    return byAddr;
  }

  function waveCount(n) {
    const x = Number(n) || 0;
    return Math.max(0, Math.ceil(x / SIZE));
  }

  global.BubblesDexBatch = {
    SIZE: SIZE,
    WAVE: WAVE,
    chunkAddresses: chunkAddresses,
    fetchBestPairsByToken: fetchBestPairsByToken,
    waveCount: waveCount,
    pairScore: defaultPairScore,
  };
})(window);
