# Original GeoPackage field inventory

For [parcel inspection (R-017, R-032)](../requirements.md) · [Prepared field definitions](parcel-data.md)

This baseline is now archived as `parcel_v0.gpkg`. See [revised coverage](parcel-data.md) for the current source and three added app fields.

The single layer in the original file has 16,588 rows and 105 columns. The tables list all 104 non-geometry columns, including the primary key `fid`. The remaining column, `geom` (MULTIPOLYGON), supplies the map shapes. The browser receives 42 attributes plus geometry. The **App** column describes the original extract, not a decision on sidebar fields.

**Present** counts rows with a non-null value after excluding empty and space-only strings. Zero counts as present. **Distinct** counts different populated values as stored. These are coverage counts, not a judgment about data quality. Groups are for browsing. Field names and types come directly from the layer schema.

The source field `Notes` is empty and unrelated to the shared scenario comment. Group memberships also come from scenario data. Neither belongs in the base extract as a scenario annotation.

## Parcel identity and address

| Source field | Source type | Present | Distinct | App |
| --- | --- | ---: | ---: | --- |
| `BBL` | REAL | 16,588 | 16,588 | Yes |
| `Address` | TEXT(39) | 16,576 | 16,472 | Yes |
| `Borough` | TEXT(2) | 16,588 | 1 | — |
| `BoroCode` | MEDIUMINT | 16,588 | 1 | — |
| `Block` | MEDIUMINT | 16,588 | 737 | — |
| `Lot` | MEDIUMINT | 16,588 | 204 | — |
| `CondoNo` | MEDIUMINT | 1,226 | 1,221 | — |
| `ZipCode` | MEDIUMINT | 16,575 | 44 | — |

## Zoning and overlays

| Source field | Source type | Present | Distinct | App |
| --- | --- | ---: | ---: | --- |
| `ZoneDist1` | TEXT(12) | 16,588 | 68 | Yes |
| `ZoneDist2` | TEXT(12) | 1,680 | 61 | Yes |
| `ZoneDist3` | TEXT(12) | 40 | 21 | Yes |
| `ZoneDist4` | TEXT(12) | 3 | 3 | Yes |
| `Overlay1` | TEXT(4) | 2,156 | 4 | Yes |
| `Overlay2` | TEXT(4) | 15 | 2 | Yes |
| `SPDist1` | TEXT(12) | 5,983 | 13 | Yes |
| `SPDist2` | TEXT(12) | 133 | 8 | Yes |
| `SPDist3` | TEXT(12) | 0 | 0 | Yes |
| `LtdHeight` | TEXT(5) | 809 | 1 | Yes |
| `SplitZone` | TEXT(1) | 16,588 | 2 | Yes |
| `ZoneMap` | TEXT(3) | 16,584 | 8 | — |
| `ZMCode` | TEXT(1) | 391 | 1 | — |

## Floor area ratios

| Source field | Source type | Present | Distinct | App |
| --- | --- | ---: | ---: | --- |
| `BuiltFAR` | REAL | 16,581 | 1,982 | Yes |
| `ResidFAR` | REAL | 16,588 | 12 | Yes |
| `CommFAR` | REAL | 16,588 | 11 | Yes |
| `FacilFAR` | REAL | 16,588 | 12 | Yes |
| `AffResFAR` | REAL | 16,588 | 12 | Yes |
| `ManuFAR` | REAL | 16,588 | 6 | Yes |

## Housing options and transit

| Source field | Source type | Present | Distinct | App |
| --- | --- | ---: | ---: | --- |
| `MIHOption1` | TEXT(1) | 1,166 | 1 | Yes |
| `MIHOption2` | TEXT(1) | 642 | 1 | Yes |
| `MIHOption3` | TEXT(1) | 1,142 | 1 | Yes |
| `MIHOption4` | TEXT(1) | 0 | 0 | Yes |
| `TrnstZone` | TEXT(50) | 16,587 | 2 | Yes |

## Classification, ownership and easements

| Source field | Source type | Present | Distinct | App |
| --- | --- | ---: | ---: | --- |
| `BldgClass` | TEXT(2) | 16,582 | 174 | Yes |
| `LandUse` | TEXT(2) | 16,552 | 11 | Yes |
| `Easements` | MEDIUMINT | 16,582 | 5 | Yes |
| `OwnerType` | TEXT(1) | 1,839 | 6 | Yes |
| `OwnerName` | TEXT(85) | 16,581 | 13,724 | Yes |

## Lot and building areas

| Source field | Source type | Present | Distinct | App |
| --- | --- | ---: | ---: | --- |
| `LotArea` | MEDIUMINT | 16,582 | 5,173 | Yes |
| `BldgArea` | MEDIUMINT | 16,581 | 10,341 | Yes |
| `ComArea` | MEDIUMINT | 15,752 | 5,192 | — |
| `ResArea` | MEDIUMINT | 15,752 | 7,762 | — |
| `OfficeArea` | MEDIUMINT | 15,752 | 2,383 | — |
| `RetailArea` | MEDIUMINT | 15,752 | 2,922 | — |
| `GarageArea` | MEDIUMINT | 15,752 | 546 | — |
| `StrgeArea` | MEDIUMINT | 15,752 | 411 | — |
| `FactryArea` | MEDIUMINT | 15,752 | 41 | — |
| `OtherArea` | MEDIUMINT | 15,752 | 1,245 | — |
| `AreaSource` | TEXT(1) | 16,582 | 4 | — |

