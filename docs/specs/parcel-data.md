# Parcel data

This specification supports [R-003, R-006, R-014 through R-017 and R-027](../requirements.md) and [D-005 and D-006](../decisions.md).

## Local inputs

| Input | Contents | Use |
| --- | --- | --- |
| Augmented MapPLUTO geodatabase or GeoPackage | Parcel geometry, BBL and base attributes for the study area | Prepare a browser-readable dataset for the map, tree and clusters. |
| Scenario CSV | BBL and manually prepared annotations | Check parcel references locally. Incorporate annotations into scenarios in Milestone 4. |

Both inputs live in the project folder during local development. The map must work without a scenario CSV. Loading a different scenario leaves the base dataset intact.

## Parcel identity

Use the same BBL representation in the prepared dataset, CSV reader and working selections. Preserve the source identifier through conversion. The team manually validates one BBL per base parcel. The same parcel may occur in multiple groups. A stale scenario or an unmatched CSV row must never create a new base parcel.

## What to document with the first extract

1. Identify the source layer, coordinate system, BBL field and actual parcel count. Record how to reproduce the conversion and compare a sample of shapes and BBLs with the source.
2. Inventory the fields planners will use. For each retained field, document its label, type, units where relevant, missing values and whether it supports details, coloring or filtering.
3. Inspect a sample annotation CSV when available. Document how a note and multiple group memberships are represented. Check an exact BBL match and an unmatched row. Skipping unmatched rows remains an assumption for review.

## First extract and field inventory (R-003, R-006, R-027)

[Preparation commands](../../README.md) read layer `mappluto_26v3_lcpa_clip__mappluto_26v3_clipped` in EPSG:2263 (US survey feet). The 16,588 MultiPolygons become longitude, latitude coordinates in degrees in `data/prepared/parcels.geojson` (RFC 7946). For verification see the [roadmap](../roadmap.md).

See the [complete GeoPackage inventory](geopackage-fields.md) for all source columns and coverage.

The original 22 fields below are part of the 42-field inspection extract. The initial subset keeps identity, zoning, classification and development measures for inspection. All fields support details. Proposed uses for R-014 and R-015 are listed below, pending planner review. Missing counts refer to null or blank values in this extract, in field order. Preserve nulls, zeroes and code strings as supplied.

| Field | Label and unit | Output type | Missing | Proposed additional use |
| --- | --- | --- | --- | --- |
| BBL | Borough-block-lot identifier | string | 0 | Exact filter |
| Address | Street address | string | 12 (6 null, 6 spaces only) | Text filter |
| ZoneDist1–4 | Zoning districts | string | 0, 14908, 16548, 16585 | Color, filter |
| Overlay1–2 | Commercial overlays | string | 14432, 16573 | Color, filter |
| SPDist1–3 | Special purpose districts | string | 10605, 16455, 16588 | Color, filter |
| SplitZone | Split zoning flag | string | 0 | Color, filter |
| BldgClass | Building class | string | 6 | Color, filter |
| LandUse | Land use code | string | 36 | Color, filter |
| LotArea, BldgArea | Lot and building areas (ft²) | integer | 6, 7 | Color, filter |
| BuiltFAR | Built floor area ratio (unitless) | number | 7 | Color, filter |
| ResidFAR, CommFAR, FacilFAR | Residential, commercial and community facility floor area ratios (unitless) | number | 0, 0, 0 | Color, filter |
| AffResFAR, ManuFAR | Affordable residential and manufacturing floor area ratios (unitless) | number | 0, 0 | Color, filter |

The source BBL is REAL. Reject fractional, missing, malformed or duplicate base IDs. Store ten ASCII digits as text. The sample CSV has a BBL and two independent membership flags, group_1 and group_2. A y in both means membership in both, and blank means absent. There is no note column. The check reports unmatched IDs separately and writes no annotations. OQ-2 remains open for notes, import and storage.

## Inspection additions (R-017, R-032, R-033)

The [field inventory](geopackage-fields.md) records types and populated counts for all 42 fields. The additional 20 cover ownership, buildings and units, site characteristics, preservation, zoning and environmental designations. The [configuration](../../src/config.json) defines their labels and units. BBL and Address are required even if every optional section is removed.

Use the [NYC PLUTO dictionary](https://s-media.nyc.gov/agencies/dcp/assets/files/pdf/data-tools/bytes/pluto_datadictionary.pdf) for land use and documented ownership codes. The [Finance building classification table](https://www.nyc.gov/assets/finance/jump/hlpbldgcode.html) supplies the broad building family by first letter. Retain the complete class code. Leave unverified values such as ownership code S in source form. The code descriptions are independent of the proposed thematic palette.
