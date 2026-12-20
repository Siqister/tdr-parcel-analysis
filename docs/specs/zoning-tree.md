# Zoning tree

**Part A · Chunk 2.1 · OQ-3** — [Requirements](../requirements.md) · [Decision D-017](../decisions.md) · [Part B tracker](../roadmap.md#part-b-tracker)

A planner follows a path from the base district to one parcel to see how overlapping rules change floor area ratio (FAR), permitted uses and building form. The tree explains regulations. It does not calculate a site's development rights, unused floor area or eligibility for a particular project.

Part A defines behavior and gives a worked R8 example. Part B extends the [R8 pilot](r8-pilot.md) to [residential](residential-zoning.md), [commercial](commercial-zoning.md), [manufacturing, paired districts and PARK](manufacturing-parks.md). Use the eight R8 rows for implementation checks. Counts below describe the [current extract](parcel-data.md). Recompute them when the data changes.

## Read a path (R-012, R-043, R-044)

Keep the [desktop workspace](visual.md) with its header and sidebar. In the visualization, align the hierarchy and explanatory text on the left with rows of parcel rectangles on the right. Indentation and connecting lines show ancestry. Use the sketches for information organization only, without copying dimensions, typography or colors.

| Level | What the planner sees | When to use it |
| --- | --- | --- |
| Base district | Code, descriptive title, total and one sentence establishing the baseline | One root for each distinct primary code in the study area |
| Branch | Label, inclusive count and one sentence describing a change | A material rule needs explanation or further division |
| Row label | Description and count of parcels remaining on the row | Clarify which parcels enter no child |
| Parcel attribute | Existing details, filters or thematic coloring where configured | The condition needs no separate group |

[Sketch 1](zoning-tree-sketch-1.png) shows parent and child rows. [Sketch 2](zoning-tree-sketch-2.png) illustrates variation within a row. [Sketch 3](zoning-tree-sketch-3.png) shows the deferred subgroup design. Subheadings and short annotations can be revisited when a district needs them ([D-025](../decisions.md)). Keep fill available for the planner's active coloring.

Choose the hierarchy separately for each district. Only branch for effects on FAR, permitted uses or form (height, setbacks and envelope). An affordable housing provision, for example, can warrant a group when it changes FAR. Parking requirements alone do not. Judge a rule by its effect even if only one parcel qualifies. Test up to two nested branch levels below a root in the first prototype.

Read summaries from root to leaf. State what changes, name the inherited rule if it is overridden, and retain conditions that affect applicability. Support links labeled with the relevant NYC Zoning Resolution sections. When the extract cannot identify an applicable subarea or portion, explain the general condition and record the missing data in Part B. Never infer parcel-specific permission from a recorded FAR value or from two attributes appearing on the same tax lot.

## Place and count parcels (R-003, R-036, R-043, R-045, R-046)

1. Start each BBL at its exact `ZoneDist1`. Keep paired codes such as `M1-9A/R12` intact. Retain all records, including `PARK` and districts awaiting detailed rules.
2. Descend into the applicable child. Where conditions overlap, use a nested path, a combined condition or an explicit district-specific priority. Part B must resolve competing siblings before accepting a district. Flag ambiguous assignments in validation so incidental file order cannot decide them.
3. Keep all remaining BBLs on the parent row. Label that group where needed, for example “No overlay recorded”. Give each BBL exactly one rectangle across all rows.
4. Mark `SplitZone = Y` even if `ZoneDist2` is empty. Keep the marker legible through hover, selection, dimming and changes of fill. Show all recorded codes in the existing details. A primary path is a display choice. Regulatory boundaries can cut across a tax lot, and a zoning lot can encompass multiple tax lots. See [ZR §12-10](https://zr.planning.nyc.gov/article-i/chapter-2/12-10) and [§77-22](https://zr.planning.nyc.gov/article-vii/chapter-7/77-22).
5. Count distinct BBLs. A heading's total includes its own row and all descendants. A row count covers only rectangles in that row. With filters active, show matches / total for the same population, including zero matches. Use **all** filters for branch counts. Dropdown option counts continue to exclude their own filter under R-037.

## Layout and interaction (R-008, R-014–R-017, R-023, R-029, R-034–R-041, R-045–R-050)

- Within each group, read ascending BBL left to right, wrapping onto subsequent lines without splitting rectangles. Use a common height and a common width scale proportional to √LotArea between minimum and maximum widths. Preserve missing area as unknown and give the parcel a selectable minimum width. Tune bounds with the full extract, including Central Park and the six missing areas.
- Show the complete, expanded tree on entry with existing selections outlined. Allow scrolling to all groups. Do not collapse, isolate or reorder branches in response to selection. Start without collapse controls. Use the [linked overview and detail controls](r8-pilot.md) to locate matches and selected parcels (R-049).
- At a fixed viewport, filtering, coloring, hovering and selection leave rectangle positions and sizes unchanged. Reserve space for changing counts. Keep matched parcels at full opacity and nonmatches at 15% while filtering. Use the same thematic scale, uniform fill option, hover treatment and contrasting selection outline as the map.
- Apply [map selection and sidebar behavior](../requirements.md) to rectangles. Hover is temporary. Click replaces selection even on a dimmed parcel, Shift-click toggles, and clicking empty tree space clears. Reading, clicking or copying tree text and following source links preserve the selection. Escape clears outside an open menu or drawing, even when the closed Jump to picker retains focus. Show the empty state, one parcel's details or the multiple-selection count and Clear selection as appropriate.
- For Select by area, click corners and double-click to finish. Test each matching rectangle's center in the same coordinate system as the polygon, including after scrolling. Exclude centers outside the visible detail panel, including those hidden behind the toolbar. Include boundaries. Replace the selection unless Shift at activation, first corner or completion requests union. Escape, toggling off, switching views or resizing the tree after placing a corner cancels without changing selection. Restore navigation after completion or cancellation.
- Switching either way retains the active color choice, filter criteria, matching BBLs and working selection, including dimmed selections. These stay private to the planner. Switching views makes no scenario edits. Shared notes and groups keep their existing sidebar and filtering rules.

## Original worked example — R8 (R-043–R-047)

This exercise uses two conditions to test nesting. It leaves other special districts on the parcel for now. “No CL” means no Clinton designation, so it includes 53 BBLs with other special district codes. This is a test of placement, not approval of the final R8 hierarchy.

Among primary R8 parcels, test for `CL` in `SPDist1–3` first. Within each result, check `Overlay1–2` for the commercial overlays present here (`C1-4`, `C1-5`, `C2-5`). Thus the direct overlay branch excludes Clinton parcels. A Clinton parcel with an overlay follows both rules in one path.

```text
R8 (1,728)                                  Own row      Example BBL
│  No CL, no overlay recorded                   698      1007230015
├─ C1/C2 overlay (103)                          103      1007237501
└─ Special Clinton District (927)
   │  No overlay recorded                       579      1010377502
   └─ C1/C2 overlay (348)                       348      1010410002
```

For **744 9 Avenue** (1010410002), read R8 → Clinton → C1/C2. The parcel contributes to the three heading totals but appears only on the last row. With a Clinton filter, the R8 heading reads **927 / 1,728**, the direct overlay **0 / 103**, Clinton **927 / 927** and its nested overlay **348 / 348**.

The original example considered C1 (87) and C2 (16) subgroups. Q18 combined them in the pilot. The [implemented path](r8-pilot.md) has 102 direct overlay parcels and a separate Park Improvement branch.

### Example copy for review (R-044)

| Heading | One-sentence summary | Source |
| --- | --- | --- |
| R8 · High-density residential | Standard residences generally have a maximum FAR of 6.02, rising to 7.20 on qualifying lots or portions within 100 feet of a wide street. | [§23-22](https://zr.planning.nyc.gov/article-ii/chapter-3/23-22) |
| C1/C2 overlay under R8 | The overlay permits commercial uses up to 2.0 FAR under the general R8 rules, subject to the combined limit for mixed uses. | [§33-121](https://zr.planning.nyc.gov/article-iii/chapter-3/33-121), [§35-31](https://zr.planning.nyc.gov/article-iii/chapter-5/35-31) |
| Special Clinton District | Clinton modifies the underlying rules by subarea, including a lower standard residential FAR of 4.2 in the Preservation Area. | [§96-03, district map](https://zr.planning.nyc.gov/article-ix/chapter-6), [§96-101](https://zr.planning.nyc.gov/article-ix/chapter-6/96-101) |
| C1/C2 overlay under Clinton | In the Preservation Area, C1-5 and C2-5 allow up to 2.0 commercial FAR within the applicable mixed-building limit. | [§96-101](https://zr.planning.nyc.gov/article-ix/chapter-6/96-101) |

The extract lacks Clinton subareas and wide-street coverage. Keep these conditions in the text. Do not assign all 927 Clinton parcels to the Preservation Area or split R8 by street proximity yet. All 451 primary R8 parcels with overlays report `CommFAR = 0`. Use the overlay fields for placement and preserve the source values in details.

## Part B configuration (R-043, R-044, R-046)

Use the separate, human-readable [zoning tree configuration](../../src/zoning-tree-config.json). Keep district content and classification choices there. Leave drawing, interaction and computed counts in code. The following describes what the file must express. See the [pilot](r8-pilot.md) for basic matching syntax and [residential coverage](residential-zoning.md) for combined special districts and limited height.

| Content | Information to capture |
| --- | --- |
| Districts | Use exact primary codes as keys in display order. Include title, baseline sentence and section references. |
| Branches | Ordered children, labels, field conditions, explicit overlap resolution where needed, incremental summaries and optional section links |
| Own rows | Residual label where helpful. Subgroups and annotations are deferred under D-025. |
| Evidence | For each rule, retain the source section and applicability limits for review even if a link is omitted in the UI |

Use [prepared fields](parcel-data.md) and verify coverage against the extract. If future extracts introduce new codes, keep them accessible by primary code pending review. Follow the [Part B tracker](../roadmap.md#part-b-tracker) for research and handoff.

## Acceptance checks for development

| Chunk | Check | Expected result |
| --- | --- | --- |
| 2.2 · R-043, R-045 | Lay out the full extract and inspect the R8 rows, wrapping and extreme areas. | 68 roots, 16,588 unique rectangles, no repeated BBL, ascending BBL per group. Away from bounds, quadrupling area doubles width. Missing areas remain selectable. |
| 2.1 pilot · R-043, R-044 | Follow 1010410002 and check links and combined overlays. | The eight [pilot rows](r8-pilot.md) sum to 1,728. Clinton stays conditional. Direct and nested overlays have 102 and 348 parcels without C1/C2 subheadings. |
| 2.3–2.4 · R-036, R-045, R-046 | Filter by Clinton, then replace it with R8. Compare positions before and after. | Clinton counts follow the [eight pilot rows](r8-pilot.md), including 0 / 102 on the direct overlay. R8 matches 1,832 across the tree, including 104 outside its root. 1010770001 at 666 11 Avenue stays under R8A, marked split and matching. |
| 2.3–2.4 · R-014–R-017, R-038, R-040, R-047 | Select a dimmed parcel, toggle another, change coloring and switch map → tree → map. Clear filters, then selection. | Identical BBLs, outline visibility, sidebar, criteria and color choice across switches. Clearing filters preserves selection. |
| 2.5 · R-038, R-048, R-050 | Click headings, select text across a title and summary, then press Escape with Jump to focused and closed. | The parcel and details persist while reading and copying. Escape clears the selection. |
| 2.5 · R-039, R-041, R-047 | Draw after scrolling with centers inside, on and outside an edge. Include a dimmed center. Repeat with Shift and cancel a new drawing. | Only matching centers inside or on the edge enter selection. Shift retains previous BBLs. Cancellation preserves the result and the map shows the same selection. |
| 2.1 · R-049 | Select a parcel, filter it out, drag the window and zoom in and reset. | The overview retains the selection, updates matches and follows the detail position. Reset restores 10 px height. |
