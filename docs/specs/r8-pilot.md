# R8 pilot

**Part B · OQ-3 · Chunk 2.1** — [Part A](zoning-tree.md) · [Progress](../roadmap.md#part-b-tracker). The [configuration](../../src/zoning-tree-config.json) implements the pilot for R-043 through R-049. It supersedes the illustrative R8 counts in Part A.

## Placement

Start with the 1,728 BBLs whose `ZoneDist1` is R8. Check CL, L, TA, MiD and PI first, then commercial overlay. EC-2 and EC-3 remain parcel attributes and do not affect placement. There are no second special districts or second overlays in this subset. The hierarchy below covers current combinations. Recheck new combinations before using it with another extract.

| Heading | Inclusive | Own row | Example BBL |
| --- | ---: | ---: | --- |
| R8 | 1,728 | 677 | 1007230015 |
| ↳ C1/C2 overlay | 102 | 102 | 1007237501 |
| ↳ Clinton (CL) | 927 | 579 | 1010377502 |
| ↳ ↳ C1-5 or C2-5 | 348 | 348 | 1010410002 |
| ↳ Lincoln Square (L) | 18 | 18 | 1011170014 |
| ↳ Transit Land Use (TA) | 2 | 2 | 1015400030 |
| ↳ Midtown (MiD) | 1 | 1 | 1010490001 |
| ↳ Park Improvement (PI) with C1-5 | 1 | 1 | 1016110001 |

The 31 EC records contribute 4 parcels to the R8 own row and 27 to the direct overlay row. All four without a recorded overlay are split parcels with a secondary commercial district. Label the own row “No overlay recorded”. All 451 overlays remain visible (102 + 348 + 1). The 104 secondary-only R8 matches remain under other roots.

## Configuration

The JSON is the source for the one-sentence summaries and section links. Each root key is an exact primary district. The optional `branches` array sets display order. A `special` code matches any special district field, and an `overlay` list matches either overlay field. A branch with both requires both. The direct overlay has `otherwise: true` so Clinton and Park Improvement take precedence. Multiple matches at the same priority are errors. A `row` label identifies the parcels remaining at a node.

At 100% each rectangle has square corners and is 10 px high. Use 80% of the previous width (√LotArea / 4 rounded and bounded to 8–82 px), rounded to whole pixels. The resulting range is 6–66 px, with missing areas at 6 px. A dark corner marks split zoning. The district picker also jumps to nested branches.

## Overview and detail (R-049)

The 200 px overview shows nonmatches in 10% gray, matches in 50% gray and selections in black even when filtered out. Black ticks on the right help locate small selections. The totals below the overview count all BBLs. Hover for counts in the indicated row alone. Nearby marks can overlap at this scale.

Click to center the outlined window or drag it along the tree. Scrolling the detail view moves the outline. Use − and + to resize the rectangles from 75% to 200% in 25-point steps. Click the percentage to reset to 100%. Zoom rewraps rows while preserving BBL order and keeps a parcel near the middle in view. The overview follows the new positions.

## Review status

Q17 includes a general housing qualification. Q18 combines C1 and C2 without retail subheadings. Q19 combines PI with C1-5. Q20 retains EC-2 and EC-3 at parcel level. The PI parcel is split R8/R9, so the path reports recorded designations without asserting their spatial overlap.

No R8 record has limited height. Three have MIH options (1015940029, 1016110015, 1016110001). Keep those options visible in details pending wide-street data. The 8.64 FAR provision in [§23-22](https://zr.planning.nyc.gov/article-ii/chapter-3/23-22) requires specific housing and location conditions outside MIH areas. Revisit street distance, partial coverage and [height rules](https://zr.planning.nyc.gov/article-ii/chapter-3/23-432) together. Clinton subareas and designated frontage coverage also need spatial confirmation. Do not derive them from the parcel address.
