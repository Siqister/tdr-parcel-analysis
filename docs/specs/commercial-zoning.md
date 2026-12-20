# Commercial zoning coverage

[Part B tracker](../roadmap.md#part-b-tracker) · [Tree behavior](zoning-tree.md) · [Configuration and source sections](../../src/zoning-tree-config.json)

## Placement and interpretation (OQ-3, R-043–R-046)

The extract has 4,915 BBLs with 42 primary commercial district codes. Each appears once across 107 nodes. A commercial root uses the primary code. A residential equivalent describes the bulk rules for residential development where allowed. It does not move the parcel into a residential root. Compare [§34-112](https://zr.planning.nyc.gov/article-iii/chapter-4/34-112) with [§35-23](https://zr.planning.nyc.gov/article-iii/chapter-5/35-23). Commercial and residential maxima are separate limits. The [mixed-use rule](https://zr.planning.nyc.gov/article-iii/chapter-5/35-31) generally caps their sum at the highest applicable FAR.

All 21 commercial-primary parcels with recorded overlays have a secondary residential district. Keep the overlay visible in parcel details without treating it as an additional permission over the commercial portion. All 839 split records retain their split marker. EC-2 and EC-3 remain parcel attributes. The checks cover all 38 LH-1A records and both recorded special districts where applicable.

## Conditional rules (R-044)

- Read the general [commercial FAR table](https://zr.planning.nyc.gov/article-iii/chapter-3/33-122) together with [suffix rules](https://zr.planning.nyc.gov/article-i/chapter-1/11-25). Midtown's [§81-211 table](https://zr.planning.nyc.gov/article-viii/chapter-1/81-211) distinguishes basic FAR from bonuses and transfers. C5-P also has [Preservation Subdistrict restrictions](https://zr.planning.nyc.gov/article-viii/chapter-1/81-90).
- For C4-7 and C6-4X, the [Hudson River Park receiving areas](https://zr.planning.nyc.gov/article-viii/chapter-9/89-11) can replace commercial use and bulk rules with manufacturing rules. The tree does not infer approval of a transfer or choose a receiving area from a BBL.
- Continue to qualify summaries where eligibility depends on special district maps, frontage, distance to a wide street, lot portions or project approvals. A joint path shows designations recorded on a tax lot without claiming they coincide spatially.

## Reading the checks (R-043, R-046, R-048)

The counts follow the displayed order, starting with the root's own parcels and then each child before its descendants. A zero means all parcels pass to a child. Each example BBL identifies one row to inspect. Use **Jump to** to locate the path. The JSON stores the one-sentence explanations and zoning references for every heading.

## C1 and C2

| Code | BBLs | Exclusive row counts | Example BBL | Example path below root |
| --- | ---: | --- | --- | --- |
| C1-7 | 6 | 6 | 1015160024 | Root |
| C1-7A | 70 | 0 + 70 | 1007330030 | Hudson Yards |
| C1-8 | 6 | 0 + 5 + 1 | 1014110001 | Park Improvement |
| C1-8A | 190 | 182 + 8 | 1009040029 | Transit Land Use |
| C1-8X | 286 | 281 + 5 | 1013970014 | Limited height · LH-1A |
| C1-9 | 546 | 472 + 69 + 2 + 1 + 1 + 1 | 1013280001 | Midtown |
| C1-9A | 19 | 8 + 11 | 1009140033 | Transit Land Use |
| C2-6 | 2 | 2 | 1007470001 | Root |
| C2-7 | 28 | 0 + 28 | 1010660001 | Clinton |
| C2-7A | 116 | 116 | 1007730008 | Root |
| C2-8 | 203 | 158 + 25 + 20 | 1013310025 | Transit Land Use |
| C2-8A | 44 | 36 + 8 | 1009040024 | Transit Land Use |

1,516 parcels across 27 nodes.

## C4 and C5

| Code | BBLs | Exclusive row counts | Example BBL | Example path below root |
| --- | ---: | --- | --- | --- |
| C4-2F | 6 | 6 | 1011710061 | Root |
| C4-5 | 1 | 1 | 1007517502 | Root |
| C4-5A | 55 | 55 | 1008810006 | Root |
| C4-5X | 19 | 19 | 1015990001 | Root |
| C4-6 | 74 | 8 + 65 + 1 | 1016157501 | Park Improvement |
| C4-6A | 201 | 201 | 1011400046 | Root |
| C4-7 | 102 | 35 + 60 + 5 + 2 | 1011020011 | Clinton → Hudson River Park |
| C5-1 | 269 | 34 + 193 + 31 + 5 + 1 + 5 | 1013760051 | Madison Avenue Preservation → Limited height · LH-1A |
| C5-1A | 11 | 11 | 1015140008 | Root |
| C5-2 | 318 | 295 + 13 + 8 + 2 | 1013157501 | Transit Land Use |
| C5-2.5 | 179 | 0 + 179 | 1008680008 | Midtown |
| C5-3 | 499 | 20 + 473 + 4 + 2 | 1013160023 | Midtown → Transit Land Use |
| C5-P | 67 | 0 + 67 | 1012690020 | Midtown · Preservation Subdistrict |

1,801 parcels across 31 nodes.

## C6 and C8

| Code | BBLs | Exclusive row counts | Example BBL | Example path below root |
| --- | ---: | --- | --- | --- |
| C6-2 | 125 | 16 + 106 + 2 + 1 | 1007080149 | Hudson Yards |
| C6-2A | 158 | 154 + 4 | 1006950028 | West Chelsea |
| C6-3 | 60 | 1 + 6 + 3 + 50 | 1010500006 | Hudson Yards |
| C6-3A | 21 | 5 + 1 + 15 | 1008250001 | Midtown South Mixed Use |
| C6-3X | 62 | 56 + 1 + 5 | 1010827501 | Clinton |
| C6-4 | 342 | 41 + 112 + 13 + 46 + 1 + 121 + 8 | 1007840041 | Midtown + Midtown South Mixed Use |
| C6-4.5 | 147 | 0 + 146 + 1 | 1008410075 | Midtown + Midtown South Mixed Use |
| C6-4A | 68 | 68 | 1008580034 | Root |
| C6-4M | 75 | 11 + 2 + 62 | 1007840005 | Midtown South Mixed Use |
| C6-4X | 75 | 65 + 7 + 3 | 1006750011 | Hudson River Park |
| C6-5 | 63 | 0 + 63 | 1010140039 | Midtown |
| C6-5.5 | 51 | 0 + 51 | 1009960012 | Midtown |
| C6-6 | 219 | 0 + 214 + 4 + 1 | 1008370006 | Midtown + Midtown South Mixed Use |
| C6-6.5 | 23 | 0 + 23 | 1010030005 | Midtown |
| C6-7 | 49 | 0 + 48 + 1 | 1010120032 | Midtown + Midtown South Mixed Use |
| C6-7T | 56 | 0 + 56 | 1009960001 | Midtown |
| C8-4 | 4 | 4 | 1016340001 | Root |

1,598 parcels across 49 nodes.
