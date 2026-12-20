# Parcel data

This specification supports [R-003, R-006, R-014 through R-017 and R-027](../requirements.md) and [D-005 and D-006](../decisions.md).

## Local inputs

| Input | Contents | Use |
| --- | --- | --- |
| Augmented MapPLUTO geodatabase or GeoPackage | Parcel geometry, BBL and base attributes for the study area | Prepare a browser-readable dataset for the map, tree and clusters. |
| Scenario CSV | BBL and manually prepared annotations | Check parcel references locally. Upload and download [hosted scenarios](hosted-scenarios.md) in Milestone 3. |

Both inputs live in the project folder during local development. The map must work without a scenario CSV. Loading a different scenario leaves the base dataset intact.

## Parcel identity

Use the same BBL representation in the prepared dataset, CSV reader and working selections. Preserve the source identifier through conversion. The team manually validates one BBL per base parcel. The same parcel may occur in multiple groups. A stale scenario or an unmatched CSV row must never create a new base parcel.

## Local extract and field inventory (R-003, R-006, R-014, R-015, R-027, R-033)

[Preparation commands](../../README.md) read layer `mappluto_26v3_lcpa_clip__mappluto_26v3_clipped` in EPSG:2263 (US survey feet). The 16,588 MultiPolygons become longitude, latitude coordinates in degrees in `data/prepared/parcels.geojson` (RFC 7946). For verification see the [roadmap](../roadmap.md).

See the [complete GeoPackage inventory](geopackage-fields.md) for all source columns and coverage.

The [configuration](../../src/config.json) selects 42 attributes for details. Ten attributes also support coloring and filtering, and three more dropdowns support filtering alone. The table groups related fields. Missing counts include nulls and blank strings, in field order. Preserve source zeroes and code strings. The BBL conversion is described below.

| Field | Label and unit | Output type | Missing | Map controls |
| --- | --- | --- | --- | --- |
| BBL | Borough-block-lot identifier | string | 0 | — |
| Address | Street address | string | 12 (6 null, 6 spaces only) | — |
| ZoneDist1–4 | Zoning districts | string | 0, 14908, 16548, 16585 | Color by primary, filter by any |
| Overlay1–2 | Commercial overlays | string | 14432, 16573 | — |
| SPDist1–3 | Special purpose districts | string | 10605, 16455, 16588 | Filter by any |
| SplitZone | Split zoning flag | string | 0 | Filter |
| BldgClass | Building class | string | 6 | — |
| LandUse | Land use code | string | 36 | Color, filter |
| LotArea, BldgArea | Lot and building areas (ft²) | integer | 6, 7 | Color, filter |
| BuiltFAR | Built floor area ratio (unitless) | number | 7 | Color, filter |
| ResidFAR, CommFAR | Residential and commercial floor area ratios (unitless) | number | 0, 0 | Color, filter |
| FacilFAR, AffResFAR, ManuFAR | Community facility, affordable residential and manufacturing floor area ratios (unitless) | number | 0, 0, 0 | — |
| LtdHeight, MIHOption1–4, TrnstZone | Limited height, MIH options and transit zone | string | 15779, 15422, 15946, 15446, 16588, 1 | — |
| NumBldgs, UnitsRes, UnitsTotal | Buildings, residential units and total units | integer | 6, 11, 11 | — |
| NumFloors | Floors | number | 618 | — |
| YearBuilt | Year built | integer | 6 | Color, filter (also treat 567 zeroes as unknown) |
| LotFront, LotDepth | Lot frontage and depth (ft) | number | 6, 6 | — |
| IrrLotCode | Irregular lot | string | 6 | — |
| Easements | Easements | integer | 6 | — |
| OwnerName | Owner | string | 7 | — |
| OwnerType | Owner type | string | 14749 | Filter |
| Landmark, HistDist | Landmark and historic district | string | 16118, 11271 | Color, filter by presence |
| EDesigNum | E-designation | string | 15704 | — |

The source BBL is REAL. Reject fractional, missing, malformed or duplicate base IDs. Store ten ASCII digits as text. The sample CSV has a BBL and two independent membership flags, group_1 and group_2. A y in both means membership in both, and blank means absent. There is no note column. The local sample check reports unmatched IDs separately and writes no annotations. The [hosted CSV rules](hosted-scenarios.md) cover notes, extra columns and retention of unmatched rows across saves (R-052 through R-057).

## Inspection (R-017, R-032, R-033)

The [field inventory](geopackage-fields.md) records types and populated counts for all 42 fields. The [configuration](../../src/config.json) defines their labels and units. BBL and Address are required even if every optional section is removed.

Use the [NYC PLUTO dictionary](https://s-media.nyc.gov/agencies/dcp/assets/files/pdf/data-tools/bytes/pluto_datadictionary.pdf) for land use and documented ownership codes. The [Finance building classification table](https://www.nyc.gov/assets/finance/jump/hlpbldgcode.html) supplies the broad building family by first letter. Retain the complete class code. Leave unverified values such as ownership code S in source form. The code descriptions are independent of the [thematic palette](visual.md).
