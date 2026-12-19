# TDR Parcel Analysis

TDR Parcel Analysis helps 20 urban planners shortlist parcels in Uptown and Midtown Manhattan for further investigation. Planners explore parcels independently and share named parcel groups and notes within a scenario. This short-lived desktop web app supports a single planning decision process.

The planned workflow uses manual **Save scenario** and **Reload scenario**. Each save replaces the entire set of shared notes and groups. Planners should coordinate who saves, then reload before taking over. Reload discards local edits and resets the view.

The MVP includes the interactive map, zoning tree, cluster view and shared scenarios. The first workshop is targeted for mid-January 2027.

## Local desktop map

Use Python 3.10+, Node.js 22+ with npm, GDAL 3 with GeoPackage support and a desktop browser with WebGL 2. Install GDAL with `brew install gdal` on macOS if needed. The script also detects the bundled ogr2ogr and PROJ data in /Applications/QGIS.app. No Python packages are required.

Place the project extract at `data/raw/parcel_v1.gpkg`. From the repository root run

```sh
npm ci
python3 src/prepare.py
python3 -m http.server 8000 --bind 127.0.0.1 --directory data/prepared
```

Open [the local map](http://127.0.0.1:8000/). Drag to pan, scroll to zoom and use the four corners button to fit the study area. The scenario menu, filter area, detail panel and view selector show the [desktop layout](docs/specs/visual.md). In Chunk 1.2, open the dropdowns to preview their contents. Click a parcel to inspect it. Click another parcel to replace it, or clear inspection with Escape or a click on empty map space. Preparation lists the numbers from local `data/raw/scenario_<number>.csv` filenames. It leaves the annotations out of the app. Stop the server with Ctrl+C.

Run `npm ci` on initial setup and after dependency changes. Preparation verifies and replaces the GeoJSON, compiles Tailwind and copies the app, font and map library into the served directory. Repeat preparation after changing the extract or frontend. The [OpenFreeMap](https://openfreemap.org/quick_start/) basemap needs internet access. Street tiles and labels can fail independently of the local parcel layer.

Optionally run `python3 src/prepare.py --check-csv data/raw/scenario_1.csv` to check group references. Serve only the prepared base parcels and app assets. Keep all data and credentials out of Git.

## Configure parcel details

Edit [src/config.json](src/config.json), run `python3 src/prepare.py` and refresh the browser. The prepared copy is overwritten. Use [source field names](docs/specs/geopackage-fields.md) exactly.

- Reorder sections and fields by moving their entries. Set a section’s `open` to `true` or `false` for the initial state.
- Each field has a `key` and a `label`. Optional `unit` adds a suffix to numeric values. Use `also` for related fields shown together, such as additional zoning districts.
- Add `"hidden": true` to keep a field in the extract without displaying it. To exclude it from the browser entirely, remove its entry. BBL and Address are always included. Hiding fields is not access control.
- The two filter previews are independent of this configuration until filtering is designed in 1.5.

## Tests

Run `python3 -m unittest discover -s tests -v` for the fixture checks. With Google Chrome installed and the map server running on port 8000, run `npm test` in a second terminal for the desktop checks against the 16,588-parcel extract. The tests simulate a basemap outage and a missing local file.

See the [field inventory](docs/specs/parcel-data.md), [roadmap](docs/roadmap.md), [requirements](docs/requirements.md), [decisions](docs/decisions.md) and [working instructions](AGENTS.md).
