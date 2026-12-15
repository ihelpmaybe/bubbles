# Security

## Reporting

If you find a security issue in Bubbles or related ihelpmaybe public faces, open a
[GitHub security advisory](https://github.com/ihelpmaybe/bubbles/security/advisories/new)
or use the contact path on the live hub. Please do not post exploit details in public issues.

## Scope

Bubbles is a **read-only** pack map (Pulse coins, global markets, Pump Tires graduates,
HEX / Pulse creators). It fetches market data over HTTPS (for example DexScreener) and
renders a static GitHub Pages face. It does **not** custody keys, connect wallets, or
broadcast transactions.

| In scope | Out of scope |
|----------|--------------|
| XSS / injection in the public Pages face | Third-party DexScreener / market API outages |
| Secrets or private paths in the client tree | Social engineering of tip jars |
| Dependency CVEs in `package-lock.json` | Unofficial scraper data accuracy |

## Expectations

- No secrets in the client bundle or public Pages tree.
- Treat third-party market APIs as untrusted input.
- Not financial advice. Unofficial — not PulseChain or HEX.

## Response

Reports that affect the live public face are prioritized. Acknowledgement follows as soon as practical.
