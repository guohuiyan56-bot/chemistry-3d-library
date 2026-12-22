# Chemistry 3D Interactive Library

Free interactive chemistry in the browser — no install, no sign-up. English version.

## Contents

- `index.html` — landing page
- `benzene.html` — interactive 3D model of benzene (C₆H₆): planar hexagon, C–C 1.39 Å, C–H 1.09 Å, 120°, sp², delocalized π bond, ball-and-stick / space-filling views
- `titration.html` — interactive acid–base titration lab (0.1 mol/L): 5 systems, 2 indicators, 2 burette types, live pH curve, ion-concentration curves, species-distribution (α) curves
- `vendor/three/` — local Three.js, works offline

## Run

Open `index.html` in a browser, or more reliably serve over HTTP:

```
python3 -m http.server 8099
```

Then visit http://localhost:8099/

## Notes

- The crystal unit-cell library (13 models, English version) lives in a separate repository: https://guohuiyan56-bot.github.io/diamond-unit-cell-interactive/en/
- All chemistry numbers (bond lengths, pH values, pKa) follow standard textbook values.

## Page-view analytics

The public CountAPI counter records page loads, including repeat visits; no visitor deduplication is performed. The public analytics page is at `analytics/`. GitHub Actions samples the counter hourly and stores history in the `analytics-data` branch. The third-party counter can be unavailable or modified by anyone who knows its key; its provider receives browser requests. The first count includes a setup test.
