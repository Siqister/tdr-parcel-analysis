from copy import deepcopy
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from src.prepare import FIELDS, bbl, check_groups, configured_fields, scenario_numbers, validate


class ParcelTests(unittest.TestCase):
    def setUp(self):
        props = dict.fromkeys(FIELDS)
        props.update(BBL=1000010001.0, Address="Example", LandUse="01")
        self.rows = [list(props.values())]
        self.features = [{
            "properties": props,
            "geometry": {"type": "Polygon", "coordinates": [[[0, 0], [1, 0], [1, 1], [0, 0]]]},
        }]

    def test_preserve_identity_and_attributes(self):
        keys = validate(self.features, self.rows)
        self.assertEqual(keys, {"1000010001"})
        props = self.features[0]["properties"]
        self.assertEqual(props["BBL"], "1000010001")
        self.assertEqual(props["LandUse"], "01")
        self.assertEqual(bbl("0000010001"), "0000010001")

    def test_underbuilt_roundoff_only(self):
        self.rows[0][FIELDS.index("UnderFAR")] = 2.0 - 1.79
        props = self.features[0]["properties"]
        props["UnderFAR"] = 0.21
        validate(self.features, self.rows)
        for value in [None, 0.210001, "0.21"]:
            props["UnderFAR"] = value
            with self.assertRaisesRegex(ValueError, "UnderFAR"):
                validate(self.features, self.rows)

    def test_invalid_ids(self):
        for value in (None, "", 1000010001.5, "1000010001.0", "123"):
            with self.subTest(value=value), self.assertRaises(ValueError):
                bbl(value)

    def test_reject_discrepancies(self):
        with self.assertRaisesRegex(ValueError, "Duplicate source"):
            validate(self.features, self.rows * 2)
        with self.assertRaisesRegex(ValueError, "Duplicate output"):
            validate(self.features * 2, self.rows)
        with self.assertRaisesRegex(ValueError, "Missing"):
            validate([], self.rows)
        self.features[0]["properties"]["Address"] = "Changed"
        with self.assertRaisesRegex(ValueError, "Changed attributes"):
            validate(self.features, self.rows)

    def test_config_fields(self):
        field = {"key": "ZoneDist1", "label": "Districts", "also": ["ZoneDist2"]}
        config = {"sections": [{"title": "Zoning", "open": True, "fields": [field]}]}
        self.assertEqual(configured_fields(config), ("BBL", "Address", "ZoneDist1", "ZoneDist2"))
        for invalid in ["BBL", "ZoneDist2", "name,geom"]:
            field["key"] = invalid
            with self.assertRaises(ValueError):
                configured_fields(config)

    def test_filter_config(self):
        spec = {"key": "LotArea", "type": "range", "label": "Area"}
        config = {"sections": [{"title": "Site", "open": False, "fields": [
            {"key": "LotArea", "label": "Area", "hidden": True}
        ]}], "filters": [spec]}
        self.assertIn("LotArea", configured_fields(config))
        for invalid in [{"key": "Unknown"}, {"also": ["Unknown"]}, {"type": "invalid"}, {"step": 0}]:
            config["filters"] = [spec | invalid]
            with self.assertRaises(ValueError):
                configured_fields(config)

    def test_scenario_preview_names(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            self.assertEqual(scenario_numbers(root), "")
            for name in ("scenario_10.csv", "scenario_2.csv", "scenario_notes.csv", "other.csv"):
                (root / name).touch()
            (root / "scenario_4.csv").mkdir()
            self.assertEqual(scenario_numbers(root), "2,10")

    def test_groups_leave_base_intact(self):
        keys = validate(self.features, self.rows)
        original = deepcopy(self.features)
        stream = StringIO("BBL,group_1,group_2\n1000010001,y,y\n1000010002,,y\n")
        matched, unmatched = check_groups(stream, keys)
        self.assertEqual(matched, {"1000010001": {"group_1", "group_2"}})
        self.assertEqual(unmatched, ["1000010002"])
        self.assertEqual(keys, {"1000010001"})
        self.assertEqual(self.features, original)
