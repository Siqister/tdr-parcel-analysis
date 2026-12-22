"""Run Wrangler against an isolated copy of the workshop parcel app."""

import argparse
import json
from pathlib import Path
import re
import secrets
import shutil
import subprocess
import tempfile

PUBLIC_FILES = (
    "index.html", "style.css", "map.js", "tree.js", "inspection.js", "annotations.js",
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
        "compatibility_flags": ["nodejs_compat"],
        "assets": {"directory": "./public", "binding": "ASSETS", "run_worker_first": True},
    }))
    return config


def bind_scenario(config):
    settings = json.loads(config.read_text())
    page = config.parent / "public/index.html"
    page.write_text(page.read_text().replace('<html lang="en">', '<html lang="en" data-hosted>'))
    features = json.loads((config.parent / "public/parcels.geojson").read_text())["features"]
    keys = [feature["properties"]["BBL"] for feature in features]
    (config.parent / "entry.js").write_text(
        'import { worker } from "../../src/worker.js"\n'
        f'export default worker(new Set({json.dumps(keys)}))\n'
    )
    settings.update({
        "main": "entry.js",
        "r2_buckets": [{"binding": "SCENARIOS", "bucket_name": settings["name"] + "-sites"}],
        "ratelimits": [
            {"name": name, "namespace_id": namespace, "simple": {"limit": limit, "period": 60}}
            for name, namespace, limit in [("READS", "34701", 240), ("WRITES", "34702", 60),
                                           ("LOGINS", "34703", 60)]
        ],
    })
    config.write_text(json.dumps(settings))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["check", "preview", "deploy"])
    args = parser.parse_args()
    commands = {
        "check": ["deploy", "--dry-run"],
        "preview": ["dev", "--local", "--ip", "127.0.0.1", "--port", "8787"],
        "deploy": ["deploy"],
    }
    Path(".wrangler").mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=".wrangler") as tmp:
        config = stage(Path("data/prepared"), Path(tmp), worker_name(Path("worker-name.local")))
        bind_scenario(config)
        if args.action == "preview":
            (config.parent / ".dev.vars").write_text("WORKSHOP_PASSWORD=preview\n")
            subprocess.run(["node", "src/check-scenario.js"], check=True)
            state = str(Path(tmp).resolve() / "state")
            bucket = worker_name(Path("worker-name.local")) + "-sites"
            subprocess.run(["wrangler", "r2", "object", "put", bucket + "/soft-sites.csv",
                            "--local", "--persist-to", state, "--file", "data/raw/soft-sites.csv",
                            "--config", str(config)], check=True)
            commands["preview"].extend(["--persist-to", state])
        subprocess.run(["wrangler", *commands[args.action], "--config", str(config)], check=True)
