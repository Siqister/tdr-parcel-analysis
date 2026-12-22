"""Prepare the local map dataset and optionally validate a scenario CSV."""

import argparse
import csv
import json
import os
from pathlib import Path
import re
import shutil
import sqlite3
import subprocess
import tempfile

SOURCE = Path("data/raw/parcel_v1.gpkg")
OUTPUT = Path("data/prepared")
LAYER = "mappluto_26v3_lcpa_clip__mappluto_26v3_clipped"

def configured_fields(config):
    fields = ["BBL", "Address"]
    for section in config["sections"]:
        if not section["title"] or not isinstance(section["open"], bool):
            raise ValueError("Each section needs a title and a boolean open setting")
        for field in section["fields"]:
            if not field["label"] or not isinstance(field.get("hidden", False), bool):
                raise ValueError("Expected a label and optional boolean hidden setting")
            for key in [field["key"], *field.get("also", [])]:
                if not re.fullmatch(r"[A-Za-z][A-Za-z0-9_]*", key) or key in fields:
                    raise ValueError(f"Invalid or repeated field: {key}")
                fields.append(key)
    coloring = config.get("coloring")
    if coloring:
        keys = set()
        for attr in coloring["attributes"]:
            key = attr["key"]
            if key not in fields or key in keys:
                raise ValueError(f"Unknown or repeated coloring attribute: {key}")
            if attr["scale"] not in ("categories", "distinct", "presence", "quantile", "continuous", "diverging"):
                raise ValueError(f"Unknown color scale for {key}")
            keys.add(key)
        if coloring["default"] is not None and coloring["default"] not in keys:
            raise ValueError("Unknown default coloring attribute")
    seen = set()
    colors = {a["key"]: a for a in (coloring or {}).get("attributes", [])}
    for spec in config.get("filters", []):
        key = spec["key"]
        if key in seen or not {key, *spec.get("also", [])}.issubset(fields):
            raise ValueError(f"Unknown or repeated filter field: {key}")
        seen.add(key)
        if key not in colors and not spec.get("label"):
            raise ValueError(f"Filter-only attribute needs a label: {key}")
        if spec["type"] not in ("range", "choices") or spec.get("step", 1) <= 0:
            raise ValueError(f"Invalid filter type or step: {key}")
        if key in colors and (spec["type"] == "range") != (colors[key]["scale"] in ("continuous", "quantile", "diverging")):
            raise ValueError(f"Filter type conflicts with color scale: {key}")
    return tuple(fields)


CONFIG = Path(__file__).with_name("config.json")
FIELDS = configured_fields(json.loads(CONFIG.read_text(encoding="utf-8")))


def bbl(value):
    if isinstance(value, float) and value.is_integer():
        value = int(value)
    if not re.fullmatch(r"[0-9]{10}", str(value)):
        raise ValueError(f"Invalid BBL: {value!r}")
    return str(value)


def convert():
    qgis = Path("/Applications/QGIS.app/Contents")
    tool = shutil.which("ogr2ogr")
    env = os.environ.copy()
    if not tool:
        tool = qgis / "MacOS/ogr2ogr"
        env["PROJ_DATA"] = str(qgis / "Resources/qgis/proj")
    if not Path(tool).exists():
        raise SystemExit("Install GDAL with ogr2ogr on PATH or QGIS for macOS.")
    result = subprocess.run([
        tool, "-f", "GeoJSON", "-t_srs", "EPSG:4326", "-lco", "RFC7946=YES",
        "-select", ",".join(FIELDS), "/vsistdout/", SOURCE, LAYER,
    ], env=env, stdout=subprocess.PIPE, check=True)
    return json.loads(result.stdout)


def validate(features, rows):
    source = {}
    for value, *attributes in rows:
        key = bbl(value)
        if key in source:
            raise ValueError(f"Duplicate source BBL: {key}")
        source[key] = attributes
    if not source:
        raise ValueError("Empty source layer")

    seen = set()
    for feature in features:
        props = feature["properties"]
        key = bbl(props["BBL"])
        if key in seen:
            raise ValueError(f"Duplicate output BBL: {key}")
        seen.add(key)
        props["BBL"] = key
        for field, original in zip(FIELDS[1:], source.get(key, ())):
            value = props[field]
            if value == original:
                continue
            # GDAL serializes computed differences such as 0.20999999999999996 as 0.21.
            if (field == "UnderFAR" and isinstance(original, float)
                    and isinstance(value, (float, int)) and abs(value - original) <= 1e-12):
                continue
            raise ValueError(f"Changed attributes: {key} ({field})")
        geometry = feature["geometry"]
        if not geometry or not geometry["coordinates"]:
            raise ValueError(f"Missing geometry: {key}")
    if seen != source.keys():
        raise ValueError(f"Missing: {sorted(source.keys() - seen)}, extra: {sorted(seen - source.keys())}")
    return seen


