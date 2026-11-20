# Tarifspænd

Static, Danish, mobile-first tool: what one kWh costs hour by hour for a chosen Danish grid company (netselskab),
where the krone goes (spot, nettarif, Energinet, elafgift, moms), what moving a load out of 17:00–21:00 is worth,
and how all grid companies rank on their household tariff. All figures come from Energinet's Energi Data Service.

Next.js 15 static export (`out/`, Cloudflare Pages compatible), React 19, TypeScript, Tailwind 4. No server, no
cookies, no analytics, no third-party requests.

```bash
npm ci
npm run data        # fetch from Energi Data Service into data/ (sequential, honours HTTP 429)
npm run data:check  # sanity asserts on the committed JSON
npm run data:build  # compact client JSON into public/data/ (runs before build and test)
npm run dev
npm run lint && npm run typecheck && npm test
npm run build && npm start   # serves out/ on :3000
npm run e2e
```

Docs: `docs/STATUS.md` (what was verified live, cross-checks, gaps), `docs/MODEL.md` (formula, constants, sources),
`PRODUCT.md`, `DESIGN.md`.

Data: Contains data used pursuant to 'Conditions for use of Danish public-sector data' from the Energi Data Service
portal (www.energidataservice.dk). Tarifspænd is independent and not endorsed by Energinet or any grid company.
