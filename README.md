# Shwoop website

Static site for https://shwoop.live. Only `docs/` is published (GitHub Pages).

- `docs/` the site (HTML and assets). The generated `data/brief.json` lives outside `docs/` so Pages does not publish it.
- `scripts/` the official-source data pipeline (Fed, BLS, BEA). No dependencies.
- `.github/workflows/refresh-brief.yml` refreshes `data/brief.json` daily and commits only that file.
- `tests/` pipeline tests: `node --test tests/pipeline/*.test.js`.

Education only. Not investment advice.
