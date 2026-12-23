# Roadmap

**Chunk 4.6 live and verified · Next is 5.1.** Milestones 1 and 2 are closed locally. Chunk 3.1 is complete. Chunk 3.2 is live and verified. Chunk 3.3 is verified locally. Chunks 3.4 and 3.5 are live. The owner verified shared login on a second computer and the workshop network. Workshop performance testing remains in 3.6. Chunks 4.1–4.3 are live. The 4.4 collaboration rehearsal passed. Next, compare candidate and skip examples to define cluster similarity. The first workshop target is mid-January 2027. The MVP covers Milestones 1–5, including clustering.

## Delivery plan

| Milestone | Outcome | Open questions |
| --- | --- | --- |
| 1. Local parcel exploration | Inspect, color, filter and select parcels on a desktop map. | OQ-5 verified locally, workshop check pending |
| 2. Zoning tree | Explore the same parcels by zoning while retaining analytical state. | OQ-5 verified locally, workshop check pending |
| 3. Hosting and storage | Host the app, refresh parcels and load, sync and download Soft Sites. | OQ-1 and OQ-2 approach agreed, workshop check pending (OQ-5) |
| 4. Collaborative scenarios | Log in with the workshop password, filter privately and save shared edits immediately. | |
| 5. Clusters and workshop rehearsal | Explore similarity and verify the complete workflow across three views. | OQ-4 and OQ-5 for clusters |
| 6. Data interchange and refinement | Consider other exports and workflow improvements after the MVP. | |
| 7. Future scope | Defer scenario management and future requests. | |

**Schedule risk.** Workshop performance and similarity criteria remain open. Before Milestone 5, identify a few parcels planners expect to be similar or different. Use those examples to test the rules before building each full view. Reserve time before the workshop to rehearse on separate computers.

## Milestone 1 — Local parcel exploration

**Closed.** Chunks 1.1–1.7 deliver the local map with configurable details, coloring, filtering and selection. The final preparation verified 16,588 parcels and matched all four sample CSV rows. All 31 tests passed after independent review, including seven Python tests, twelve JavaScript unit tests and twelve Chrome tests. New checks cover filter ranges, scale and legend agreement, uniform fill, polygon validation and Shift timing (R-035, R-036, R-039).

The three final benchmark runs met R-042. Median load was 537 ms, pan and zoom each reached 59 FPS, and selecting the entire extract took 190 ms. The chunk records below retain the measurements and test counts from each stage.

### Chunk 1.1 — Prepare and load the local parcel data

**Status** Verified locally on 2026-12-18. **Branch** `feature/1-1-local-parcels`.

Use the [parcel data specification](specs/parcel-data.md) and [R-003, R-006 and R-027](requirements.md). This chunk establishes parcel identity and checks the input for R-006. Hosted CSV import belongs to Milestone 3.

**Verification** — [Commands](../README.md) and [field inventory](specs/parcel-data.md). Tested with Python 3.14.3 and QGIS GDAL 3.13.3.

- [x] R-027 — Headless Chrome loaded 16,588 parcels and displayed the first record and MultiPolygon from localhost after preparation without a CSV.
- [x] R-003 — All 16,588 unique BBLs and 21 other retained fields matched SQLite. No discrepancies. For output positions 1, 8,294 and 16,587, transform the first exterior ring back with `gdaltransform -s_srs EPSG:4326 -t_srs EPSG:2263` and compare to the source ring by BBL. Vertex counts matched (12, 9, 5). Every sampled vertex was within 0.022 US survey feet of a source vertex.
- [x] R-006 — All four supplied rows matched. The synthetic fixture preserved both group memberships, skipped an unknown BBL and kept the base record and count unchanged.
- [x] Repeatability — Two runs with and without CSV checking produced identical SHA-256 digests for the GeoJSON. All four unittest cases passed.

Chunk 1.3 expanded the extract to 42 fields.

### Chunk 1.2 — Map and layout

**Status** Revised and verified locally on 2026-12-19. Visual review approved by the project owner. **Branch** `codex/1-2-map-layout`.

See the [visual specification](specs/visual.md), [renderer decision](decisions.md) and [verification commands](../README.md). Tested with the full extract in headless Chrome 159 on this Mac.

- [x] R-001, R-029 — At 1440 × 1024 the 80 px header splits at 240 px and the map starts at x = 360. At 1024 × 700 the map measures 744 × 620. Confirmed the scenario dropdown, unfiltered count, empty detail panel, map controls and disabled future actions.
- [x] R-011 — Reviewed the grayscale basemap and purple lots at full extent and at zoom 16 near West 75th Street. Verified drag, wheel, zoom button, fit and resize. MapLibre returned 16,588 distinct BBL IDs from the rendered parcel layer initially, after fit and after fitting the smaller viewport.
- [x] R-027 — Verified preparation with and without the CSV. All four Python checks and both browser tests passed. Simulated HTTP 503 from the basemap provider left local navigation working. Missing GeoJSON showed an error and disabled navigation.
- [x] OQ-5, initial map check — One 1440 × 1024 run reached MapLibre's loaded state in about 0.61 s from navigation. The median interval between render events was 16.7 ms across 45 samples during a 220 px drag and its settling motion. Chunk 1.7 repeated the check with filtering, coloring and selection. Workshop hardware verification belongs to Milestone 3.

**Visual revision, 2026-12-19**

- [x] R-029, R-030 — Reviewed the minimalist shell at 1440 × 1024 and 1024 × 700. The header and sidebar kept their positions. Confirmed the removal of the logo, help control, illustration and area footer.
- [x] R-030 — Verified one Scenario 1 row with Sync, the Create new scenario action, both filter previews, the four approved swatches and dismissal with Escape or outside click. All 16,588 parcels remain in the count. Five Python and three Chrome tests passed, including zero and multiple numbered filenames in fixtures.
- [x] Project owner approved the revised preview and the transition to 1.3. Chunks 1.4 and 1.5 replaced the preview menus with coloring and filtering. The hosted menu replaces the preview in Milestone 3.

