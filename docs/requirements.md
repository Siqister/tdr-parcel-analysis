# Requirements

**MVP scope.** [Milestones 1–5](roadmap.md) include the interactive map, zoning tree, cluster view, password-protected hosting and shared scenarios. The workshop uses one shared scenario, **Soft Sites**, with in-app editing, manual Sync and CSV download. Scenario management, planner uploads, other exports and individual accounts are outside the MVP. The letters A–G refer to the original brief.

**Delivery status.** Milestones 1 and 2 are complete locally. They deliver the local map and zoning tree with shared coloring, filters and selection. The local scenario menu previews numbered files. The hosted app loads Soft Sites, syncs and downloads CSVs. Milestone 3 rehearsal is in progress. The zoning tree covers [residential](specs/residential-zoning.md), [commercial](specs/commercial-zoning.md), [manufacturing, paired districts and PARK](specs/manufacturing-parks.md). The hosted map and tree are verified on two computers. The map and tree share private group filters. Planners can create empty groups or groups from a selection, edit one or many memberships and comment on individual parcels. The independent-planner rehearsal passed on one Mac. Shared login is live and verified on two computers and the workshop network. Workshop performance testing and clustering remain open.

## Users and constraints

A distributed team of 20 urban planners meets to shortlist parcels for further investigation. The brief estimated roughly 10,000 parcels. The revised local extract contains 7,792. Each planner can use a separate computer. Typically only one or two planners record notes and decisions, though everyone has edit access. Prioritize analysis and visualization while keeping collaboration simple (see the [decision log](decisions.md)).

- R-001 — Planners can complete the workflow in a desktop web browser. Mobile and tablet support are out of scope.
- R-002 — Superseded by R-074. The hosted workshop now requires a shared login.
- R-020 — All 20 planners can view and edit Soft Sites. The team does not need author attribution or an activity history.
- R-027 — During local development, the app can load parcel data from the project folder on the developer's computer without hosted parcel or scenario storage.
- R-028 — For the workshop, planners on separate computers can open the hosted app and access the same saved scenarios.

## Data and scenarios (G)

The base data is an augmented MapPLUTO extract covering Uptown and Midtown Manhattan, supplied as a geodatabase or GeoPackage. Updates are expected to be rare. The [parcel data specification](specs/parcel-data.md) separates the base data from scenario annotations.

- R-003 — Scenario annotations join to base parcels by BBL (Borough-Block-Lot). The base extract uses one BBL per parcel and one parcel per BBL. Preparation checks ID format and uniqueness. The team manually validates parcel identity.
- R-004 — Deferred beyond MVP. Create another scenario. See R-063.
- R-005 — Deferred beyond MVP. Switch scenarios and show only the new scenario’s annotations, including in parcel details. See R-063.
- R-006 — The owner can initialize the shared annotations from a manually prepared CSV keyed by BBL. See the [hosted CSV rules](specs/hosted-scenarios.md).
- R-021 — Deferred with R-005. Reset private state on a future scenario switch. Sync stays within Soft Sites and follows R-066.
- R-063 — Open **Soft Sites** by default as the only hosted scenario. Use one shared CSV, `soft-sites.csv`. No scenario picker, creation, replacement upload or file management in the MVP.
- R-064 — Recognize `group:<name>` membership columns, optional group descriptions in a `notes` row and one `comments` field per BBL. Preserve empty groups and additional columns. See [CSV contents](specs/hosted-scenarios.md).

## Hosted access and scenario files (OQ-1, OQ-2)

See the [hosted scenario specification](specs/hosted-scenarios.md) and [decisions D-026 through D-028 and D-031 through D-036](decisions.md).

