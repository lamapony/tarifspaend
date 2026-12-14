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

Data refresh: `.github/workflows/data-refresh.yml` re-fetches every Monday and on 1 January, 1 April and 1 October,
re-runs every check and opens (or updates) one PR from `data-refresh/auto`. It never deploys. It needs the repository
setting **Settings > Actions > General > Workflow permissions > "Allow GitHub Actions to create and approve pull
requests"**; without it `gh pr create` fails with HTTP 403. Between refreshes the site decides which tariff is in force
on the visitor's own Danish date (rows up to about a year ahead are in the snapshot) and says so when the snapshot is
more than 10 days old.

Docs: `docs/STATUS.md` (what was verified live, cross-checks, gaps), `docs/MODEL.md` (formula, constants, sources),
`PRODUCT.md`, `DESIGN.md`.

Data: Contains data used pursuant to 'Conditions for use of Danish public-sector data' from the Energi Data Service
portal (www.energidataservice.dk). Tarifspænd is independent and not endorsed by Energinet or any grid company.