### Chunk 1.3 — Parcel inspection

**Status** Verified locally on `codex/1-3-parcel-inspection` and approved by the project owner. See the [visual spec](specs/visual.md), [inventory](specs/geopackage-fields.md) and [configuration guide](../README.md).

- [x] R-017 (base attributes), R-032 — Preparation compared 42 fields across all 16,588 parcels with SQLite. Verified the Central Park parcel (1011110001), including land use 09, lot area 36,590,000 ft², zero built FAR and missing floor count. Shared comment and group tags remain in Milestone 4.
- [x] R-031 — Chrome checked hover, persistent inspection, replacement with 1011300001 (7 floors and 1.84 built FAR), Escape and clearing on empty map space. Chunk 1.6 supersedes separate inspection with R-038 and R-040.
- [x] R-033 — Verified ten initially visible rows under address and BBL, five closed sections and a custom configuration with a hidden field and changed label. Six Python tests and five Chrome tests passed.

### Chunk 1.4 — Thematic coloring

**Status** Verified locally on `codex/1-4-thematic-coloring` and approved by the project owner. See [visual rules](specs/visual.md) and [configuration](../README.md).

- [x] R-014, R-035 — Exercised ten attributes in Chrome. Evaluated MapLibre expressions on all 16,588 records. Land use counts include 8,207 residential, 4,264 mixed and 36 missing. Zoning shows 68 primary codes. Verified five quantile classes for each area field and built FAR, and 573 missing years including zeros.
- [x] R-034, R-035 — Tested scrolling, menu placement at 1024 px, switching attributes and restoring uniform fill while retaining inspection. Six Python, three scale and six browser tests passed.
- [x] Verified both indicators together in 1.5.

### Chunk 1.5 — Filtering

**Status** Verified locally on `codex/1-5-filtering` and approved by the project owner. See [controls](specs/visual.md), [configuration](../README.md) and [counting rules](decisions.md).

- [x] R-015, R-034 — In Chrome, mixed use or commercial matched 6,676 parcels. Adding built FAR ≤ 4 produced 2,856, matching the full-extract calculation. Both indicators appeared on Land use. Dimmed Central Park remained inspectable.
- [x] R-036 — Verified secondary districts (C6-1 matched 3, R8 matched 1,832), special district TA (264), missing ownership, split zoning, preservation flags, typed bounds and missing values. Exercised all six sliders by mouse at 1024 × 700.
- [x] R-037 — With the same FAR limit the land use menu showed 2,137 mixed use, 719 commercial and 5,763 residential. Clearing Land use left 9,901 matches. Including unknown FAR added seven. Global reset kept the inspected parcel and coloring. Seven Python tests, five JavaScript unit tests and nine Chrome tests passed.

### Chunk 1.6 — Map selection

**Status** Verified locally on `codex/1-6-selection` and approved by the project owner. See the [interaction rules](specs/visual.md) and [decision D-015](decisions.md). Seven Python tests, eight JavaScript unit tests and eleven Chrome tests passed.

- [x] R-038, R-040 — In Chrome, Shift-click grew the selection from one to two and back to one. The count gave way to details for BBL 1011300001. Clear selection, empty space and Escape restored the empty panel.
- [x] R-039 — At 1440 × 1024 and 1024 × 700, Chrome verified the area button aligns with the view selector with a 12 px gap and clears the north arrow. Toggling it off cancels drawing.
- [x] R-039 — Tested concave polygons, boundaries, holes and multipart centroids. Cancelling an unfinished polygon retained Central Park. A smaller polygon selected 813 parcels and an enclosing polygon selected all 16,588.
- [x] R-016, R-037, R-039 — Checked selection outlines on the map. With Commercial active, an enclosing polygon selected 2,412 parcels. Shift kept the previously selected park for 2,413. Clearing filters preserved the selected count.

### Chunk 1.7 — Integration and performance

**Status** Verified locally on `codex/1-7-integration` and approved by the project owner. Seven Python checks, nine JavaScript unit tests and twelve Chrome tests passed. See the [verification commands](../README.md) and [renderer decision D-016](decisions.md).

- [x] R-011, R-014 through R-017 — At 1440 × 1024, selecting Central Park, filtering to Commercial and coloring by Built FAR kept the dimmed park outlined and its details visible. Checked the outline at zoom 16. After resize and fit at 1024 × 700, the rendered map again contained 16,588 distinct BBLs and one selected BBL.
- [x] R-036 through R-040 — Commercial with Built FAR ≤ 4 matched 719 parcels. An enclosing polygon selected 719. With two parcels selected, a zero-match filter retained both rendered outlines. Clearing filters retained their BBLs and coloring. With all 16,588 selected, filtering to zero preserved the count and a new click restored single-parcel details.
- [x] R-042, OQ-5 — All three local runs met the provisional targets. Retain MapLibre for the map. The tree and cluster evaluations belong to Milestones 2 and 5.

Three fresh browser contexts in headless Chrome 159.0.8154.112 on Apple M4 with Metal, 1280 × 800, live street tiles, local GeoJSON and MapLibre GL JS 5.24.2. Load measures navigation to a loaded map with selection enabled. Other latencies run from the input event to the first loaded MapLibre render, including the final double-click for polygons. FPS counts render events during separate one-second pan and zoom animations with 719 selected parcels. These are local renderer measurements. They exclude physical screen presentation.

