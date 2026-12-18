# TDR Parcel Analysis

TDR Parcel Analysis helps 20 urban planners shortlist parcels in Uptown and Midtown Manhattan for further investigation. Planners explore parcels independently and share named parcel groups and notes within a scenario. This short-lived desktop web app supports a single planning decision process.

The planned workflow uses manual **Save scenario** and **Reload scenario**. Each save replaces the entire set of shared notes and groups. Planners should coordinate who saves, then reload before taking over. Reload discards local edits and resets the view.

The MVP includes the interactive map, zoning tree, cluster view and shared scenarios. The first workshop is targeted for mid-January 2027.

## Local parcel check

Use Python 3.10+ and GDAL 3 with GeoPackage support. Install GDAL with `brew install gdal` on macOS if needed. The script also detects the bundled ogr2ogr and PROJ data in /Applications/QGIS.app. No Python packages are required.

Place the project extract at `data/raw/parcel_v1.gpkg`. From the repository root run

```sh
python3 src/prepare.py
python3 -m http.server 8000 --bind 127.0.0.1 --directory data/prepared
```

Open [the local check page](http://127.0.0.1:8000/) to see the parcel count and first feature. Stop the server with Ctrl+C. Preparation replaces the GeoJSON and copies the page into the served directory. Repeat it after changing the extract or page.

Optionally run `python3 src/prepare.py --check-csv data/raw/scenario_1.csv` to check group references. Only the prepared base parcels and check page belong in the served directory. Keep all data and credentials out of Git.

Run `python3 -m unittest discover -s tests -v` for the fixture checks. See the [field inventory](docs/specs/parcel-data.md), [roadmap](docs/roadmap.md), [requirements](docs/requirements.md), [decisions](docs/decisions.md) and [working instructions](AGENTS.md).