- R-051 — Superseded by R-075. A link alone no longer grants planner access.
- R-074 — Before showing the hosted app, present a single masked password field and a **log in** button. No logo, username, individual accounts, signup or password recovery. The owner shares one password with all 20 planners. An incorrect password allows a retry without opening the app.
- R-075 — Require a valid [workshop session](specs/hosted-scenarios.md) for the hosted workspace, direct files including the parcel extract, scenario reads, CSV downloads and edits. All signed-in planners retain equal access (R-020). Only the owner administers source data, storage and recovery copies. Changing the password invalidates existing sessions.
- R-052 — The owner can refresh attributes, add fields, revise geometry and add or remove parcels by preparing a revised GeoPackage locally and redeploying. App and data deployments preserve the hosted CSV. Join annotations to the refreshed parcels by BBL.
- R-053 — Superseded for the MVP by R-063. Listing files and creating an empty scenario are deferred with R-004 and R-005.
- R-054 — Deferred beyond MVP. Planner upload and confirmed whole-file replacement are outside the Soft Sites workflow (R-063).
- R-055 — **Download CSV** retrieves the latest saved `soft-sites.csv` from the scenario menu, even if the planner has not synced. Include annotated BBLs and scenario metadata, with no base attributes beyond BBL. Download leaves the open view and drafts unchanged.
- R-056 — Preserve additional scenario columns and their values through initialization, in-app edits and downloads. Defer their display, filtering, coloring and editing.
- R-057 — Report the count of unmatched BBLs, omit them from the views and retain their annotations through saves so they reappear if those parcels return.
- R-058 — Use a long random URL, discourage search indexing, validate scenario writes and enforce size and request rate limits.
- R-059 — Automatically preserve the previous CSV for owner recovery for 30 days whenever a shared edit replaces it. Keep backups inaccessible through the public app.
- R-073 — In the [spreadsheet download](specs/hosted-scenarios.md), protect formula-like cells with a leading tab and apostrophe inside quotes. Preserve ordinary signed numbers and keep the stored annotations unchanged.

## Shared work and private exploration (D, E)

- R-007 — Load the latest saved annotations on open. Receive others’ changes on **Sync**. Another planner’s edits leave the open copy unchanged until then.
- R-008 — Changing one planner's view, thematic coloring, filters or working selection leaves other planners' settings intact.
- R-009 — Each parcel has one shared comment per scenario. Any planner can edit or clear it.
- R-010 — A planner can turn the current selection into a named group (R-068).
- R-018 — A parcel can belong to multiple groups. Editing one membership preserves the others.

### Saving edits and refreshing data

- R-019 — Superseded by R-066. No automatic refresh of other planners’ edits.
- R-024 — Superseded by R-065. Whole-scenario Save is retired.
- R-025 — Superseded by R-066. Reload with a private view reset is retired.
- R-026 — Superseded by R-072. The scenario-wide unsaved indicator is retired.
- R-065 — Immediately persist each committed change against the latest saved data. Only the requested changes take effect. Independent edits survive concurrent writes. For the same comment or membership, the last successful change wins. No separate scenario save.
- R-066 — **Sync** fetches the latest saved scenario, refreshes annotations and recomputes matches. Preserve view, position, zoom, coloring, attribute and group filters, AND/OR choice, selection and unfinished edits. Sync never publishes a draft.
- R-072 — Show pending and failed edits, retain failed work for retry and never report success before confirmation. A failed Sync preserves the last usable copy and private state.

### Working with groups and comments

- R-067 — In the [scenario menu](specs/visual.md), check groups and choose **Any of** (OR, default) or **All of** (AND). Show descriptions on hover. No checked groups means no restriction. Require all active attribute filters as well. Clear removes the group filter. Clear all filters includes it. Recompute matches after edits and Sync without changing selection. No group coloring.
- R-068 — **Create new group** in the scenario menu creates an empty group even with a selection. In **Add to…** it creates a group containing the selection. Both take a unique name and optional description.
- R-069 — For one selected lot, **Add to…** beside the address and BBL lets a planner check or uncheck memberships immediately. Removable tags in **Current scenario** show the same memberships.
- R-070 — For multiple lots, **Add to…** precedes **Clear selection**. Show all, some or none selected for each group with membership counts. **Apply** commits only requested changes across the selection together. **Cancel** makes no changes.
- R-071 — In **Current scenario**, prefill a multiline comment field. **Save** writes that lot’s comment immediately, including clearing it. **Cancel** discards the draft. Protect unfinished text when changing selection.

## Parcel views (A–F)

