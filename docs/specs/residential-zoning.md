# Residential zoning coverage

[Part B tracker](../roadmap.md#part-b-tracker) · [Tree behavior](zoning-tree.md) · [Rules, summaries and source sections](../../src/zoning-tree-config.json)

## Placement checks (OQ-3, R-043–R-046)

The 14 residential roots cover 10,793 primary BBLs in the current extract. This includes the [R8 pilot](r8-pilot.md). The other 13 roots add 9,065 parcels. The table follows the displayed order, reading each parent’s own row before its children. Zero means every parcel descends into a child. The example identifies a parcel in each district's final row.

| Code | Total | Exclusive row counts | Example BBL | Final row |
| --- | ---: | --- | --- | --- |
| R7-2 | 1621 | 1246 + 359 + 3 + 5 + 3 + 1 + 2 + 2 | 1016460025 | Commercial overlay |
| R7A | 646 | 542 + 76 + 5 + 19 + 1 + 3 | 1016550029 | Commercial overlay |
| R7B | 189 | 158 + 23 + 1 + 7 | 1016340113 | Commercial overlay |
| R7D | 199 | 0 + 197 + 2 | 1016650130 | Transit Land Use |
| R8 | 1728 | 677 + 102 + 579 + 348 + 18 + 2 + 1 + 1 | 1016110001 | Park Improvement + C1-5 |
| R8A | 386 | 124 + 189 + 48 + 2 + 14 + 9 | 1016220037 | East Harlem Corridors + C2-5 |
| R8B | 4324 | 3426 + 125 + 653 + 4 + 25 + 7 + 5 + 15 + 20 + 1 + 1 + 13 + 25 + 3 + 1 | 1013277501 | Midtown + Transit Land Use + C2-5 |
| R9 | 216 | 37 + 30 + 9 + 5 + 110 + 19 + 1 + 5 | 1009150032 | Transit Land Use + C2-5 |
| R9-1 | 2 | 1 + 1 | 1016380001 | Commercial overlay |
| R9A | 146 | 0 + 66 + 13 + 67 | 1016540025 | Transit Land Use |
| R9X | 50 | 17 + 26 + 7 | 1014040013 | Limited height · LH-1A |
| R10 | 597 | 103 + 43 + 310 + 57 + 1 + 65 + 3 + 2 + 2 + 1 + 1 + 1 + 2 + 6 | 1017450040 | East Harlem Corridors + C2-5 |
| R10A | 671 | 556 + 98 + 1 + 3 + 2 + 10 + 1 | 1015087503 | Park Improvement |
| R10H | 18 | 13 + 2 + 3 | 1013740001 | Park Improvement |

The full-extract check compared each assigned path to both overlay slots, all three special district slots and the limited-height field. All 91 nodes contain parcels in their subtree. All 10,793 BBLs occur once. EC-2 and EC-3 remain parcel attributes. District-filter matches can also occur outside these roots.

## How to read an overlap (R-043, R-044)

A list in `special` requires every listed code in any order. A single code can match any special district field. `limitedHeight` matches `LtdHeight` exactly. Combine conditions within a rule with AND. Check matching joint special districts first, then other specific rules, then `otherwise` rules. Reject a tie at the winning priority. The ordering of JSON siblings controls presentation only.

- R7A BBL 1016550029 follows East Harlem Corridors + Transit Land Use, then commercial overlay. The [conflict provision](https://zr.planning.nyc.gov/article-xiii/chapter-8/138-041) gives transit rules priority where they conflict.
- R8A's 48 Hudson Yards parcels carry C2-5. The [conversion restriction](https://zr.planning.nyc.gov/article-ix/chapter-3/93-124) depends on the use and floor elevation on the specified date. A designation alone cannot establish either condition.
- R8B includes 653 parcels in the direct LH-1A row and 50 more under Madison Avenue Preservation or Park Improvement. The [residential height provisions](https://zr.planning.nyc.gov/article-ii/chapter-3) distinguish qualifying housing. [Commercial height limits](https://zr.planning.nyc.gov/article-iii/chapter-3/33-491) apply where mapped.
- R10 BBLs 1014987501 and 1015070056 carry both Madison Avenue Preservation and Park Improvement. Only the latter carries the commercial overlay. A shared path records both designations without implying that they cover the same portion of a split lot.

## Remaining geographic limits (R-044)

Use conditional language until the extract can locate qualifying street distances, Clinton subareas, East Harlem [Map 2](https://zr.planning.nyc.gov/article-xiii/chapter-8/138-211) coverage and affected frontages or lot portions. Housing eligibility and project approvals also require project information. Summaries describe rules for comparison and do not determine parcel entitlements.
