"""Run Wrangler against an isolated copy of the public parcel app."""

import argparse
import json
from pathlib import Path
import re
import secrets
import shutil
import subprocess
import tempfile

PUBLIC_FILES = (
    "index.html", "style.css", "map.js", "tree.js", "inspection.js",
    "selection.js", "coloring.js", "filters.js", "config.json",
    "zoning-tree-config.json", "parcels.geojson", "maplibre-gl.js",
    "maplibre-gl.css", "LICENSE.txt", "dm-sans.woff2", "dm-sans-license.txt",
)


def worker_name(path):
    # Reuse the same public URL on subsequent deployments from this checkout.
    if not path.exists():
        with path.open("x") as file:
            file.write(f"tdr-{secrets.token_hex(16)}\n")
    name = path.read_text().strip()
    if not re.fullmatch(r"tdr-[0-9a-f]{32}", name):
        raise ValueError(f"Invalid Worker name in {path}")
    return name


def stage(source, directory, name):
    assets = directory / "public"
    assets.mkdir()
    for filename in PUBLIC_FILES:
        path = source / filename
        if path.is_symlink() or not path.is_file():
            raise ValueError(f"Expected a regular prepared file at {path}")
        if path.stat().st_size > 25 * 1024 * 1024:
            raise ValueError(f"{filename} exceeds the 25 MiB static asset limit")
        shutil.copyfile(path, assets / filename)
    (assets / "_headers").write_text("/*\n  X-Robots-Tag: noindex, nofollow\n")
    config = directory / "wrangler.json"
    config.write_text(json.dumps({
        "name": name,
        "compatibility_date": "2026-06-01",
        "workers_dev": True,
        "preview_urls": False,
        "assets": {"directory": "./public"},
    }))
    return config


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["check", "preview", "deploy"])
    args = parser.parse_args()
    commands = {
        "check": ["deploy", "--dry-run"],
        "preview": ["dev", "--local", "--ip", "127.0.0.1", "--port", "8787"],
        "deploy": ["deploy"],
    }
    with tempfile.TemporaryDirectory() as tmp:
        config = stage(Path("data/prepared"), Path(tmp), worker_name(Path("worker-name.local")))
        subprocess.run(["wrangler", *commands[args.action], "--config", str(config)], check=True)