## Buildings, units and dimensions

| Source field | Source type | Present | Distinct | App |
| --- | --- | ---: | ---: | --- |
| `NumBldgs` | MEDIUMINT | 16,582 | 19 | Yes |
| `NumFloors` | REAL | 15,970 | 106 | Yes |
| `UnitsRes` | MEDIUMINT | 16,577 | 441 | Yes |
| `UnitsTotal` | MEDIUMINT | 16,577 | 464 | Yes |
| `LotFront` | REAL | 16,582 | 1,769 | Yes |
| `LotDepth` | REAL | 16,582 | 1,373 | Yes |
| `BldgFront` | REAL | 16,582 | 899 | — |
| `BldgDepth` | REAL | 16,582 | 667 | — |
| `Ext` | TEXT(2) | 14,506 | 4 | — |
| `ProxCode` | TEXT(1) | 16,582 | 4 | — |
| `IrrLotCode` | TEXT(1) | 16,582 | 2 | Yes |
| `LotType` | TEXT(1) | 16,582 | 10 | — |
| `BsmtCode` | TEXT(1) | 16,582 | 6 | — |

## Construction and preservation

| Source field | Source type | Present | Distinct | App |
| --- | --- | ---: | ---: | --- |
| `YearBuilt` | MEDIUMINT | 16,582 | 183 | Yes |
| `YearAlter1` | MEDIUMINT | 16,582 | 105 | — |
| `YearAlter2` | MEDIUMINT | 16,582 | 51 | — |
| `HistDist` | TEXT(66) | 5,317 | 32 | Yes |
| `Landmark` | TEXT(150) | 470 | 3 | Yes |

## Assessments and exemptions

| Source field | Source type | Present | Distinct | App |
| --- | --- | ---: | ---: | --- |
| `AssessLand` | REAL | 16,582 | 5,055 | — |
| `AssessTot` | REAL | 16,582 | 11,658 | — |
| `ExemptTot` | REAL | 16,582 | 3,415 | — |

## Environmental and flood flags

| Source field | Source type | Present | Distinct | App |
| --- | --- | ---: | ---: | --- |
| `EDesigNum` | TEXT(5) | 884 | 75 | Yes |
| `FIRM07_FLAG` | TEXT(1) | 309 | 1 | — |
| `PFIRM15_FLAG` | TEXT(1) | 411 | 1 | — |

## Administrative and service districts

| Source field | Source type | Present | Distinct | App |
| --- | --- | ---: | ---: | --- |
| `CD` | MEDIUMINT | 16,588 | 9 | — |
| `SchoolDist` | TEXT(3) | 16,576 | 4 | — |
| `Council` | MEDIUMINT | 16,588 | 8 | — |
| `FireComp` | TEXT(4) | 16,576 | 34 | — |
| `PolicePrct` | MEDIUMINT | 16,576 | 12 | — |
| `HealthCenterDistrict` | MEDIUMINT | 16,576 | 6 | — |
| `HealthArea` | MEDIUMINT | 16,576 | 42 | — |
| `Sanitboro` | TEXT(2) | 16,576 | 1 | — |
| `SanitDistrict` | TEXT(2) | 16,576 | 8 | — |
| `SanitSub` | TEXT(2) | 16,576 | 23 | — |

## Census geography

| Source field | Source type | Present | Distinct | App |
| --- | --- | ---: | ---: | --- |
| `BCT2020` | TEXT(7) | 16,588 | 139 | — |
| `BCTCB2020` | TEXT(11) | 16,588 | 1,206 | — |
| `CT2010` | TEXT(7) | 16,588 | 129 | — |
| `CB2010` | TEXT(5) | 16,588 | 74 | — |
| `Tract2010` | TEXT(7) | 16,588 | 129 | — |

## Map references and parcel history

| Source field | Source type | Present | Distinct | App |
| --- | --- | ---: | ---: | --- |
| `Sanborn` | TEXT(8) | 16,567 | 457 | — |
| `TaxMap` | TEXT(5) | 16,567 | 44 | — |
| `APPBBL` | REAL | 2,365 | 1,974 | — |
| `APPDate` | TEXT(10) | 2,163 | 1,032 | — |
| `PLUTOMapID` | TEXT(1) | 16,588 | 2 | — |

## Coordinates and shape measurements

| Source field | Source type | Present | Distinct | App |
| --- | --- | ---: | ---: | --- |
| `XCoord` | MEDIUMINT | 16,588 | 10,343 | — |
| `YCoord` | MEDIUMINT | 16,588 | 11,994 | — |
| `Latitude` | REAL | 16,588 | 16,411 | — |
| `Longitude` | REAL | 16,588 | 16,398 | — |
| `Shape_Leng` | REAL | 16,588 | 1 | — |
| `Shape_Length` | REAL | 16,588 | 16,588 | — |
| `Shape_Area` | REAL | 16,588 | 16,588 | — |

## Record IDs and source metadata

| Source field | Source type | Present | Distinct | App |
| --- | --- | ---: | ---: | --- |
| `fid` | INTEGER | 16,588 | 16,588 | — |
| `OBJECTID` | INTEGER | 16,588 | 16,588 | — |
| `Version` | TEXT(6) | 16,588 | 1 | — |
| `DCPEdited` | TEXT(3) | 5,083 | 1 | — |
| `Notes` | TEXT(20) | 0 | 0 | — |
