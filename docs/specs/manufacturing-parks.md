# Manufacturing, paired districts and PARK

[Part B tracker](../roadmap.md#part-b-tracker) · [Tree behavior](zoning-tree.md) · [Configuration and source sections](../../src/zoning-tree-config.json)

## Placement and interpretation (OQ-3, R-043–R-046)

The last 12 primary codes cover 880 BBLs. The tables give each row's own count in tree order, starting at the root and visiting each branch before its siblings. Zero means all parcels descend to children. The headings in the app count the entire subtree.

## Manufacturing

| Code | BBLs | Exclusive row counts | Example BBL | Example path below root |
| --- | ---: | --- | --- | --- |
| M1-4 | 1 | 1 | 1011570001 | Root |
| M1-5 | 74 | 18 + 35 + 18 + 3 | 1007080048 | Hudson Yards |
| M1-6 | 7 | 6 + 1 | 1010867502 | Clinton |
| M1-9A | 37 | 0 + 37 | 1007850067 | Midtown South Mixed Use |
| M2-3 | 43 | 37 + 1 + 3 + 2 | 1011030023 | Clinton + Hudson River Park |
| M2-4 | 72 | 0 + 70 + 2 | 1006720001 | West Chelsea |
| M3-2 | 1 | 0 + 1 | 1011060001 | Clinton |

235 parcels across 18 nodes.

Use [§43-12](https://zr.planning.nyc.gov/article-iv/chapter-3/43-12) for general commercial and manufacturing limits and [§43-132](https://zr.planning.nyc.gov/article-iv/chapter-3/43-132) for M1-9A. Its 37 parcels stay distinct from the paired M1-9A/R12 district even though both record Midtown South Mixed Use.

For M2-3, BBL 1011030023 records Clinton and Hudson River Park, a secondary C4-7 district and MIH options. The combined branch takes priority over either special district alone. Check the [Clinton rules](https://zr.planning.nyc.gov/article-ix/chapter-6/96-30) and [receiving sites](https://zr.planning.nyc.gov/article-viii/chapter-9/89-11) before applying a transfer provision. Subareas, eligibility and permit approvals cannot be determined from the district codes.

## Paired districts

| Code | BBLs | Exclusive row counts | Example BBL | Example path below root |
| --- | ---: | --- | --- | --- |
| M1-6/R10 | 2 | 0 + 2 | 1017680004 | East Harlem Corridors |
| M1-8A/R11 | 199 | 0 + 199 | 1007990028 | Midtown South Mixed Use |
| M1-8A/R12 | 99 | 0 + 99 | 1007780007 | Midtown South Mixed Use |
| M1-9A/R12 | 294 | 0 + 282 + 8 + 4 | 1007590037 | Midtown South Mixed Use → Hudson Yards |

594 parcels across 10 nodes.

Keep each slash code intact. Read the [residential limits](https://zr.planning.nyc.gov/article-ii/chapter-3/23-22) alongside the manufacturing limits. The [mixed building cap](https://zr.planning.nyc.gov/article-xii/chapter-3/123-623) generally uses the highest applicable limit. All 594 records have MIH attributes. These alone do not establish eligibility for higher FAR.

- Both M1-6/R10 lots record East Harlem Corridors. Check [Map 2](https://zr.planning.nyc.gov/article-xiii/chapter-8/138-211) and [Park Avenue conditions](https://zr.planning.nyc.gov/article-xiii/chapter-8/138-212). BBL 1017680004 also records R10 and C2-5. Keep the overlay in details as in [D-021](../decisions.md).
- Of 294 M1-9A/R12 lots, 282 record Midtown South alone. Eight also record Midtown, including 1010127501 with Midtown listed first. Four also record Hudson Yards. All twelve are split. Read [Midtown daylight controls](https://zr.planning.nyc.gov/article-viii/chapter-1/81-25) and [Hudson Yards use provisions](https://zr.planning.nyc.gov/article-ix/chapter-3/93-134) only for applicable portions.

## PARK

| Code | BBLs | Exclusive row counts | Example BBL | Example path below root |
| --- | ---: | --- | --- | --- |
| PARK | 51 | 51 | 1007050053 | Root |

The [PLUTO dictionary, p. 13](https://s-media.nyc.gov/agencies/dcp/assets/files/pdf/data-tools/bytes/pluto_datadictionary.pdf#page=13) groups parks, ball fields, playgrounds and public spaces under PARK. Check the [public park definition](https://zr.planning.nyc.gov/article-i/chapter-2/12-10) and [exceptions to the general district rule](https://zr.planning.nyc.gov/article-i/chapter-1/11-13). Keep one row without assigning a FAR or inferring development rights.

Ten lots carry split markers, including all five with a special district recorded. BBL 1018970019 matches the R8 filter through its secondary district while remaining under PARK. BBL 1018630017 records MIH Option 1. Neither attribute establishes residential permission on parkland.
