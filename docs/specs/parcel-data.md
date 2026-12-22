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

[Preparation commands](../../README.md) read layer `mappluto_26v3_lcpa_clip__mappluto_26v3_clipped` in EPSG:2263 (US survey feet). The 7,792 MultiPolygons become longitude, latitude coordinates in degrees in `data/prepared/parcels.geojson` (RFC 7946). For verification see the [roadmap](../roadmap.md).

See the [original GeoPackage inventory](geopackage-fields.md) for all source columns and coverage.

The [configuration](../../src/config.json) selects 45 attributes for details. Thirteen attributes also support coloring and filtering, and three more dropdowns support filtering alone. The table groups related fields. Missing counts include nulls and blank strings, in field order. Preserve source zeroes and code strings. The BBL conversion is described below.

| Field | Label and unit | Output type | Missing | Map controls |
| --- | --- | --- | --- | --- |
| BBL | Borough-block-lot identifier | string | 0 | — |
| Address | Street address | string | 1 | — |
| ZoneDist1–4 | Zoning districts | string | 0, 7188, 7778, 7791 | Color by primary, filter by any |
| wide_streets_status | Wide street status | string | 0 | Both, Full / Partial / None |
| UnderFAR | Underbuilt FAR | number | 0 | Both, diverging |
| UnderPct | % Underbuilt | number | 39 | Both, diverging |
| Overlay1–2 | Commercial overlays | string | 6858, 7791 | — |
| SPDist1–3 | Special purpose districts | string | 5167, 7767, 7792 | Filter by any |
| SplitZone | Split zoning flag | string | 0 | Filter |
| BldgClass | Building class | string | 0 | — |
| LandUse | Land use code | string | 15 | Color, filter |
| LotArea, BldgArea | Lot and building areas (ft²) | integer | 0, 0 | Color, filter |
| BuiltFAR | Built floor area ratio (unitless) | number | 0 | Color, filter |
| ResidFAR, CommFAR | Residential and commercial floor area ratios (unitless) | number | 0, 0 | Color, filter |
| FacilFAR, AffResFAR, ManuFAR | Community facility, affordable residential and manufacturing floor area ratios (unitless) | number | 0, 0, 0 | — |
| LtdHeight, MIHOption1–4, TrnstZone | Limited height, MIH options and transit zone | string | 7792, 7709, 7714, 7719, 7792, 0 | — |
| NumBldgs, UnitsRes, UnitsTotal | Buildings, residential units and total units | integer | 0, 2, 2 | — |
| NumFloors | Floors | number | 265 | — |
| YearBuilt | Year built | integer | 0 | Color, filter (also treat 247 zeroes as unknown) |
| LotFront, LotDepth | Lot frontage and depth (ft) | number | 0, 0 | — |
| IrrLotCode | Irregular lot | string | 0 | — |
| Easements | Easements | integer | 0 | — |
| OwnerName | Owner | string | 1 | — |
| OwnerType | Owner type | string | 7028 | Filter |
| Landmark, HistDist | Landmark and historic district | string | 7673, 4407 | Color, filter by presence |
| EDesigNum | E-designation | string | 7310 | — |

The source BBL is REAL. Reject fractional, missing, malformed or duplicate base IDs. Store ten ASCII digits as text. The sample CSV has a BBL and two independent membership flags, group_1 and group_2. A y in both means membership in both, and blank means absent. There is no note column. The local sample check reports unmatched IDs separately and writes no annotations. The [hosted CSV rules](hosted-scenarios.md) cover notes, extra columns and retention of unmatched rows across saves (R-052 through R-057).

## Refresh (R-003, R-052, R-060 through R-062)

The linked original inventory describes the 16,588-parcel baseline. Counts above use the revised extract. The revised file adds six fields. Publish only the three listed in the refresh below. Exclude `MaxFAR`, `wide_streets_pct` and the erroneous `UnderSF` calculation.

- `wide_streets_status` records full (1,897), partial (1,539) or no (4,356) coverage within 100 feet of a wide street. None is an actual category.
- `UnderFAR` ranges from −37.82 to 15. The owner used the maximum across use types without street adjustments. Validate against the source with absolute tolerance 1e-12 for this computed field alone to allow serialization roundoff.
- `UnderPct` is already in percentage points (−378.2 to 100). All 39 missing values occur where the source maximum is zero. Keep the supplied measures independent of tree grouping.

## Inspection (R-017, R-032, R-033)

The [field inventory](geopackage-fields.md) records types and populated counts for the original 42 fields. The [configuration](../../src/config.json) defines their labels and units. BBL and Address are required even if every optional section is removed.

Use the [NYC PLUTO dictionary](https://s-media.nyc.gov/agencies/dcp/assets/files/pdf/data-tools/bytes/pluto_datadictionary.pdf) for land use and documented ownership codes. The [Finance building classification table](https://www.nyc.gov/assets/finance/jump/hlpbldgcode.html) supplies the broad building family by first letter. Retain the complete class code. Leave unverified values such as ownership code S in source form. The code descriptions are independent of the [thematic palette](visual.md).
