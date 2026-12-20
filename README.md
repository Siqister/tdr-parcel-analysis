# TDR Parcel Analysis

TDR Parcel Analysis helps 20 urban planners shortlist parcels in Uptown and Midtown Manhattan for further investigation. This short-lived desktop web app supports a single planning decision process.

**Zoning tree.** Choose Zoning tree beside Map. Use Jump to for R8 › Clinton › Commercial overlay. Both views share coloring, filters and selection across 16,588 parcels. All 68 primary codes have sourced summaries across [residential](docs/specs/residential-zoning.md), [commercial](docs/specs/commercial-zoning.md), [manufacturing, paired districts and PARK](docs/specs/manufacturing-parks.md).

In the tree, **Select by area** includes visible matching parcel centers inside or on the polygon. Click corners and double-click to finish. Hold Shift to add to your selection or press Escape to cancel. You can still click a dimmed parcel to inspect it.

The planned workflow uses manual **Save scenario** and **Reload scenario**. Each save replaces the entire set of shared notes and groups. Planners should coordinate who saves, then reload before taking over. Reload discards local edits and resets the view.

The first workshop is targeted for mid-January 2027.

## Local desktop map

Use Python 3.10+, Node.js 22.19+ with npm, GDAL 3 with GeoPackage support and a desktop browser with WebGL 2. Install GDAL with `brew install gdal` on macOS if needed. The script also detects the bundled ogr2ogr and PROJ data in /Applications/QGIS.app. No Python packages are required.

Place the project extract at `data/raw/parcel_v1.gpkg`. From the repository root run

```sh
npm ci
python3 src/prepare.py
python3 -m http.server 8000 --bind 127.0.0.1 --directory data/prepared
```

