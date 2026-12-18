# Decision log

## D-001 — Keep the app simple for a single decision process

The team expects to retire the app after the planning exercise. Prioritize analysis and visualization that help planners identify parcels worth investigating. Favor low setup and operating effort. Only add collaboration features that the meetings need.

Keep one shared note per parcel per scenario ([R-009](requirements.md)). D-004 supersedes the earlier preference for automatic updates and individual note saves.

## D-002 — Share named groups while keeping selection private

Planners can save a working selection as a named group. A parcel may be relevant to several groups, so saving it in one group preserves its other memberships. Other planners can filter by that group and keep their own selections. This gives the team one way to share sets of parcels without maintaining a second shared flag ([R-008, R-010, R-018 and R-022](requirements.md)).

## D-003 — Reset private state on scenario changes

Changing views within a scenario preserves the planner's exploration. Changing scenarios starts fresh, so a group filter or draft note cannot carry into the wrong scenario. This keeps state management simple at the cost of losing unsaved work ([R-014 through R-016 and R-021](requirements.md)).

## D-004 — Save and reload whole scenarios manually

Typically one or two planners record decisions. The team can coordinate handoffs, so the app can avoid live synchronization, automatic merging and edit history. All 20 planners retain edit access.

Each planner edits a local copy. Save replaces the entire scenario's notes and groups. Reload discards local changes and resets private state. A visible indicator identifies unsaved edits ([R-007, R-020, R-021 and R-024 through R-026](requirements.md)).

The team accepts that saving an older copy can erase another planner's work, even on unrelated parcels. A warning before overwriting a newer copy is optional if the chosen storage makes it easy to detect.

## D-005 — Keep exploration state independent of the renderer

The MVP includes all three views. Represent selection and filter matches by BBL, and keep the active filter criteria and thematic attribute available to each view. This lets the map, tree and clusters use different rendering tools while preserving each planner's choices. Each view must translate its interactions to the same parcel identities ([R-011 through R-017](requirements.md)).

## D-006 — Start locally and defer shared storage

The developer will use a local server and project-folder data to test the map and zoning tree before deployment. The GIS extract supplies parcel attributes and geometry. CSV supplies scenario annotations only. This lets exploration proceed while hosting and shared storage remain open. Cross-computer access and persistence still need separate verification in Milestones 3 and 4 ([R-006, R-027 and R-028](requirements.md)).

## D-007 — Prepare GeoJSON locally and use BBL strings

For R-003, R-006 and R-027, use Python and GDAL to convert the existing GeoPackage to WGS 84 GeoJSON. The initial field subset produces about 9.8 MiB, small enough to try directly in the browser. Revisit performance during OQ-5. Compare against SQLite before replacing the output. Normalize integral numeric BBLs to ten-digit strings so CSV and browser keys agree without rounding fractional IDs. Check annotations separately so a CSV cannot overwrite base attributes.
