# Decision log

## D-001 — Keep the app simple for a single decision process

The team expects to retire the app after the planning exercise. Prioritize analysis and visualization that help planners identify parcels worth investigating. Favor low setup and operating effort. Only add collaboration features that the meetings need.

Keep one shared note per parcel per scenario ([R-009](requirements.md)). D-004 supersedes the earlier preference for automatic updates and individual note saves.

## D-002 — Share named groups while keeping selection private

Planners can save a working selection as a named group. A parcel may be relevant to several groups, so saving it in one group preserves its other memberships. Other planners can filter by that group and keep their own selections. This gives the team one way to share sets of parcels without maintaining a second shared flag ([R-008, R-010, R-018 and R-022](requirements.md)).

## D-003 — Reset private state on scenario changes

**Update.** Scenario switching is deferred. D-032 preserves private state on Sync.

Changing views within a scenario preserves the planner's exploration. Changing scenarios starts fresh, so a group filter or draft note cannot carry into the wrong scenario. This keeps state management simple at the cost of losing unsaved work ([R-014 through R-016 and R-021](requirements.md)).

## D-004 — Save and reload whole scenarios manually

**Update.** Superseded by D-032 for all workshop edits.

Typically one or two planners record decisions. The team can coordinate handoffs, so the app can avoid live synchronization, automatic merging and edit history. All 20 planners retain edit access.

Each planner edits a local copy. Save replaces the entire scenario's notes and groups. Reload discards local changes and resets private state. A visible indicator identifies unsaved edits ([R-007, R-020, R-021 and R-024 through R-026](requirements.md)).

The team accepts that saving an older copy can erase another planner's work, even on unrelated parcels. A warning before overwriting a newer copy is optional if the chosen storage makes it easy to detect.

## D-005 — Keep exploration state independent of the renderer

The MVP includes all three views. Represent selection and filter matches by BBL, and keep the active filter criteria and thematic attribute available to each view. This lets the map, tree and clusters use different rendering tools while preserving each planner's choices. Each view must translate its interactions to the same parcel identities ([R-011 through R-017](requirements.md)).

## D-006 — Start locally and defer shared storage

The developer will use a local server and project-folder data to test the map and zoning tree before deployment. The GIS extract supplies parcel attributes and geometry. CSV supplies scenario annotations only. This lets exploration proceed while hosting and shared storage remain open. Cross-computer access and persistence still need separate verification in Milestones 3 and 4 ([R-006, R-027 and R-028](requirements.md)).

## D-007 — Prepare GeoJSON locally and use BBL strings

For R-003, R-006 and R-027, use Python and GDAL to convert the existing GeoPackage to WGS 84 GeoJSON. The initial 22 fields produced about 9.8 MiB. The 42-field extract is about 16.2 MiB and met the local map targets in D-016. Compare against SQLite before replacing the output. Normalize integral numeric BBLs to ten-digit strings so CSV and browser keys agree without rounding fractional IDs. Check annotations separately so a CSV cannot overwrite base attributes.

## D-008 — Use a stable four-region desktop layout

Follow the [layout sketch and visual specification](specs/visual.md) for R-001 and R-029. Scenario commands sit together in the upper left. Private filters occupy the rest of the header. Parcel details stay beside the active visualization. This keeps shared edits separate from private exploration. D-010 describes how the preview represents the manual actions in D-004. Compile Tailwind during local preparation and serve DM Sans locally to keep the controls usable without a network connection.

## D-009 — Render local parcels over a monochrome context map

Use MapLibre GL JS for R-011, R-027 and R-029. The [initial OQ-5 check](roadmap.md) covered all 16,588 BBLs. Keep the prepared GeoJSON local and promote the BBL string as each feature ID for later interaction. WebGL 2 is required. Check it on workshop computers. Other views can choose their own renderer under D-005.