Open [the local map](http://127.0.0.1:8000/). Drag to pan, scroll to zoom and use the four corners button to fit the study area. The scenario menu, filter area, detail panel and view selector show the [desktop layout](docs/specs/visual.md). Scroll the attribute row or use its arrows. Open a dropdown to see the legend and toggle Color by. Choose None to restore a uniform fill.

Click a parcel to see its details. Shift-click to add or remove a parcel. Choose **Select by area**, click polygon corners and double-click to finish. The polygon selects matching parcels by centroid. Hold Shift when activating the tool, placing the first corner or finishing to add to your selection. Escape cancels a drawing. When navigating, press Escape or click empty map space to clear the selection.

Preparation lists the numbers from local `data/raw/scenario_<number>.csv` filenames. It leaves the annotations out of the app. Stop the server with Ctrl+C.

Run `npm ci` on initial setup and after dependency changes. Preparation verifies and replaces the GeoJSON, compiles Tailwind and copies the app, font and map library into the served directory. Repeat preparation after changing the extract or frontend. The [OpenFreeMap](https://openfreemap.org/quick_start/) basemap needs internet access. Street tiles and labels can fail independently of the local parcel layer.

Optionally run `python3 src/prepare.py --check-csv data/raw/scenario_1.csv` to check group references. Serve only the prepared base parcels and app assets. Keep all data and credentials out of Git.

## Cloudflare hosting

Chunk 3.1 serves the existing map and tree. Scenario controls remain a preview. The raw GeoPackage and CSV files stay on the owner's computer. Anyone with the URL can download the prepared data.

After local preparation, run `npm run host:check` for a Wrangler dry run. Run `npm run host:preview` and open [the local Worker](http://127.0.0.1:8787/). In another terminal run `WORKER_PREVIEW=1 npm test` to exercise the app, indexing headers and private file exclusions. Restart the preview after preparing new assets.

The [hosting script](src/host.py) copies only the listed public files into a fresh temporary directory. It writes an indexing directive using [Cloudflare static headers](https://developers.cloudflare.com/workers/static-assets/headers/). It generates the random Worker name once in Git-ignored `worker-name.local`. Keep that file for repeat deployments. On a fresh checkout, restore the existing Worker name from the dashboard before deploying to keep the URL.

1. Sign in to the [Cloudflare dashboard](https://dash.cloudflare.com/) and select the intended account under Workers & Pages. Keep the free plan. If prompted, choose an available [workers.dev subdomain](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/). Leave an existing subdomain unchanged.
2. From the project root run `npx wrangler login --scopes account:read user:read workers_scripts:write`. Review the [browser authorization](https://developers.cloudflare.com/workers/wrangler/commands/general/) and confirm the account locally with `npx wrangler whoami`. Keep credentials out of the project and chat.
3. Once the workshop benchmarks pass and the intended account is confirmed, `npm run host:deploy` publishes the prepared files. Use the printed HTTPS URL on two computers. Confirm both views, the parcel count, the indexing header and the same missing private paths as in the preview. Record evidence in the [roadmap](docs/roadmap.md).

## Configure parcel details

Edit [src/config.json](src/config.json), run `python3 src/prepare.py` and refresh the browser. The prepared copy is overwritten. Use [source field names](docs/specs/geopackage-fields.md) exactly.

- Reorder sections and fields by moving their entries. Set a section’s `open` to `true` or `false` for the initial state.
- Each field has a `key` and a `label`. Optional `unit` adds a suffix to numeric values. Use `also` for related fields shown together, such as additional zoning districts.
- Add `"hidden": true` to keep a field in the extract without displaying it. To exclude it from the browser entirely, remove its entry and any matching coloring or filter entry. BBL and Address are always included. Hiding fields is not access control.

## Configure coloring

In [src/config.json](src/config.json), `coloring.attributes` sets dropdown order, labels and scales. Reference an existing field key. For a color-only attribute, keep the corresponding field in a section with `"hidden": true`. Set `coloring.default` to a key or `null` for uniform fill. Run preparation again and refresh after edits.

Use `categories` for explicit groups, `distinct` for one swatch per code, `presence` for recorded status, and `continuous` or `quantile` for numeric properties. The ramp sets the gradient stops or number of quantile classes. Set `zeroIsMissing` only for fields where zero means unknown. See the [visual rules](docs/specs/visual.md).

## Filter parcels

Check categories or set a minimum or maximum in the attribute menus. Use the arrows to reach the filter-only menus at the end of the row. Each menu shows counts after all other filters. The header shows the combined result. Use Clear filter for one menu or Clear all filters for the whole map.

Edit `filters` in [src/config.json](src/config.json), rerun preparation and refresh. A filter refers to a prepared field by `key`. A shared key inherits the coloring label, units, grouping and missing-value rule. Removing a filter leaves its coloring available. To add a filter-only field, include its `label`. Such menus follow the colorable attributes in filter order.

- `"type": "choices"` supports `search`, optional `labels` by raw code and `also` for additional fields to match. Presence color scales use Yes and No.
- `"type": "range"` supports a slider `step`, `log` for skewed nonnegative values and `zeroIsMissing` for unknown year values. Typed limits are inclusive.

## Tests

Run `python3 -m unittest discover -s tests -v` for the fixture checks. With Google Chrome installed and the map server running on port 8000, run `npm test` in a second terminal for the desktop checks against the 16,588-parcel extract. The tests simulate a basemap outage and a missing local file.

Run `node tests/benchmark.mjs` separately with the same server, Chrome and internet access for the street tiles. Close other intensive workloads first. It prints the renderer, latencies in milliseconds and pan/zoom FPS for three browser contexts. Compare each run with the [Chunk 1.7 targets and results](docs/roadmap.md). The script checks the workflow and reports timings without failing on timing variance.

Run `node tests/tree-benchmark.mjs` separately for the [full-tree benchmark](docs/roadmap.md#chunk-22-full-tree-layout-and-responsiveness). It blocks external tiles and prints the viewport width, polygon selection count, interaction times in milliseconds and scroll FPS for three runs at each desktop size.

See the [field inventory](docs/specs/geopackage-fields.md), [parcel data specification](docs/specs/parcel-data.md), [roadmap](docs/roadmap.md), [requirements](docs/requirements.md), [decisions](docs/decisions.md) and [working instructions](AGENTS.md).