| Interaction | Target | Median | Observed range |
| --- | ---: | ---: | ---: |
| Initial load | < 3,000 ms | 580 ms | 547–616 ms |
| Pan / zoom | ≥ 30 FPS | 59 / 59 FPS | 59 each |
| Select Central Park | < 100 ms | 48 ms | 47–48 ms |
| Filter Commercial | < 200 ms | 116 ms | 116 ms |
| Add Built FAR ≤ 4 | < 200 ms | 94 ms | 94–95 ms |
| Color by Built FAR | < 200 ms | 100 ms | 100 ms |
| Polygon, 719 matches | < 500 ms | 29 ms | 28–29 ms |
| Clear filters | < 200 ms | 111 ms | 95–129 ms |
| Polygon, all parcels | < 500 ms | 227 ms | 180–229 ms |
| Built FAR ≤ 20 with all selected | < 200 ms | 96 ms | 95–96 ms |
| Zero matches with all selected | < 200 ms | 80 ms | 80 ms |
| Replace all with one parcel | < 100 ms | 30 ms | 29–30 ms |

Before optimization, median times were 477 ms for Commercial, 617 ms for recoloring and 526 ms for clearing filters. Adding the narrower FAR criterion took 59 ms before and 94 ms after. The change keeps both broad and narrow updates within target.

## Milestone 2 — Zoning tree

**Closed.** Chunks 2.1–2.5 deliver the full zoning tree and shared exploration state. Preparation verified all 16,588 parcels and matched four sample CSV records. All 56 tests passed after review (7 Python, 21 JavaScript unit and 28 Chrome). Workshop verification remains in Milestone 3.

**Chunk 2.1 · OQ-3** — Branch `codex/2-1-zoning-tree`. [Part A](specs/zoning-tree.md) defines the behavior. [D-017](decisions.md) records why. Part B is complete for the current extract.

- [x] Specify district paths, residual rows, nesting and the fully expanded initial tree (R-043, R-044). The R8 example places 1010410002 only in the nested overlay row. Verified the four populations in the prepared extract as 698 + 103 + 579 + 348 = 1,728.
- [x] Specify unique placement, split marking, stable counts and cross-view behavior (R-045–R-047). Verified 1,762 split flags, including 82 without a second base district. R8 matches 1,832 BBLs, including 1010770001 under R8A. The pilot below tests these rules in Chrome.
- [x] Implement the [R8 pilot](specs/r8-pilot.md) before further research. The eight exclusive rows contain 677, 102, 579, 348, 18, 2, 1 and 1 parcels. The original four-row sketch above remains a design example.
- [x] Test the full extract in Chrome. Verified 68 roots, 16,588 unique BBLs, secondary matches at stable positions, state across views and a polygon around 1010410002 after scrolling. Reviewed at 1440 × 1024 and 1024 × 700. Preparation matched all four CSV rows. Seven Python, fifteen JavaScript unit and fourteen Chrome tests passed. The laptop needs scrolling to reach the first child. Jump to provides direct branch access.
- [x] Pilot feedback (R-045, R-049) — Reduced widths to 80% and height to 10 px, removed rounding and added the [linked overview](specs/r8-pilot.md). Chrome measured 17,206 elements within the tree, including 16,588 parcel spans. Three local 1440 × 1024 headless runs with street requests blocked gave medians of 157 ms to open the tree from a loaded map, 33 ms for a single selection and 71 ms to filter to 8,207 residential parcels. Measured programmatic clicks through the next frame after overview setup or two animation frames for updates. These are pilot timings, not workshop benchmarks.
- [x] **Pilot usability review.** The project owner accepted the workflow and requested a 200 px overview with 10% gray nonmatches, 50% gray matches and black selections. Chrome verified the canvas colors and width. Both 1024 × 700 and 1440 × 1024 fit without horizontal overflow. Seven Python and 30 JavaScript and browser tests passed.

- [x] Residential batch (R-043–R-048, [D-020](decisions.md)). Verified 91 sourced nodes and 10,793 unique residential BBLs with no ambiguous paths. All 41 tests passed (7 Python, 18 JavaScript unit and 16 Chrome). Preparation matched four sample CSV rows. See [per-district counts and examples](specs/residential-zoning.md).
- [x] Commercial batches (R-043–R-049, [D-021](decisions.md)). Verified 107 sourced nodes and 4,915 unique commercial BBLs. All 43 tests passed (7 Python, 19 JavaScript unit and 17 Chrome). Preparation matched all four CSV records. Checked the C5-1 layout at 1024 × 700 and 1440 × 1024 without horizontal overflow. See [counts, examples and limitations](specs/commercial-zoning.md).

- [x] Manufacturing, paired districts and PARK (R-043–R-049, [D-022](decisions.md)). Verified 29 sourced nodes for 880 BBLs and one unambiguous placement per BBL across all 227 nodes. Chrome checked paired, combined and split PARK selections at 1024 × 700 without horizontal overflow. Preparation matched all four sample records. All 45 tests passed (7 Python, 20 JavaScript unit and 18 Chrome).

### Part B tracker

**68 of 68 primary codes configured.** The [configuration](../src/zoning-tree-config.json) covers all 16,588 parcels exactly once.