Use [OpenFreeMap](https://openfreemap.org/quick_start/) for grayscale street context with visible attribution. The provider receives tile requests for the viewed area and glyph requests. Parcel features and annotations stay out of those requests. The app can draw the local lots when the service fails. Revisit service availability and access boundaries when planning hosting (OQ-1).

## D-010 — Keep the layout and simplify the controls

The design review confirmed the four regions in D-008 and replaced the earlier visual direction with the [analytics precedent](specs/precedent-1.webp). Use compact white dropdowns, subtle rules and a quiet empty sidebar (R-029, R-030). The four [land use colors](specs/visual.md) previewed in 1.2 are part of the default thematic map in 1.4 (R-014).

The local preview uses numbered scenario filenames as stand-ins for available scenarios. Keep the per-row Sync button inactive until the manual Save and Reload workflow is implemented. D-004 still applies.

## D-011 — Separate inspection from working selection (superseded in part by D-015)

Chunk 1.3 used a separate inspection state (R-031). D-015 replaced it in Chunk 1.6 with details for a single selected parcel (R-040). Use compact sections and pair codes with their descriptions to help planners interpret source values (R-032). Keep the [sidebar](specs/visual.md) focused on base attributes until Milestone 4 adds the active scenario’s comment and group tags (R-017).

## D-012 — Share field names between preparation and inspection

Use [config.json](../src/config.json) to specify the optional source fields and their sidebar presentation (R-033). Keep BBL and Address fixed for parcel identity. Preparation verifies the field names against the GeoPackage. Labels and grouping can change without editing JavaScript. Coloring and filters use the same field keys. D-013 and D-014 cover their configuration and behavior.

## D-013 — Combine coloring and attribute menus

Use a single scrolling row for the [attribute dropdowns](specs/visual.md) so coloring and filtering share the same field context. One outline identifies coloring, leaving the funnel available for independent filter status (R-034). Keep inspection visible through outlines alone.

Configure scales separately from sidebar presentation in [config.json](../src/config.json). Quantiles retain visible differences despite large upper extremes in area and built FAR. Linear scales preserve distances for year and permitted FAR. In this extract 10,844 commercial FAR values are zero, so quantiles would collapse several bins. Use the first zoning district for a single fill per lot (R-014, R-035).

## D-014 — Count each option against the other active filters

A planner choosing another land use should see how many parcels would qualify under the current FAR and site constraints. Apply OR within an attribute, AND across attributes and omit only the current attribute when computing its option counts. Keep the color breaks stable so a color means the same thing as filters change (R-014, R-036, R-037).

Use every zoning district for matching. The extract includes 1,680 parcels with multiple districts, including three parcels with C6-1 only as a secondary district. Keep one primary color per parcel. Maintain private matches by BBL and keep dimmed parcels selectable (R-008, R-015, R-038). D-016 replaced the original per-parcel dimming technique.

## D-015 — Drive the sidebar from the working selection

A single set of BBLs keeps the outlines, count and detail panel consistent. This replaces the independent inspection state in D-011 and retains its field and annotation rules (R-038, R-040).

Use each full parcel’s area-weighted centroid so touching a corner of a large parcel does not select it. Restrict new area hits to filter matches to support shortlisting. A direct click can still inspect a dimmed parcel. Shift adds area hits without dropping earlier selections. Reserve Shift for selection by disabling the map’s box zoom. The tree and clusters will supply their own display positions to the same containment and BBL rules (R-016, R-039, R-041).

## D-016 — Retain MapLibre GL JS for the MVP map (OQ-5)

The [full-extract benchmark](roadmap.md) met R-042 on the development Mac. Keep local GeoJSON and BBL identity. MapLibre needs WebGL 2, and external tiles affect load time. Repeat the check on workshop computers before deployment. The tree and cluster renderers remain open.

This supersedes the per-parcel dimming implementation in D-014. Updating thousands of feature states made the Commercial filter take a median 477 ms. Pass the smaller of the matching and excluded BBL sets to one opacity expression shared by fills and boundaries. Each change recalculates tile styles, so even a narrow filter adjustment can take longer than updating a handful of states. Only BBL and color fields go into the base tiles. Full records remain available to the sidebar and filters (R-014, R-015, R-017, R-037).

Draw the selected geometries in a separate source to keep outlines independent of changes to the base layer (R-016, R-038, R-039). Rebuilding that source costs more for large selections but keeps filter changes fast even with all parcels selected. Retain feature state for transient hover. Use a 16 px tile buffer for both sources to cover line widths while reducing duplicate geometry.

## D-017 — Give each parcel one stable zoning path (OQ-3)

Use the primary district for placement and every recorded district for filtering. Duplicating a split parcel would overstate the visible lot area and complicate selection. A persistent split marker preserves that distinction. The 104 secondary-only R8 matches stay in their own primary districts. Keep the initial tree expanded and order each group by BBL so planners can compare filters without losing their place ([R-043 through R-047](requirements.md)).

Curate the hierarchy for this extract. Use branches to explain changes in FAR, permitted uses or form and subheadings for shorter distinctions. Keep fill available for thematic coloring. Tax lot fields alone cannot establish how overlapping rules apply to each portion of a zoning lot. Give conditional summaries with source references and defer unsupported subdivisions. Separate the [behavior specification](specs/zoning-tree.md) from [district research and configuration](roadmap.md#part-b-tracker) so the R8 prototype can proceed while other districts are reviewed.

## D-018 — Test the R8 tree before extending district coverage (OQ-3, OQ-5)

Move the interactive pilot into Chunk 2.1. Rendering all BBLs lets planners judge density, navigation and switching views before investing in the other 67 district configurations. Long parcel rows can occupy a full laptop screen, so the [pilot](specs/r8-pilot.md) offers direct jumps to districts and branches (R-048). Review usability before deciding on further navigation controls.

Combine C1 and C2 because the retail distinctions are outside this comparison. Keep EC designations in parcel details, combine the single PI and C1-5 case and qualify the residential baseline for affordable and senior housing. These decisions replace the illustrative R8 grouping in Part A (R-043, R-044).

## D-019 — Draw the linked overview on one canvas (R-049, OQ-5)

The [pilot](specs/r8-pilot.md) retains individual detail rectangles for hover and selection. Reuse their measured positions in one canvas to avoid a second set of 16,588 elements. Cache coordinates until layout changes. Move only the viewport outline during scrolling. Distinguish selections from matches independently of the detail color scale.

## D-020 — Give overlapping special districts an explicit path (OQ-3)

Several [residential parcels](specs/residential-zoning.md) have the same two designations in opposite field orders. Match both codes in either order and prefer that joint branch over a single-code branch. Check limited height independently of overlays. Preserve one placement per BBL and reject ties at the winning priority so rearranging rows cannot silently change ownership (R-043, R-046). Placement describes recorded attributes. Conditional summaries preserve uncertainty about the affected portions of a lot (R-044).

## D-021 — Keep secondary residential overlays off commercial paths (OQ-3)

All 21 overlay records in the [commercial batches](specs/commercial-zoning.md) occur on split lots with a secondary residential district. Adding a commercial overlay branch under a commercial root could imply new permissions on the commercial portion. Keep those overlays in parcel details, preserve the split marker and match filters across districts. Residential equivalents explain bulk without changing the primary placement (R-036, R-043–R-046).

## D-022 — Preserve paired codes and keep PARK in a single row (OQ-3)

A paired M/R designation carries related use and bulk limits. Splitting it into two roots would double-count parcels and obscure the combined limit. Keep the entire primary code and show special districts beneath it. PARK groups several kinds of public space. Keep secondary designations visible in details and filters without implying they govern parkland. See the [examples and sources](specs/manufacturing-parks.md) (R-036, R-043–R-046).

## D-023 — Retain HTML parcel rectangles and the canvas overview (OQ-5)

The [full-tree benchmark](roadmap.md#chunk-22-full-tree-layout-and-responsiveness) met the local interaction goals at both desktop sizes across 16,588 parcels. Keep the existing width limits and rendering approach. The six unknown areas remain selectable at 6 px and Central Park stays within a line at 66 px at default zoom. Keeping one element per parcel also preserves native hit testing and stable positions across filters (R-045–R-047, R-049). Repeat measurements on workshop hardware before deployment.

## D-024 — Keep tree polygon coordinates tied to the visible layout

Tree vertices describe screen positions. Exclude centers scrolled behind the toolbar and reserve the scrollbar gutter so activating the tool preserves rectangle positions. If the detail panel resizes after a corner is placed, cancel the unfinished tree polygon and retain the existing BBL selection. The map can reproject geographic vertices on resize (D-015, R-039, R-041, R-046, R-047).

The [Part B table](specs/zoning-tree.md#part-b-configuration-r-043-r-044-r-046) assigns district display order to the configuration. Use its root key order for the tree, Jump to and overview. Append unreviewed codes in natural code order. This leaves branch priority and within-group BBL order unchanged (D-017, R-043, R-045, R-048).

## D-025 — Close the zoning tree review (R-038, R-043, R-044, R-048, R-050)

The project owner approved deferring subgroups and short subheading annotations until a district needs them. This supersedes the subheading portion of D-017. None of the 68 current codes requires a subdivision within a row. Keep the existing residual labels, branches and sourced summaries. Revisit the schema and rendering together when a specific distinction warrants a subgroup.

Planners can read and copy tree text while keeping the selected parcels in the sidebar. Empty space still clears the selection. When Jump to is closed, keyboard focus alone does not suppress Escape. Open menus and active drawings retain their existing Escape behavior.

## D-026 — Host on Cloudflare and keep parcel updates separate (OQ-1)

Use Cloudflare Workers with Static Assets for the prepared app and parcel data, and a Worker with R2 for shared files (R-002, R-028, R-051, R-052). This keeps the existing local preparation workflow and avoids operating a server. Target the free tier and measure it with representative files. Keep the source GeoPackage local. Deployments must leave scenario storage intact. D-006 continues to apply to local development.

## D-027 — Use one CSV per scenario (OQ-2)

**Update.** D-031 retains the CSV and defers planner uploads and switching. D-032 replaces whole-file saves.

A planner can edit a downloaded file in Excel or Google Sheets and upload it using the same name to replace it or a new name to create a separate scenario. This keeps external editing independent of any spreadsheet service and fits D-004. Bring CSV exchange and scenario switching into Milestone 3. Keep in-app editing and manual Save and Reload in Milestone 4 (R-004 through R-007, R-024 through R-026, R-053 through R-055).

Preserve additional columns without exposing controls for them. Keep unmatched rows through ordinary saves to prevent a temporary change in parcel coverage from losing work (R-052, R-056, R-057). An explicit replacement still replaces the whole file. See the [file rules](specs/hosted-scenarios.md).

## D-028 — Allow public collaboration with private recovery (OQ-1)

**Update.** D-036 supersedes public access. D-031 limits edits to Soft Sites annotations. D-032 keeps recovery for each replacement.

The owner accepts public read and write access for the current data and notes. Anyone who receives a forwarded URL has the same planner permissions. Revisit this decision before introducing sensitive data. Reduce accidental discovery and abuse, confirm upload replacements and keep 30 days of owner-only recovery copies. These copies support recovery from overwrites without adding user accounts or a planner-facing history (R-020, R-051, R-054, R-058, R-059).

## D-029 — Use the supplied underbuilt estimates for screening (R-052, R-060, R-061)

The owner's quick calculation takes the highest use-specific FAR without street adjustments. Keep the supplied signed differences and percentage points. Center each color legend at zero and scale the two sides independently to retain contrast across unequal ranges. Leave out the source maximum, raw coverage percentage and incorrectly calculated floor area. See the [refresh details](specs/parcel-data.md).

## D-030 — Divide selected rows by wide-street coverage (OQ-3, R-044 through R-046, R-062)

The revised source resolves the earlier lack of 100-foot coverage. Revisit D-025 only for mixed rows with a documented change in FAR or height. Split the existing row after branch assignment to preserve priority, navigation and totals. Combine Full and Partial in the tree and keep them distinct in the filters and sidebar. Preserve conditional language where subarea boundaries are unknown. See the [rule review](specs/zoning-tree.md).

## D-031 — Use Soft Sites for the workshop (OQ-1, OQ-2)

Planners expect to work in the app. The owner initializes one R2 object, `soft-sites.csv`. Offer **Download CSV** in the app so all planners can retrieve the latest saved file without storage credentials. Defer scenario creation, switching and planner uploads. D-036 supersedes public link access. Retain server validation and owner-only recovery from D-026 through D-028 ([R-051 through R-059, R-063](requirements.md)).

## D-032 — Save individual changes and pull updates on demand (OQ-2)

An older browser copy must not erase someone else’s unrelated work. Apply each committed edit to the latest saved CSV, coordinating concurrent writes. The last successful edit to the same field wins. Retain the displaced file for recovery. This supersedes D-004 and the manual Save and Reload portion of D-027. D-036 adds shared login. No live updates or author history.

Sync pulls saved data while planners keep their place, filters, selection and drafts. A refreshed group can change which lots match. D-003 concerns only a future scenario switch ([R-007 through R-009, R-065, R-066, R-072](requirements.md)).

## D-033 — Separate private group filters from shared membership edits (OQ-2)

Keep descriptions with their group columns in the [CSV](specs/hosted-scenarios.md) so a single download captures the group definitions, including empty groups. The scenario menu filters privately and can create an empty group. **Add to…** edits memberships or creates a group from the current selection. A single lot changes immediately. For many lots, mixed indicators and Apply / Cancel let planners review the scope before saving ([R-018, R-022, R-064, R-067 through R-071](requirements.md)).

## D-034 — Preserve stored values and guard spreadsheet downloads (OQ-2)

Use one JavaScript CSV reader and writer for local validation and the Worker. The hosted CSV is the source for future edits, so keep the original text there. Apply a protective tab and apostrophe only to formula-like fields in the planner download. Preserve signed decimal numbers. In the 3.6 rehearsal Apple Numbers evaluated a tab-prefixed test formula. Adding an apostrophe kept it literal. The prefix is part of the downloaded cell for programmatic readers. Spreadsheet behavior varies, especially after saving and reopening. See [export rules](specs/hosted-scenarios.md) and [OWASP guidance](https://owasp.org/www-community/attacks/CSV_Injection) (R-055, R-056, R-058, R-064, R-073).

## D-035 — Coordinate Soft Sites edits in the Worker (OQ-1, OQ-2)

Use one private R2 bucket and a fixed current key. Save the read version under a unique recovery key before a conditional write using its ETag. On contention reread and reapply the requested fields. An unsuccessful attempt may leave a redundant recovery file. Bound retries and report failure so a planner can retry. This keeps the complete CSV downloadable and supports one or two active editors. [R2 limits concurrent writes to one key](https://developers.cloudflare.com/r2/platform/limits/). Revisit this approach if the workshop requires sustained simultaneous editing (R-058, R-059, R-065, R-072).

## D-036 — Require one workshop password before Milestone 5 (OQ-1)

The extract now includes proprietary information. A forwarded link used to grant full access. The owner will give all 20 planners one password because everyone has the same permissions and the workshop needs no attribution. This supersedes the public access portions of D-028, D-031 and D-032 (R-002 and R-051 replaced by R-074 and R-075). Owner recovery and the loopback development workflow stay unchanged.

Run the [Worker before every asset](https://developers.cloudflare.com/workers/static-assets/binding/#run_worker_first) so a direct GeoJSON request requires the same session as the workspace and Soft Sites. A signed cookie lasts 12 hours to cover a workshop day without adding a session database. Use a unique, randomly generated [Worker secret](https://developers.cloudflare.com/workers/configuration/secrets/). Rotating it ends access on subsequent requests for everyone. It cannot recall downloaded files or data already in an open tab.

## D-037 — Distinguish filtering from selection and align the map to the grid

Give both types of active filter the same orange funnel while preserving the separate outline for coloring. Use “Filter lots that belong to:” because checking groups changes the matches and leaves the planner’s working selection intact (R-034, R-067, R-076, R-077).

The owner approved a fixed 29° bearing after comparing the study area and street-level views. The narrower overview makes room on either side, while the aligned grid makes block patterns, frontage and lot depth easier to compare. Fit the actual rotated parcels to avoid extra margins from rotating a north-up bounding box. Keep true north visible and omit manual rotation (R-011, R-078).
