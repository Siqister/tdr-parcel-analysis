# TDR Parcel Analysis

TDR Parcel Analysis helps 20 urban planners shortlist parcels in Uptown and Midtown Manhattan for further investigation. This short-lived desktop web app supports a single planning decision process.

**Zoning tree.** Choose Zoning tree beside Map. Use Jump to for R8 › Clinton › Commercial overlay. Both views share coloring, filters and selection across 7,792 parcels. All 43 current primary codes have sourced summaries across [residential](docs/specs/residential-zoning.md), [commercial](docs/specs/commercial-zoning.md), [manufacturing, paired districts and PARK](docs/specs/manufacturing-parks.md).

In the tree, **Select by area** includes visible matching parcel centers inside or on the polygon. Click corners and double-click to finish. Hold Shift to add to your selection or press Escape to cancel. You can still click a dimmed parcel to inspect it.

The [Soft Sites menu](docs/specs/hosted-scenarios.md) in the Worker shows annotation, group and unmatched counts. **Sync** fetches other planners’ edits while preserving your view, filters and selection. **Download CSV** retrieves the latest saved file. The static localhost menu remains a disabled preview.

The first workshop is targeted for mid-January 2027.

### Edit Soft Sites

- **Soft Sites → Create new group** saves an empty group with a unique name and optional description, even when parcels are selected.
- Select one parcel in the map or tree. Use **Add to…** to check or uncheck groups. The × on a **Current scenario** tag also removes membership. Each change is shared immediately. The checkboxes in the upper-left menu only filter your own view.
- With multiple parcels selected, **Add to…** shows the member count for each group. A dash means some of the selected lots belong. Click once to include all, again to remove all, and a third time to restore the original mix. Counts preview the result, including dimmed lots. **Apply** saves the changed groups together. **Cancel**, Escape or closing the menu discards the changes.
- **Add to… → Create new group** uses the current selection. For one lot, **Create group** saves immediately. For multiple lots, **Stage group** adds the proposed group to the menu. You can edit or remove it before **Apply**.
- Edit **Comments** and choose **Save** to replace the shared text. Save an empty field to clear it. **Sync** preserves unfinished text. **Cancel** restores the most recently loaded or saved comment. Changing selection with a draft offers Save, Discard or Stay.
- If a write fails, check the error and retry. Practice with `npm run host:preview` to keep test edits out of the workshop file.

## Local desktop map

Use Python 3.10+, Node.js 22.19+ with npm, GDAL 3 with GeoPackage support and a desktop browser with WebGL 2. Install GDAL with `brew install gdal` on macOS if needed. The script also detects the bundled ogr2ogr and PROJ data in /Applications/QGIS.app. No Python packages are required.

Place the project extract at `data/raw/parcel_v1.gpkg`. From the repository root run

```sh
npm ci
python3 src/prepare.py
python3 -m http.server 8000 --bind 127.0.0.1 --directory data/prepared
```