| Batch | Primary codes | Progress |
| --- | --- | --- |
| R8 pilot | R8 | [Pilot reviewed](specs/r8-pilot.md) |
| Other residential | R7-2, R7A, R7B, R7D, R8A, R8B, R9, R9-1, R9A, R9X, R10, R10A, R10H | [Configured and verified](specs/residential-zoning.md) · 9,065 additional BBLs |
| C1 and C2 | C1-7, C1-7A, C1-8, C1-8A, C1-8X, C1-9, C1-9A, C2-6, C2-7, C2-7A, C2-8, C2-8A | [Configured and verified](specs/commercial-zoning.md) · 1,516 BBLs |
| C4 and C5 | C4-2F, C4-5, C4-5A, C4-5X, C4-6, C4-6A, C4-7, C5-1, C5-1A, C5-2, C5-2.5, C5-3, C5-P | [Configured and verified](specs/commercial-zoning.md) · 1,801 BBLs |
| C6 and C8 | C6-2, C6-2A, C6-3, C6-3A, C6-3X, C6-4, C6-4.5, C6-4A, C6-4M, C6-4X, C6-5, C6-5.5, C6-6, C6-6.5, C6-7, C6-7T, C8-4 | [Configured and verified](specs/commercial-zoning.md) · 1,598 BBLs |
| Manufacturing and paired | M1-4, M1-5, M1-6, M1-6/R10, M1-8A/R11, M1-8A/R12, M1-9A, M1-9A/R12, M2-3, M2-4, M3-2 | [Configured and verified](specs/manufacturing-parks.md) · 235 manufacturing and 594 paired BBLs |
| Other | PARK | [Configured and verified](specs/manufacturing-parks.md) · 51 BBLs |

**On data refresh.** Check new codes, example paths, source sections and exclusive counts before updating the tracker. Revisit MIH when wide-street data arrives. Clinton subareas and designated frontages remain conditional.

### Chunk 2.2 Full tree layout and responsiveness

**Verified locally** on `codex/2-2-tree-performance`. Retain the existing renderer and width limits ([D-023](decisions.md)).

- [x] R-043, R-045 — Verified 68 roots, 227 rows and 16,588 unique rectangles. Chrome checked ascending BBLs, bounds, wrapping and 10 px height at both sizes. At 1024 × 700 the 677 parcels in the first R8 row wrap to 39 lines, compared with 22 at 1440 × 1024. Inspected both layouts. No horizontal overflow or row displacement after filtering to Commercial.
- [x] R-045 — Quadrupling area from 1,600 to 6,400 ft² doubles width from 8 to 16 px. Clicked all six missing areas at 6 px and Central Park at 66 px at both sizes. Preparation matched four sample records. All 46 tests passed (7 Python, 20 JavaScript unit and 19 Chrome).
- [x] OQ-5 — Six local runs met the provisional map comparison targets for selection, filtering, coloring and polygon completion. Scroll updates exceeded 30 FPS in every run. Opening and discrete zoom are reported separately from map loading and continuous zoom.

[Benchmark](../tests/tree-benchmark.mjs) in headless Chrome 159 with street requests blocked. Each column shows the median and range of three fresh contexts. Open starts from a loaded map and includes configuration fetch, layout and overview setup. Interaction times run from input dispatch through the next animation frame after a paint opportunity. Scroll FPS counts animation callbacks during a scripted 3,000 px scroll over one second. These measurements exclude network tiles and do not establish workshop performance.

| Action | 1024 × 700 | 1440 × 1024 |
| --- | ---: | ---: |
| Open tree | 160 ms (159–166) | 162 ms (161–163) |
| Select one parcel | 30 ms (29–30) | 33 ms (32–33) |
| Filter Commercial | 82 ms (82–87) | 96 ms (95–97) |
| Add Built FAR ≤ 4 | 43 ms (42–50) | 53 ms (53–54) |
| Color by Built FAR | 46 ms (45–47) | 55 ms (55–56) |
| Clear filters | 97 ms (94–101) | 105 ms (105–107) |
| Zoom to 125% | 94 ms (92–95) | 110 ms (108–111) |
| Finish visible R8 polygon | 38 ms (37–40), 677 selected | 56 ms (56–57), 1,651 selected |
| Scroll | 59 FPS (59–59) | 53 FPS (51–54) |

### Chunk 2.3 Filter counts and stable placement

**Verified locally** on `codex/2-3-tree-filters` (R-015, R-036, R-045, R-046). Chrome compared every matching BBL to the map opacity expression at 1024 × 700 and 1440 × 1024. All 227 parcel strips kept their positions and dimensions through both filters and resets. Clinton gave 927 / 1,728 at R8, 0 / 102 on its direct overlay, 927 / 927 in Clinton and 348 / 348 on the nested overlay. These follow the [implemented eight rows](specs/r8-pilot.md). R8 gave 1,832 matches, including 104 secondary matches. Split lot 1010770001 remained under R8A.

### Chunk 2.4 Selection, sidebar and cross-view state

**Verified locally** on `codex/2-4-tree-state` ([D-005](decisions.md), R-014–R-017, R-038, R-040, R-047). With R8 active, Chrome verified hover and inspection of dimmed 1010127501, including all three zoning codes. Shift-click combined dimmed Central Park with 1010770001 at 666 11 Avenue. Both outlines, 1,832 matches, the sidebar count and Built FAR coloring survived map → tree → map. Clearing filters preserved both BBLs. Toggling back to one restored the address. Clear selection, Escape outside a menu and empty space restored the empty panel.

### Chunk 2.5 Tree polygon selection and final integration

**Verified locally** on `codex/2-5-tree-polygons` (R-012, R-014–R-017, R-039, R-041, R-047). At R8 with Built FAR ≤ 6, Chrome selected two interior centers and one boundary center, excluding the dimmed and outside centers. Shift at activation, first corner or completion preserved an existing dimmed parcel for four selections. Escape, toggling off and switching views cancelled the unfinished polygon without changing those BBLs. Navigation resumed after cancellation.

A regression test reproduced an unintended selection behind the toolbar after scrolling. Tree polygons now test only visible centers. With the R8 filter, a polygon around 1010770001 under R8A retained the same map outline, 1,832 matches, Built FAR coloring and parcel details on return.

### Milestone 2 review