- R-011 — A planner can explore parcel geography on an interactive map (A-1).
- R-012 — A planner can explore parcels in a hierarchy based on zoning rules (A-2, OQ-3). See the [zoning tree specification](specs/zoning-tree.md) for R-043 through R-050.
- R-013 — A planner can explore parcels grouped by similarity (A-3, OQ-4).
- R-014 — A planner can use fill color to represent a parcel attribute. The thematic coloring persists across views within a scenario (B).
- R-015 — A planner can filter by attribute. Matches appear at full opacity and nonmatches remain visible but dimmed. The filter persists across views within a scenario (C).
- R-016 — A planner can select multiple parcels. A contrasting outline marks each selected parcel, even when its fill is dimmed. The selection persists across views within a scenario (D).
- R-017 — For one selected parcel, the detail sidebar shows the parcel’s base attributes. In Milestone 4 add **Current scenario** with removable membership tags and the shared comment (R-009, R-069, R-071, F).
- R-022 — A planner can filter by group membership across views under R-015 and R-067. Applying the filter leaves the working selection unchanged.
- R-023 — A saved note or group membership adds no visual marker or styling of its own. Planners inspect annotations in parcel details or explicitly filter by group.
- R-029 — The [desktop workspace](specs/visual.md) places a scenario dropdown and filters across the top, parcel details on the left and the active visualization on the right. The map uses a light monochrome basemap to keep parcels legible.
- R-030 — In the [desktop preview](specs/visual.md), the scenario dropdown lists each available scenario with a Sync button and offers Create new scenario. This local preview stays disabled. The hosted menu replaces this preview with R-055, R-063 and R-066 in Milestone 3 and adds R-067 and R-068 in Milestone 4.
- R-031 — Superseded by R-038 and R-040 in Chunk 1.6. Inspection previously had its own state independent of selection.
- R-032 — Keep address and BBL prominent above compact, collapsible sections with labels and values in two columns. Show codes alongside their descriptions when a verified description is available. See the [visual specification](specs/visual.md).
- R-033 — The [detail configuration](../src/config.json) controls section order, initial expansion, field order, labels, units and visibility. Address and BBL remain above the sections. Show zoning districts, land use, lot area, building area and all six FAR values by default. Start the remaining sections collapsed.
- R-034 — Use a single horizontally scrolling row of attribute dropdowns. Each colorable attribute has a Color by switch and a legend with full-extract counts when unfiltered. Filter-only attributes show choices and counts (R-036, R-037). A thicker outline marks the coloring attribute. An independent funnel icon marks active filtering. Both indicators can coexist.
- R-035 — Start with Land use. Choosing another attribute replaces the current coloring. Turning it off or choosing None restores uniform fill. Hover and inspection preserve thematic fills. Use the [configured scales and missing-value rules](specs/visual.md).
- R-036 — In the [configured dropdowns](../src/config.json), match any checked value within one attribute and require all active attributes. Search the options for zoning and special districts. A match in any corresponding district field qualifies the parcel. Use inclusive numeric limits with editable inputs, a two-handle slider, a histogram and an option to include missing values where applicable.
- R-037 — Update the map and matching count immediately. For each attribute, count parcels satisfying every other filter. Keep color scales fixed. Allow clearing one filter or all filters without changing coloring, map extent or the working selection. Dim nonmatches to 15% opacity and keep them inspectable.
- R-038 — Hover temporarily highlights a parcel. A click selects just that parcel, including a dimmed parcel. Shift-click toggles its membership. Clicking empty map or tree space clears the selection. Escape clears it outside an open menu or active drawing, including when the closed Jump to picker has focus.
- R-039 — **Select by area** lets a planner click polygon corners and double-click to finish. Select matching parcels whose centroids lie inside or on the boundary. Holding Shift at activation, the first corner or completion adds them to the existing selection. Escape or toggling the tool off cancels without changing selection. Finishing or cancelling restores navigation.
- R-040 — With no selection show “No parcel selected”. With one parcel show its details (R-017). With multiple parcels show “X parcels selected” and a Clear selection button. Milestone 4 adds R-070.
- R-041 — Provide area selection in the zoning tree and clusters using parcel positions in the active view. Share the private selection by unique BBL across all three views (R-016, R-039).
- R-042 — For the local 16,588-parcel map, target a load under 3 seconds, at least 30 FPS during pan and zoom, filter and color updates under 200 ms, single selection under 100 ms and polygon selection under 500 ms. These targets are provisional. See the [benchmark method and results](roadmap.md).
- R-043 — Organize the study area by primary district, then district-specific branches. Show each BBL once, retaining parcels that enter no child on their parent row. Show the complete hierarchy without collapse controls.
- R-044 — Explain FAR, permitted uses and building form with one sentence per district and branch. Describe changes from the parent, including overrides. Support links to zoning sections. The first within-row grouping covers wide streets (R-062).
- R-045 — Within each group, arrange constant-height rectangles by ascending BBL. Scale width with the square root of lot area. Keep a visible split marker independent of fill, hover and selection.
- R-046 — Keep parcels in place while filtering, coloring and selecting. Show each branch’s inclusive total and, when filtered, the matching count. District filters still match secondary districts.
- R-047 — Carry map interactions and private exploration state into the tree. Use rectangle centers for area selection and preserve coloring, filters and selected BBLs when switching views.
- R-048 — A planner can jump directly to any primary district or configured branch without changing filters, coloring or selection.
- R-049 — See filter matches and selections across the entire tree in a linked overview. Click or drag to move the detail window. Zoom the detail rectangles without changing the working set.
- R-050 — Clicking or selecting text in tree headings, row labels, counts and regulatory summaries preserves parcel selection and sidebar contents. Following a source link also preserves selection.