def check_groups(stream, keys):
    """Keep the original four-row preview fixture separate from Soft Sites."""
    rows = csv.DictReader(stream)
    groups = ["group_1", "group_2"]
    if rows.fieldnames != ["BBL", *groups]:
        raise ValueError("Expected BBL,group_1,group_2")
    matched, unmatched = {}, []
    for row in rows:
        key = bbl(row["BBL"])
        if key not in keys:
            unmatched.append(key)
            continue
        if any(row[g] not in ("y", "") for g in groups):
            raise ValueError(f"Expected y or blank for {key}")
        matched.setdefault(key, set()).update(g for g in groups if row[g] == "y")
    return matched, unmatched


def scenario_numbers(directory):
    """List numbered previews without importing or publishing CSV contents."""
    numbers = []
    for path in directory.glob("scenario_*.csv"):
        match = re.fullmatch(r"scenario_([0-9]+)\.csv", path.name)
        if match and path.is_file():
            numbers.append(match[1])
    return ",".join(sorted(numbers, key=int))


def prepare_app():
    src = Path(__file__).resolve().parent
    modules = src.parent / "node_modules"
    font = modules / "@fontsource-variable/dm-sans"
    library = modules / "maplibre-gl/dist"
    if not (modules / ".bin/tailwindcss").exists():
        raise SystemExit("Run npm ci before preparing the desktop app.")
    OUTPUT.mkdir(parents=True, exist_ok=True)
    subprocess.run(["npm", "run", "css"], check=True)
    page = (src / "index.html").read_text(encoding="utf-8")
    page = page.replace("{{scenario_numbers}}", scenario_numbers(SOURCE.parent))
    (OUTPUT / "index.html").write_text(page, encoding="utf-8")
    for name in ("map.js", "tree.js", "zoning-tree-config.json", "inspection.js", "annotations.js", "selection.js", "coloring.js", "filters.js", "config.json"):
        shutil.copyfile(src / name, OUTPUT / name)
    for name in ("maplibre-gl.js", "maplibre-gl.css", "LICENSE.txt"):
        shutil.copyfile(library / name, OUTPUT / name)
    shutil.copyfile(font / "files/dm-sans-latin-wght-normal.woff2", OUTPUT / "dm-sans.woff2")
    shutil.copyfile(font / "LICENSE", OUTPUT / "dm-sans-license.txt")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check-csv", type=Path, help="check a scenario against the prepared parcels")
    args = parser.parse_args()
    with sqlite3.connect(f"file:{SOURCE}?mode=ro", uri=True) as db:
        columns = {row[1] for row in db.execute(f'PRAGMA table_info("{LAYER}")')}
        unknown = set(FIELDS) - (columns - {"geom"})
        if unknown:
            raise ValueError(f"Unknown attribute(s) in config.json: {sorted(unknown)}")
        collection = convert()
        rows = db.execute(f'SELECT {",".join(FIELDS)} FROM "{LAYER}"')
        keys = validate(collection["features"], rows)

    OUTPUT.mkdir(parents=True, exist_ok=True)
    target = OUTPUT / "parcels.geojson"
    with tempfile.TemporaryDirectory(dir=OUTPUT) as tmp:
        staged = Path(tmp) / target.name
        with staged.open("w", encoding="utf-8") as file:
            json.dump(collection, file, separators=(",", ":"), allow_nan=False)
        staged.replace(target)
    prepare_app()
    print(f"{len(keys):,} parcels verified against source → {target}", flush=True)
    if not args.check_csv:
        return
    if args.check_csv.resolve() == (SOURCE.parent / "scenario_1.csv").resolve():
        with args.check_csv.open(encoding="utf-8-sig", newline="") as stream:
            matched, unmatched = check_groups(stream, keys)
        print(f"Matched {len(matched)} BBLs. Unmatched: {unmatched}")
    else:
        checker = Path(__file__).with_name("check-scenario.js")
        result = subprocess.run(["node", checker, args.check_csv])
        if result.returncode:
            raise SystemExit(result.returncode)


if __name__ == "__main__":
    main()
