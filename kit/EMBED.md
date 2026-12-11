# Bubbles kit — embed / replace

One pack. Many faces. **Do not fork** Hex Channels or Sandbox bubbles again — point them at this kit.

## Public pieces

| Path | Role |
|------|------|
| `kit/format.js` | Money / % / compact |
| `kit/pack.js` | Force pack, drag, pop, soft refresh |
| `kit/pack-paint.js` | Soap coins + creator hexes |
| `kit/adapter.js` | Mode registry + contract |
| `kit/pack.css` | Stage + node chrome only |
| `adapters/*.js` | Pulse / Global / Pump Tires / Creators |
| `vendor/d3.min.js` | Vendored D3 (no CDN SPOF) |

## Drop-in (any dark HTML face)

```html
<link rel="stylesheet" href="/bubbles/kit/pack.css">
<div id="stage"><svg id="field"></svg></div>
<script src="/bubbles/vendor/d3.min.js"></script>
<script src="/bubbles/kit/format.js"></script>
<script src="/bubbles/kit/adapter.js"></script>
<script src="/bubbles/kit/pack.js"></script>
<script src="/bubbles/kit/pack-paint.js"></script>
<!-- only the adapters this face needs -->
<script src="/bubbles/adapters/creators.js"></script>
<script>
  const pack = new BubblesPack({
    svg: "#field",
    stage: document.getElementById("stage"),
    onHover: (row) => { /* inspector */ },
    onOpen: (row) => { if (row?.href) window.open(row.href, "_blank", "noopener"); },
  });
  BubblesCreators.load().then((bundle) => {
    pack.setNodes(
      bundle.rows,
      (d) => BubblesCreators.sizeValue(d, "subs"),
      (d) => BubblesCreators.colorValue(d)
    );
  });
</script>
```

`BubblesPack` also accepts `svg: element` or a CSS selector string.

## Replace map (site)

| Old face | Swap to |
|----------|---------|
| `/hex-channels/` | Creators adapter + this pack (retire hex-channels `app.js` physics) |
| Pulse Sandbox bubbles HTML | Coins adapter + this pack |
| BroPulse thin bubble stage | Same kit, Pulse adapter |
| This product (`/bubbles/`) | Full face: `app.js` + all adapters |

## DexScreener batch law

DexScreener `/latest/dex/tokens/` accepts **at most 30 addresses per request**. Bubbles is built around that:

| Constant | Value | Meaning |
|----------|-------|---------|
| `BubblesDexBatch.SIZE` | 30 | One upstream request |
| `WAVE.open` | 30 | Cold / single-batch face |
| `WAVE.pack` | 60 | Corr + denser Pulse (2 requests) |
| `WAVE.wide` | 120 | Pump crawl (4 requests) |

Use `kit/dex-batch.js` — do not re-copy `i += 30` loops in adapters.

## Rules

- Position is layout only — size + color + label carry meaning.
- Adapters never touch SVG; pack never fetches markets.
- Live/Soon only from fresh scrape (creators adapter already gates this).
- No second force engine. No CoinGecko CDN widget wrap.
- Market pulls that use Dex token URLs go through `BubblesDexBatch`.