## Workshop controls and map orientation

- R-076 — Fill active attribute and group filter funnels with `#ff7847`. Preserve the current stroke and independent coloring outline. Hide each funnel when its filter clears (R-034, R-067).
- R-077 — In the hosted menu, stack **Groups**, “Filter lots that belong to:” and a full-width toggle with equal **Any of** and **All of** segments above the group checkboxes. Preserve group matching and private selection (R-016, R-067).
- R-078 — Keep the map at a fixed 29° bearing so Manhattan avenues run vertically. Point the north arrow toward true north. On open and **Fit study area**, frame all parcels at that bearing. Preserve the orientation through navigation, resize and view switches (R-011, R-029, R-039, R-047).

## Refreshed parcel analysis (R-052, OQ-3)

- R-060 — Inspect, filter and color by Wide street status, Underbuilt FAR and % Underbuilt. Keep Full, Partial and None individually selectable. Use signed GIS values, with missing percentages distinct from zero. See [parcel data](specs/parcel-data.md).
- R-061 — Use a [diverging scale](specs/visual.md) centered at zero for each underbuilt measure. Keep map and tree colors consistent when switching views or filtering.
- R-062 — Split a [zoning row](specs/zoning-tree.md) only where coverage within 100 feet of a wide street materially affects FAR or height and both groups occur. Show None separately from Full and Partial together, count matches in each and retain one rectangle per BBL. Keep the existing zoning path and distinguish partial coverage from whole-lot applicability.

## Brief questions and resolutions

- OQ-1 — Resolved for the MVP. Cloudflare Workers, Static Assets and R2 with shared password access and owner-only administration (D-026, D-036).
- OQ-2 — Resolved for the MVP. Soft Sites uses one hosted CSV, immediate in-app edits, manual Sync and download (D-031 through D-035).
- OQ-3 — Which zoning rules define the tree, and where does a parcel that fits multiple branches appear? [Part A](specs/zoning-tree.md) settles organization and placement (R-043 through R-047). The [original review](roadmap.md#part-b-tracker) covered 68 primary codes. The [refresh](specs/zoning-tree.md) covers all 43 currently present, including two new codes.
- OQ-4 — What makes parcels similar? Which attributes matter, and should filtering recompute clusters?
- OQ-5 — Which rendering tools meet the interaction needs at the estimated parcel count? The local map uses MapLibre GL JS ([D-016](decisions.md)). The full tree uses HTML rectangles with a canvas overview ([D-023](decisions.md)). See the hosted map and tree measurements in [3.6](roadmap.md). Evaluate clusters in Milestone 5.
