import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from src.host import PUBLIC_FILES, stage, worker_name


class HostingTests(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.source = self.root / "prepared"
        self.source.mkdir()
        for name in PUBLIC_FILES:
            (self.source / name).write_text(name)

    def test_public_assets_only(self):
        for extra in ("parcel_v1.gpkg", "scenario_1.csv", ".env", "old.js"):
            (self.source / extra).write_text("private")
        path = self.root / "worker-name.local"
        name = worker_name(path)
        self.assertRegex(name, r"^tdr-[a-f0-9]{32}$")
        self.assertEqual(worker_name(path), name)
        config = json.loads(stage(self.source, self.root, name).read_text())
        self.assertEqual(config["name"], name)
        self.assertTrue(config["workers_dev"])
        self.assertFalse(config["preview_urls"])
        self.assertIs(config["assets"]["run_worker_first"], True)
        self.assertEqual(config["assets"]["binding"], "ASSETS")
        public = self.root / config["assets"]["directory"]
        self.assertEqual({p.name for p in public.iterdir()}, {*PUBLIC_FILES, "_headers"})
        self.assertIn("/*\n  X-Robots-Tag: noindex", (public / "_headers").read_text())

    def test_reject_link_in_place_of_asset(self):
        path = self.source / "map.js"
        path.unlink()
        path.symlink_to(self.source / "index.html")
        with self.assertRaisesRegex(ValueError, "regular prepared file"):
            stage(self.source, self.root, "test")

    def test_oversize_parcels(self):
        with (self.source / "parcels.geojson").open("wb") as file:
            file.truncate(25 * 1024 * 1024 + 1)
        with self.assertRaisesRegex(ValueError, "25 MiB"):
            stage(self.source, self.root, "test")