Open [the local map](http://127.0.0.1:8000/). The map holds a 29° bearing so the avenues run vertically. The north arrow points up and left. Drag to pan, scroll to zoom and use the four corners button to fit the study area. The scenario menu, filter area, detail panel and view selector show the [desktop layout](docs/specs/visual.md). Scroll the attribute row or use its arrows. Open a dropdown to see the legend and toggle Color by. Choose None to restore a uniform fill.

Click a parcel to see its details. Shift-click to add or remove a parcel. Choose **Select by area**, click polygon corners and double-click to finish. The polygon selects matching parcels by centroid. Hold Shift when activating the tool, placing the first corner or finishing to add to your selection. Escape cancels a drawing. When navigating, press Escape or click empty map space to clear the selection.

Preparation lists the numbers from local `data/raw/scenario_<number>.csv` filenames. It leaves the annotations out of the app. Stop the server with Ctrl+C.

Run `npm ci` on initial setup and after dependency changes. Preparation verifies and replaces the GeoJSON, compiles Tailwind and copies the app, font and map library into the served directory. Repeat preparation after changing the extract or frontend. The [OpenFreeMap](https://openfreemap.org/quick_start/) basemap needs internet access. Street tiles and labels can fail independently of the local parcel layer.

### Check Soft Sites locally

With the parcel extract prepared, run `node src/check-scenario.js` from the project root. It reads `data/raw/soft-sites.csv` by default. Pass a different path to check another copy. The command validates the [scenario format](docs/specs/hosted-scenarios.md), writes and rereads the CSV in memory, and reports group totals and unmatched BBLs against `data/prepared/parcels.geojson`. An invalid file exits with an error. A valid unmatched BBL stays in the scenario.

To rebuild parcels and check the CSV together, run `python3 src/prepare.py --check-csv data/raw/soft-sites.csv`. The original `--check-csv data/raw/scenario_1.csv` still runs the separate four-row fixture check. Neither command copies annotations to the served directory. Keep data and credentials out of Git.

## Cloudflare hosting

The Worker requires one shared password for the app, prepared parcels and Soft Sites CSV. The Python server on port 8000 has no login. Keep it bound to loopback. The local Worker preview uses a temporary R2 copy of `data/raw/soft-sites.csv` and discards edits on exit. Real deployments reuse the hosted file.

After local preparation, run `npm run host:check` for a Wrangler dry run. Run `npm run host:preview` and open [the local Worker](http://127.0.0.1:8787/). Use the local-only password `preview`. In another terminal run `WORKER_PREVIEW=1 npm test` to exercise the app, indexing headers and private file exclusions. Restart the preview after preparing new assets.

The [hosting script](src/host.py) copies only the listed app files into a fresh temporary directory. It writes an indexing directive using [Cloudflare static headers](https://developers.cloudflare.com/workers/static-assets/headers/). It generates the random Worker name once in Git-ignored `worker-name.local`. Keep that file for repeat deployments. On a fresh checkout, restore the existing Worker name from the dashboard before deploying to keep the URL.

1. Sign in to the [Cloudflare dashboard](https://dash.cloudflare.com/) and select the intended account under Workers & Pages. Keep the free plan. If prompted, choose an available [workers.dev subdomain](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/). Leave an existing subdomain unchanged.
2. From the project root run `npx wrangler login --scopes account:read user:read workers_scripts:write workers:write`. Review the [browser authorization](https://developers.cloudflare.com/workers/wrangler/commands/general/) and confirm the account locally with `npx wrangler whoami`. Keep credentials out of the project and chat.
3. Enable R2 and complete the one-time setup below before the first scenario release. Confirm the intended account and follow the password and deployment steps below.

### Workshop password

For the existing Worker, set `WORKSHOP_PASSWORD` as a [Cloudflare secret](https://developers.cloudflare.com/workers/configuration/secrets/) under **Settings → Variables and Secrets**. Use a unique, randomly generated password from a password manager. Keep it out of Git, chat and command history. Share it privately with the planners. Everyone who knows it can view and download data and edit Soft Sites.

Let the dashboard deployment finish before running `npm run host:deploy` with the prepared files. **A dashboard secret change can deploy an older code version if the two operations overlap.** Always deploy from a revision that includes the login checks. The Worker blocks access if the secret is absent. For a brand-new Worker, deploy first, then add the secret.

To rotate the password, open the current Worker settings in a fresh tab, edit the secret and deploy that change. Existing sessions will need to log in again. Repeat the access checks below after any deployment or rotation.

In a private window, check the HTTPS URL shows only the login form. Before logging in, check that `/parcels.geojson`, `/api/soft-sites` and `/api/soft-sites.csv` each return 401. Log in on two computers. Confirm both views, the parcel count, Sync, Download CSV, the indexing header and the same missing private paths as in the preview. Record evidence in the [roadmap](docs/roadmap.md).

Sessions last 12 hours. If a session ends while editing, open the app in a second tab, log in and retry in the original tab to keep the draft.

### Initialize and recover Soft Sites

Once per new deployment, enable R2 in the intended account and use the existing Worker name with `-sites` appended for a private Standard bucket. Run the following together. Stop if the bucket already exists. Never repeat the initial upload to refresh parcels.

```sh
bucket="$(cat worker-name.local)-sites"
node src/check-scenario.js &&
npx wrangler r2 bucket create "$bucket" &&
npx wrangler r2 bucket lifecycle add "$bucket" recover-30 recovery/ --expire-days 30 &&
npx wrangler r2 object put "$bucket/soft-sites.csv" --remote --file data/raw/soft-sites.csv
```

For recovery, pause planner edits and use the owner’s R2 dashboard. Download the current file and keep it separately. Inspect the timestamped files under `recovery/`, download the desired version, and run `node src/check-scenario.js path/to/copy.csv`. Verify the relevant annotations. Upload that validated copy to the bucket root as `soft-sites.csv`, check Download CSV and have planners Sync before resuming. Recovery files expire after 30 days. Physical removal [can lag expiration](https://developers.cloudflare.com/r2/buckets/object-lifecycles/). Keep bucket public access disabled.

## Refresh the parcel extract

For an existing deployment, use the same project checkout and keep `worker-name.local`. The name identifies the live Worker. If the file is missing, recover the existing name before running any hosting command. Otherwise the script generates a new name and the URL changes.

### 1. Save the GIS revision

Save edits and close the layer in QGIS. Keep a dated copy of the previous GeoPackage and any configuration you plan to change. Put the revised file at `data/raw/parcel_v1.gpkg`. The filename stays fixed across revisions.

- Keep the internal layer name `mappluto_26v3_lcpa_clip__mappluto_26v3_clipped`, MultiPolygon geometry and current CRS (EPSG:2263). Check the actual layer name when exporting to a new GeoPackage.
- Preserve one unique ten-digit BBL per parcel and all [configured columns](src/config.json). Manually check identifiers for changed boundaries, splits and mergers. A reused BBL could attach annotations to the wrong parcel.
- Existing attribute values and geometry update on preparation. For a new field, [configure its display](#configure-parcel-details) before preparing. Only configured attributes are included. Review all included values for sharing with planners, even hidden fields.

### 2. Prepare and preview

Run from the project root. The commands stop at the first failure.

```sh
python3 src/prepare.py && npm run host:check && npm run host:preview
```

Check the verified count against the revised GIS layer. Open [the preview](http://127.0.0.1:8787/), inspect a known changed parcel on the map and switch to the zoning tree. Check new fields, additions and removals where applicable. Stop the preview with Ctrl+C. If anything fails, correct the source or configuration and repeat this step. Each preview uses a fresh copy of the prepared assets.

### 3. Publish and verify

```sh
npm run host:deploy
```

This publishes the last prepared app and extract together. It does not run preparation. Check the printed URL against the existing address. Refresh the hosted app on both computers and repeat the count and parcel checks. Record the deployment version and results. A data-only update requires no Git push. Keep any configuration changes in version control.

To roll back the data, restore the previous GeoPackage and matching configuration, then repeat steps 2 and 3 using the same Worker name.

## Configure parcel details

Edit [src/config.json](src/config.json), run `python3 src/prepare.py` and refresh the browser. The prepared copy is overwritten. Use [source field names](docs/specs/geopackage-fields.md) exactly.

- Reorder sections and fields by moving their entries. Set a section’s `open` to `true` or `false` for the initial state.
- Each field has a `key` and a `label`. Optional `unit` adds a suffix to numeric values. Use `also` for related fields shown together, such as additional zoning districts.
- Add `"hidden": true` to keep a field in the extract without displaying it. To exclude it from the browser entirely, remove its entry and any matching coloring or filter entry. BBL and Address are always included. Hiding fields is not access control.

## Wide streets and underbuilt measures

Wide street status distinguishes Full, Partial and None for coverage within 100 feet. The [tree](docs/specs/zoning-tree.md) combines Full and Partial on rows where the distinction affects FAR or height. Inspect a parcel for its exact status.

Underbuilt FAR and % Underbuilt are exploratory GIS estimates using the largest use-specific FAR without adjustments for wide streets. Negative values appear orange, zero cream and positive values teal. Missing percentages appear gray. Use these measures for initial comparisons only.

## Configure coloring

In [src/config.json](src/config.json), `coloring.attributes` sets dropdown order, labels and scales. Reference an existing field key. For a color-only attribute, keep the corresponding field in a section with `"hidden": true`. Set `coloring.default` to a key or `null` for uniform fill. Run preparation again and refresh after edits.

Use `diverging` for signed underbuilt measures, `categories` for explicit groups, `distinct` for one swatch per code, `presence` for recorded status, and `continuous` or `quantile` for numeric properties. The ramp sets the gradient stops or number of quantile classes. Set `zeroIsMissing` only for fields where zero means unknown. See the [visual rules](docs/specs/visual.md).

## Filter parcels

Check categories or set a minimum or maximum in the attribute menus. Use the arrows to reach the filter-only menus at the end of the row. Each menu shows counts after all other filters. The header shows the combined result. Use Clear filter for one menu or Clear all filters for the whole map.

In the Worker, open **Soft Sites** and check groups. **Any of** matches at least one checked group. **All of** requires every checked group. Orange funnels mark active group and attribute filters. Hover over a name or focus a checkbox to read its description. The map and tree combine this private filter with your parcel filters. **Clear** inside Soft Sites removes only the group restriction. **Clear all filters** removes both. **Sync** keeps your choices and updates matches from the latest memberships.

Edit `filters` in [src/config.json](src/config.json), rerun preparation and refresh. A filter refers to a prepared field by `key`. A shared key inherits the coloring label, units, grouping and missing-value rule. Removing a filter leaves its coloring available. To add a filter-only field, include its `label`. Such menus follow the colorable attributes in filter order.

- `"type": "choices"` supports `search`, optional `labels` by raw code and `also` for additional fields to match. Presence color scales use Yes and No.
- `"type": "range"` supports a slider `step`, `log` for skewed nonnegative values and `zeroIsMissing` for unknown year values. Typed limits are inclusive.

## Tests

Run `python3 -m unittest discover -s tests -v` for the Python fixture checks. Run `node --test tests/scenario.test.mjs` for CSV tests without a server. The full sample test requires both the original Soft Sites file and the prepared 3.2 extract. With Google Chrome installed and the map server running on port 8000, run `npm test` in a second terminal for the desktop checks against the 7,792-parcel extract. The tests simulate a basemap outage and a missing local file.

For the [collaboration rehearsal](tests/collaboration-rehearsal.mjs), start a fresh `npm run host:preview` and run `node tests/collaboration-rehearsal.mjs` in another terminal. This writes six edits to the disposable copy at `127.0.0.1:8787` and ignores `APP_URL`. Two of 20 isolated Chrome sessions edit the same lots. All 20 Sync and download the result. Stop the preview after the run and start a fresh one before repeating or running other write tests.

To rehearse a hosted release, set `APP_URL` to the full HTTPS workshop URL and supply `WORKSHOP_PASSWORD` through your shell environment for the rehearsal or benchmarks. Use a hidden prompt or password manager. Run `node tests/hosted-rehearsal.mjs` when nobody is changing the CSV. It logs in with 20 isolated Chrome sessions in sequence, then syncs and downloads in parallel. Without `APP_URL` it targets the temporary Worker on port 8787. The two benchmarks below also honor `APP_URL` and otherwise use port 8000.

Run `node tests/benchmark.mjs` separately with the same server, Chrome and internet access for the street tiles. Close other intensive workloads first. It prints the renderer, latencies in milliseconds and pan/zoom FPS for three browser contexts. Compare each run with the [Chunk 1.7 targets and results](docs/roadmap.md). The script checks the workflow and reports timings without failing on timing variance.

Run `node tests/tree-benchmark.mjs` separately for the [full-tree benchmark](docs/roadmap.md#chunk-22-full-tree-layout-and-responsiveness). It blocks external tiles and prints the viewport width, polygon selection count, interaction times in milliseconds and scroll FPS for three runs at each desktop size.

See the [field inventory](docs/specs/geopackage-fields.md), [parcel data specification](docs/specs/parcel-data.md), [roadmap](docs/roadmap.md), [requirements](docs/requirements.md), [decisions](docs/decisions.md) and [working instructions](AGENTS.md).