Chunk 2.5 is committed in `251962a`. Review regressions cover classic scrollbars, Shift-click text highlighting, district display order and cancellation on tree resize ([D-024](decisions.md)). All review questions are resolved ([D-025](decisions.md)).

- [x] R-043, R-044 — The owner deferred subgroups and short annotations until a district needs them. None of the 68 primary codes requires a subgroup within a row.
- [x] R-038, R-048, R-050 — Chrome verified that clicking headings and labels or selecting summary text preserves the parcel and sidebar. Escape clears selection with Jump to focused and closed.

## Milestone 3 — Hosting and storage

**In progress.** The owner approved one shared Soft Sites CSV in R2 with in-app editing, manual Sync and download (OQ-1, OQ-2). See [D-026 through D-028 and D-031 through D-034](decisions.md), the [hosted scenario rules](specs/hosted-scenarios.md) and [requirements](requirements.md). Record evidence here as each chunk is verified.

### Chunk 3.1 — Host the map and tree

**Closed** on `codex/3-1-cloudflare-hosting`. [Cloudflare setup and verification](../README.md#cloudflare-hosting). Deployed Cloudflare version `9a9de369-6e23-4d63-b1d5-862d5511b2c6`.

- [x] R-042, OQ-5 — Ran the [map and tree benchmarks](../README.md#tests) on the owner-confirmed workshop Mac with Chrome 159, WebGL 2 and Apple M4 Metal. Three localhost map runs with network tiles met targets. Median load 603 ms, pan and zoom 59 FPS, click 63 ms, full-area selection 180 ms. Filter and color changes took at most 130 ms. Tree runs blocked street tiles. Across three runs per width, median open was 170 ms at 1024 px and 169 ms at 1440 px, scrolling 57 and 51 FPS respectively. Single selection took 29–34 ms and polygon completion 36–55 ms. Hosted network performance remains for 3.6.
- [x] R-051, R-058 — Preparation verified 16,588 parcels and all four sample BBLs. Wrangler 4.176.0 passed a dry run. Ten Python tests and 49 JS/Chrome tests passed with the browser suite on the local Worker. A separate preview test confirmed noindex for the page, GeoJSON and config, and 404 for the source GeoPackage, sample CSV, `.env`, Wrangler config and headers file.
- [x] R-011, R-012, R-051, R-058 — Two fresh Chrome sessions on the workshop Mac opened the public URL without login at 1440 and 1024 px. Both displayed 16,588 parcels, showed 16,588 distinct BBLs in the tree and returned to the map. Live responses included `noindex, nofollow` for the page, GeoJSON and config. All five private paths from the preview check returned 404.
- [x] R-002, R-028 — The owner confirmed that the hosted app showed 16,588 parcels and both Map and Zoning tree worked on a second computer. Shared scenario exchange remains for 3.6.

### Chunk 3.2 — Refresh the parcel extract

**Closed** on `codex/3-2-refresh-parcels`. See the [refresh walkthrough](../README.md#refresh-the-parcel-extract).

- [x] R-003, R-027, R-052 — Rehearsed on an isolated GeoPackage copy. Changed an address and geometry, configured a new TestRank field, added one BBL and removed two. Two preparations produced identical GeoJSON for 16,587 parcels. Both Wrangler dry runs passed. Chrome selected the revised parcel at its new location, displayed the changed address and rank, retained the rank in the tree and verified the added BBL, both removals and 16,587 unique tree IDs.
- [x] 3.2a · R-003, R-052, R-060, R-061 — Verified the revised GeoPackage, 7,792 unique BBLs, 45 attributes and all four sample CSV matches. Checked Full, Partial and None, both signed scales, midpoint labels, zero and 39 missing percentages. Confirmed the three excluded columns are absent.
- [x] 3.2b · R-043 through R-049, R-062 — [Revised tree rules](specs/zoning-tree.md) cover 43 districts and 104 populated nodes. Verified one rectangle per BBL, 23 rows with wide-street subgroups, both new commercial codes, West Chelsea paths and conditional Clinton height text.
- [x] 3.2c · R-027, R-042, R-060 through R-062 — 11 Python and 52 JS/Chrome checks passed, including signed range filtering, map/tree fills, ordering and selection. Wrangler dry run passed. Chrome 159 on M4 gave median map load 446 ms, pan and zoom 59 FPS, full selection 94 ms. Median tree open was 102 ms at 1024 px and 114 ms at 1440 px, scroll 59 and 60 FPS.
- [x] 3.2d · R-052, R-060 through R-062 — Deployed version `73d6fe63-f866-4b27-8ded-5bfb9b591644` to the same Worker after all 63 local checks passed. All seven changed assets matched the tested build byte for byte. Fresh Chrome sessions at 1440 and 1024 px on one Mac confirmed 7,792 parcels, 43 districts, both updated R8 labels, numbers above both diverging bars without the old headings, and selection retained on return to the map. Repeat with saved scenarios on separate computers in 3.6.

### Chunk 3.3 — Validate the Soft Sites CSV

**Verified locally** on `codex/3-3-scenario-csv`. See the [commands](../README.md#check-soft-sites-locally), [format](specs/hosted-scenarios.md) and [tests](../tests/scenario.test.mjs). All 11 Python and 60 JavaScript/Chrome tests passed, including eight scenario tests with the local sample present.

- [x] R-003, R-006, R-018, R-057, R-064 — Verified 264 unique annotated BBLs against 7,792 parcels. 263 matched and CB4 lot `1010510006` remained in the CSV. Verified four descriptions and totals of 188 BKREA, 20 CB7, 46 CB4 and 105 Crystal’s list. 89 lots belong to multiple groups. Both preparation paths produced unchanged parcel GeoJSON and source CSV digests. All four legacy fixture BBLs matched.
- [x] R-009, R-055, R-056, R-064 — Verified empty groups, moved or absent metadata, first comment creation, lowercase flags, quoted multiline text, extra-only rows, signed numbers, zero, leading zeroes and removal after the last annotation. Python’s CSV reader independently matched every supplied field in both serialized outputs.
- [x] R-058, R-064, R-073 — Verified rejection of malformed records, duplicate or invalid BBLs, duplicate metadata, blank or duplicate group names and invalid flags on unmatched rows. The CLI reported row 2 and `group:CB4` for a bad flag and rejected invalid UTF-8. Checked download-only tab prefixes, including quoted fields and signed-number exceptions, with JavaScript and Python CSV readers. Spreadsheet application behavior was not tested.

### Chunk 3.4 — Store and update Soft Sites in R2

**Live** on the existing Worker. Branch `codex/3-4-scenario-storage`. See the [Worker tests](../tests/worker.test.mjs), [limits](specs/hosted-scenarios.md) and [recovery procedure](../README.md#initialize-and-recover-soft-sites).

- [x] R-051, R-052, R-055 through R-058, R-063, R-073 — Seeded one private Standard R2 bucket and confirmed the remote file matched the 5,034-byte source. Both deployments preserved it. Verified rejection of oversized and invalid requests, fixed keys and download protection. A local burst of 65 invalid writes returned 59 validation errors and six HTTP 429 responses. A normal write uses one read and two puts. At 1,000 uncontended edits of 10 KB each that is 2,000 Class A operations, 1,000 Class B and about 10 MB of recovery data, within the [R2 free allowance](https://developers.cloudflare.com/r2/pricing/). Retries cost extra. This is an estimate, not a bill or a sustained-load guarantee.
- [x] R-009, R-010, R-018, R-056, R-057, R-065, R-068 through R-072 — Tested set/clear, add/remove, empty and populated groups, stale clients, duplicate creation, invalid batches, custom fields and unmatched lots. Two concurrent edits to one lot via a local Worker using remote R2 completed in 856 and 2,821 ms. Both survived. Only the isolated rehearsal copy was edited.
- [x] R-059, R-065 — Confirmed the enabled 30-day rule for `recovery/`. A race created three backup objects, including the original and the intermediate state. All three known URLs returned 404. Restored the isolated copy from the original backup and compared both restored and workshop CSVs byte for byte to source. Expiry verified by configuration, without waiting 30 days.

### Chunk 3.5 — Open, sync and download Soft Sites

**Live** on `codex/3-5-scenario-menu` with the spreadsheet correction from 3.6. Group controls follow in Milestone 4.

- [x] R-001, R-007, R-008, R-027, R-030, R-055, R-057, R-063 — Verified Soft Sites, 264 annotated lots, four groups, one unmatched, Sync and Download CSV in Chrome. All 64 static app tests passed without R2. The disabled localhost preview remains available.
- [x] R-055, R-066, R-072, R-073 — [Preview tests](../tests/map.test.mjs) downloaded a newly created group while the browser still had its old counts. Forced HTTP 503 and retried Sync. The selected lot, R8 filter, coloring, tree scroll, lot position, map center and zoom stayed unchanged. Numbers evaluated a tab-prefixed formula. Retested the corrected download with tab and apostrophe. Both `=1+2` and `+3+4` imported as text and −8.25 stayed numeric.

### Chunk 3.6 — Rehearse hosted access and recovery

**Workshop network confirmation pending** on `codex/3-6-hosted-rehearsal`. Live version `38fa93c5-35aa-4f71-9540-abd40493eb2e`. [Rehearsal commands](../README.md#tests).

- [x] R-002, R-028, R-051, R-055 through R-059, R-063 — On one Mac, 20 independent Chrome sessions opened the deployed app with staggered page loads. All 20 synced and downloaded matching CSVs in a parallel burst lasting 483 ms. Checked tree and map at 1024 and 1440 px. Verified owner recovery in 3.4.
- [x] R-042, R-058, OQ-5 — Hosted Chrome 159 on Apple M4. Across three map runs median load was 1,278 ms, pan and zoom 59 FPS, selection 46 ms, full-area selection 96 ms. Filter and color changes took at most 147 ms. Tree median open was 134 ms at both widths, scroll 59 FPS at 1024 px and 60 FPS at 1440 px. Tree runs blocked street tiles. Measurements preceded the download-only correction.
- [x] R-052, R-057 — After redeployment the remote CSV still matched the original. In the local Worker browser test, removing CB4 lot 1006700001 from the parcel response increased unmatched lots from one to two with its membership intact. Restoring the full response returned the count to one. Final checks passed, 67 Worker preview tests and 11 Python tests.
- [x] R-028 — The project owner confirmed checking Soft Sites Sync and Download CSV on a second computer.
- [ ] R-042, OQ-5 — Verify hosted performance on the workshop network. Include the interactive edits rehearsed in 4.4.

## Milestone 4 — Collaborative scenarios

Build on the verified storage operations and menu from Milestone 3. Use the [desktop controls](specs/visual.md) and [save rules](specs/hosted-scenarios.md). Run edits against a test copy.

### Chunk 4.1 — Filter by group

**Live and verified** on `codex/4-1-group-filtering`. Worker version `65c75e92-6c08-44b6-8e78-caccbf010688`. All 11 Python and 69 Worker preview checks passed, including [group matching](../tests/filters.test.mjs) and [cross-view checks](../tests/map.test.mjs).

- [x] R-008, R-015, R-016, R-022, R-023, R-036, R-037, R-039, R-046, R-047, R-067 — Verified descriptions on hover and focus, active funnel, ANY default, ALL, group Clear and Clear all filters. BKREA and Crystal’s list matched 221 for ANY and 72 for ALL. CB7 and CB4 matched 65 and zero. Clearing restored all 7,792 parcels. No filter action wrote to the scenario. Two independent live Chrome sessions at 1024 and 1440 px kept different group choices and counts (72 and 65) across Sync and the tree switch.
- [x] R-014, R-022, R-041, R-049, R-066, R-067 — CB7 and Community facilities matched 16 lots. Verified attribute count, map opacity, area selection, tree and overview. Simulated a membership removal on Sync. The result dropped to 15 while all 16 stayed selected, including one dimmed lot. Land use coloring, group choices and ALL persisted. With no matches, tree area selection skipped the dimmed lot.

### Chunk 4.2 — Edit one parcel and create empty groups

**Live and verified** on `codex/4-2-parcel-annotations`. Worker version `4fbc8ccd-2d4f-49ed-bc72-a11adc70eca1`. All 11 Python, 65 static app and 73 Worker preview checks passed, including four new [browser tests](../tests/map.test.mjs). All write tests used disposable local R2 data.

- [x] R-017, R-018, R-065, R-067 through R-069 — Created empty groups with and without a selection. Checked duplicate rejection, optional description, failed creation and retry, CSV columns and Sync. Added two memberships on an unannotated lot. Removed one by tag while filtered and verified the selected lot dimmed and kept its other group. Unchecking the final group removed the empty CSV row.
- [x] R-003, R-009, R-066, R-071, R-072 — Verified quoted multiline comments, overwrite, clearing and CSV values. A draft survived Sync over another planner’s change. Cancel restored that change. Tested Stay, Discard and Save on selection changes, Escape dismissal, failed saves and retries. A map draft survived a group edit, a view switch and a failed save on exit.
- [x] Hosted check — Initial live checks timed out. Confirmed asset and API responses and repeated the checks twice in fresh Chrome sessions at 1024 and 1440 px. Verified CB4 on 1006700001, the checked menu item, preserved draft through Sync and view change, group dialog and Cancel with zero writes.

### Chunk 4.3 — Edit multiple lots and create groups from selection

**Live and verified** on `codex/4-3-bulk-memberships`. Worker version `341bfe5c-9418-4132-9e7c-37071c506526`. All 11 Python, 65 static app and 74 Worker preview checks passed. Also ran the [Worker tests](../tests/worker.test.mjs) with the added name conflict case. All five passed.

- [x] R-010, R-016, R-018, R-040, R-065, R-068, R-070 — [Chrome](../tests/map.test.mjs) created a group from one lot, selected a second dimmed lot and verified Add to… before Clear selection. Checked 0/2, 1/2 and 2/2 and the cycle back to mixed. One Apply created a described group and changed three memberships across both lots. Compared every row, including unselected lots and untouched columns. The filter recomputed without losing the selection.
- [x] R-065, R-070, R-072 — Cancel and Escape discarded staged edits without a write. A simulated 503 preserved the proposed group and selected BBLs. Retry sent the same batch. The Worker rejected a conflicting name before any write and accepted the corrected batch with one recovery copy. All write tests used disposable data. Live Chrome sessions at 1024 and 1440 px verified the dialog, mixed state, staging and Cancel in the tree and map with writes blocked.

### Chunk 4.4 — Rehearse with independent planners

**Verified** on `codex/4-4-collaboration-rehearsal`. Ran the [Chrome rehearsal](../tests/collaboration-rehearsal.mjs) with a local Worker, first with disposable local storage and then with an isolated R2 copy of the original CSV under the expiring recovery prefix. Two editors and 18 viewers shared one Mac with external tiles blocked. The live workshop CSV checksum stayed unchanged. All 11 Python and 66 npm tests passed. No deployment needed.

- [x] R-007 through R-010, R-020, R-028, R-055 through R-059, R-065, R-066 — Alice created Shortlist from 1006700001 and 1006740001. Bob commented on the first lot without syncing. His download contained both changes while his open group list stayed unchanged. Sync brought both edits to Alice’s tree and Bob’s map. Compared position, zoom, coloring, attribute and group filters, ANY/ALL and selection before and after. Checked the entire CSV including descriptions and the unmatched BBL.
- [x] R-009, R-058, R-059, R-065 through R-072, OQ-5 — Bob’s later save replaced Alice’s comment and both Shortlist memberships survived. A draft survived failed and successful Sync and stayed out of the download. Cancel revealed Bob’s text. A simulated 503 left the bulk edit staged and storage unchanged. Alice retried adding CB7 while Bob removed CB4 on the same two lots. Both changes persisted in 2.31 s with R2. All 20 sessions then synced and downloaded the expected data in 590 ms. Verified six distinct preceding states in seven recovery objects, including a byte-identical seed. A redundant copy is expected under contention (D-035).

Workshop network performance remains open in 3.6. The rehearsal tested two simultaneous editors per D-035. For 5.1, obtain a likely candidate and a parcel the planners would skip, with reasons for each choice.

**Independent review follow-up** on `codex/milestone-4-review`, verified locally. Failed bulk submissions survive dismissal and Sync for the same selection. Cancel and changing selection clear them. Blocked selection attempts now explain when to try again. Enforced the 128-column limit on seed files and first comments. Checked request guards and preview cleanup. All 11 Python, 70 static and 81 Worker preview tests passed, along with the Worker dry run. Deployed `bf161ca` from main as Worker version `52f9c0d5-45b4-4596-94a6-ff993c0b9080`. After an initial asset mismatch, two fresh Chrome sessions at 1280 and 1024 px matched the deployed HTML and annotation script. Verified noindex, 7,792 parcels, tree and map, live Sync and identical bulk retries with both POSTs intercepted locally. The production CSV checksum stayed unchanged. The workshop network check remains open in 3.6.

### Chunk 4.5 — Protect workshop access

**Live** from `5df7a25` on `codex/4-5-workshop-login`. Cloudflare version `3845355e-575c-4f52-94e0-c2507c5dbbb7` received 100% of traffic on 2026-12-22. All 11 Python, 72 static and 85 Worker preview tests passed. The Wrangler dry run passed. [Shared login](requirements.md) supersedes the URL-only access tested in 3.1 and 3.6. See [D-036](decisions.md).

- [x] R-074 — [Chrome](../tests/map.test.mjs) verified a masked field and **log in** button, incorrect password, retry with Enter, 7,792 parcels and reload. Reviewed the screen at 1024 × 700.
- [x] R-075, R-058 — Direct GeoJSON, config, script, scenario and CSV requests returned 401 without login. [Worker tests](../tests/worker.test.mjs) confirmed no asset or storage access for unauthorized requests, including edits. Verified rate limiting, expiry, changed password, altered cookies and missing secret.
- [x] R-020, R-028, R-066, R-072 — A draft survived session loss, login in another tab and Sync. Both [read-only](../tests/hosted-rehearsal.mjs) and [collaboration](../tests/collaboration-rehearsal.mjs) rehearsals ran on a disposable local Worker with 20 independent Chrome logins on one Mac. Two simultaneous edits survived and all 20 sessions synced and downloaded the expected CSV.
- [x] R-074, R-075 — The initial deployment overlapped the dashboard secret change. That change left the scenario API public. Redeployed after confirming the [secret](../README.md#workshop-password) by name. Two live checks returned 401 for anonymous parcel files, scenario reads, downloads and an empty edit request. Chrome rejected a wrong password. R2 public access via r2.dev was disabled and no custom domains were connected.
- [x] R-020, R-052, R-055, R-075 — After the owner signed in, Chrome loaded 7,792 parcels in the map and tree, synced, downloaded and reloaded successfully. The parcel file, map and annotation scripts and config matched the prepared build with no-store and noindex. The R2 checksum before and after deployment matched the signed-in CSV download. No live annotations were edited. Private files remained inaccessible and a second browser context on the same Mac still required login.
- [x] R-028, R-074, R-075 — The project owner confirmed the second-computer and workshop network login checks and approved the release.

### Chunk 4.6 — Filter controls and Manhattan map orientation

**Live** from `ef853dc` on `main` after merging `codex/4-6-ui-refinements`. See the [visual specification](specs/visual.md), [D-037](decisions.md) and [Chrome checks](../tests/map.test.mjs). Preparation verified 7,792 parcels. All 11 Python, 73 static and 86 Worker preview tests passed. The Wrangler dry run passed. Cloudflare version `bb137cce-6689-46fb-af8a-51c6ff9dff4d` received 100% of traffic on 2026-12-23.

- [x] R-034, R-076 — Verified orange fill (`#ff7847`) and the existing 1.7-unit dark stroke on both active funnels. Clearing the filter hides the funnel and leaves the coloring outline intact.
- [x] R-067, R-077 — Reviewed the label and two equal segments under Groups at 1440 × 1024 and 1024 × 700. Verified arrow-key changes, **Any of** by default, 221 matches for BKREA and Crystal’s list versus 72 for **All of**, and unchanged selection across filtering and Sync. The [20-session rehearsal](../tests/collaboration-rehearsal.mjs) preserved private views and produced matching downloads after concurrent edits on a disposable local Worker.
- [x] R-011, R-039, R-047, R-078 — Projected every exterior vertex at initial load, after attempted manual rotation and a tree round trip, and after resizing and fitting. Verified 29° bearing, −29° arrow, horizontal centering and 72 px top and 48 px bottom margins. Reviewed the overview and street grid. Area selection covered all 7,792 lots and 583 with Commercial active.
- [x] R-074 through R-078 — Live Chrome verified both orange funnels and strokes, stacked group controls with two 123 px segments, **Any of** by default and switching to **All of**. Zoom and Fit held the 29° bearing and −29° arrow. The deployed HTML, CSS, map script and parcels matched the build. An incorrect password failed and a fresh session still required login. Anonymous requests for data, scripts, downloads and edits returned 401. The private R2 checksum before and after deployment matched the signed-in CSV download.

## Milestone 5 — Clusters and MVP rehearsal

1. **5.1** Define similarity attributes, missing-value handling and what filtering does to cluster membership. Check the proposed method against the example parcels.
2. **5.2** Prototype the computation and layout on the full dataset. Evaluate the last part of OQ-5.
3. **5.3** Integrate cluster exploration, parcel details, named group filtering, polygon selection in cluster coordinates and thematic colors (R-013 through R-017, R-022, R-041).
4. **5.4** Rehearse on the hosted app. Select parcels on the map and verify the same selection, coloring and filter in the tree and clusters. Add parcels by area in the cluster view, then return to the map and verify the updated BBLs. Create a shortlist group and have a second planner Sync and confirm the same BBLs and comments while retaining their private view (R-007, R-011 through R-018, R-028, R-065 through R-070).

## After the MVP

**Milestone 6** covers other exports and improvements based on workshop feedback. **Milestone 7** holds deferred scenario creation, switching, and planner CSV uploads (R-004, R-005, R-021, R-053, R-054).

## Discovery progress

- [x] Confirm the meeting goal of shortlisting parcels for further investigation (confirmed by the project owner).
- [x] Define group filtering, parcel details and shared editing access (R-017, R-020, R-022).
- [x] Agree on immediate shared edits, private group filtering, manual Sync and latest CSV download (D-031 through D-033 supersede the D-004 workflow).
- [x] Confirm all three views in the MVP and local development on one computer (project owner, D-005 and D-006).
- [ ] Compare a likely candidate with a parcel the team would skip to guide attribute choices and test cases.
