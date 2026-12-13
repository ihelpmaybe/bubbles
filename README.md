# Bubbles

One reusable **pack kit** for PulseChain coins, global markets, Pump.tires graduates, and HEX / Pulse creators.

Not financial advice. Live face: https://ihelpmaybe.github.io/bubbles/

## Architecture

```
kit/          PackSurface + paint + format + adapter registry   ← embed this
adapters/     coins · global · pumptires · creators             ← data only
app.js        This product’s chrome (tabs, inspector, footer)
EMBED.md      How Hex Channels / Sandbox / BroPulse swap onto the kit
```

Position is layout only. Size + color + label carry meaning.

DexScreener allows **30 token addresses per request**. The kit batches in waves of 30 / 60 / 120 (`kit/dex-batch.js`) so the board can grow without pretending one call can see the whole chain.

## Run locally

```bash
node _serve.js
```

Open `http://127.0.0.1:4177/`.

## Modes

| Tab | Adapter | Size default | Color |
|-----|---------|--------------|-------|
| Pulse | `adapters/coins.js` | Liquidity | Performance % |
| Pump Tires | `adapters/pumptires.js` | Volume | Performance % |
| Global | `adapters/global.js` | Market cap | Performance % |
| HEX Creators | `adapters/creators.js` | Subs / live priority | Live state (fresh scrape only) |

## Views (same data)

| Rail | Renderer |
|------|----------|
| Bubbles | force pack (`kit/pack.js`) |
| Heat | dark squarified treemap (`kit/heatmap.js`) |
| Corr | TradeCanvas `MatrixChart` dark + local fallback (`kit/correlation.js`) |

## Embed

See [`kit/EMBED.md`](kit/EMBED.md). Load `kit/pack.js` + `kit/pack-paint.js` + the adapters you need — do not fork another force engine.

## Controls

- **Size / Window / Filter / Search** (`/` focuses search)
- **Pop** — click bursts; off = open chart (phones: tap selects)
- **↻** — refresh current tab only (URL hash keeps mode)

## Pi data store

The Pi fishes upstream APIs. The public site only loads delivered snapshots (no live DexScreener on Pages).

Two pools on purpose:

| Face | Timeframe | Snapshot |
|------|-----------|----------|
| Bubbles / Heat | Intraday / 24h board | `pulse-raw.json`, `pulse-tokens.json` |
| Correlation | Weekly / monthly paths | `ohlcv-pack.json` (hourly closes) |
| Global | Markets | `global-latest.json` |

Corr defaults to **weekly** (monthly available). Daily lookback is not the primary Corr path — that board is not the same job as the bubble map.

Fish: `raspberry-pi/bubbles-data/fetch-snapshots.mjs` (light timer; OHLCV gap-only, polite).

Deliver:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File raspberry-pi/bubbles-data/deliver-to-bubbles.ps1
```

Local desk: `node _serve.js`. The Pi is not a public API.
