# Desktop visual specification

[Requirements](../requirements.md) · [Roadmap](../roadmap.md) · [Layout sketch](layout.png) · [Analytics precedent](precedent-1.webp)

## Workspace (R-001, R-029)

Keep the four regions in the sketch. At 1440 × 1024 the header is 80 px high. The scenario area ends at x = 240. Below it the detail panel ends at x = 360. Preserve this offset on other desktops by using one sixth of the width for scenarios (212–300 px) and one quarter for details (280–420 px). The visualization fills the remaining space. Scroll the sidebar independently.

| Sketch | Region | Milestone 1 | Later behavior |
| --- | --- | --- | --- |
| Red | Scenarios | Text and chevron open a list with one Sync button per row and Create new scenario below. | Soft Sites, Sync, Download CSV, private group filters and empty group creation (R-055, R-063, R-066 through R-068). |
| Blue | Filters | One scrolling row of private attribute filters and coloring controls. Show the matching count at right (R-034 through R-037). | Add private filtering by named group (R-008, R-022). |
| Green | Parcel details | Show the empty state, one parcel’s details or a selection count (R-040). | Add the active scenario’s shared note and all memberships in Milestone 4 (R-009, R-017, R-018). |
| White | Visualization | Map, view selector, Select by area, north arrow, scale and navigation controls (R-039). | Zoning tree and Clusters replace the map in place (R-011–R-013). Preserve private coloring, filters and selection across views (R-014–R-016). |

## Type, spacing and controls (R-001, R-029, R-030)

Use the [analytics precedent](precedent-1.webp) for its white surfaces, restrained type hierarchy, low-contrast rules and compact dropdowns. The earlier warm paper and dark purple treatment is retired. Keep the workspace edge to edge.

- Use Tailwind CSS and DM Sans with a system sans fallback. Set section headings to 16 px semibold, controls and body to 14 px, and secondary actions to 12 px. Use tabular numerals for counts.
- Use white surfaces, near-black text `#131518`, muted text `#686e76`, dividers `#e8ebee` and gray backgrounds `#f3f5f7` for selected rows and the view selector. Place the active view on a white pill. Use `#5356a5` for keyboard focus.
- Use 24 px insets. Separate filter triggers by 8 px. Each is 36 px high with 12 px horizontal padding, an 8 px radius, a light 1 px border, leading line icon, label and trailing chevron. Place menus 8 px below the trigger. Use a subtle shadow and 12 px corners.
- Keep the header free of branding and help icons. Omit decorative empty-state artwork and the study area footer.

### Scenario preview and dropdowns (R-030, R-034)

Open one dropdown at a time. Close on a second click, clicking outside, or Escape. Escape returns focus to the trigger. In the local preview, Sync and Create new scenario are disabled. Opening menus never changes the parcels, map extent or scenario.

List one row per local `scenario_<number>.csv` filename, in numeric order. Only the number enters the page. No annotations load. Create new scenario stays visible even with an empty list. The preview ends when the hosted Soft Sites menu arrives.

### Hosted scenario menu (R-008, R-022, R-030, R-055, R-057, R-063, R-066 through R-068, R-072, R-076, R-077)

- Collapsed, show **Soft Sites** with a chevron. Show the same orange funnel as an active attribute filter when any group is checked.
- Open, lead with **Soft Sites** and **Sync**. Provide **Download CSV** and report unmatched lot counts. Follow the [hosted scenario rules](hosted-scenarios.md) for reads, errors and preserving private state.
- Place “Filter lots that belong to:” directly below **Groups**. On the next line, span the menu’s inner width with two equal segments, **Any of** (default) and **All of**. Keep the active segment white and show keyboard focus. List the group checkboxes below with descriptions on hover or focus. **Clear** resets just these checkboxes. Offer **Create new group** for an empty group with a required unique name and optional description. Keep **Use a new scenario** and the associated divider for future scope.

Treat checked groups as one additional private filter. **Any of** matches at least one checked group. **All of** requires every checked group. With none checked, every lot passes this predicate, including lots absent from the CSV. Combine it with attribute filters using AND. Update attribute counts, map and tree matches, overview, and area selection eligibility using the same rules. Recompute after a saved membership change or Sync. Keep selected lots outlined even if newly dimmed. Clear all filters clears group choices too. No group colors or annotation badges.

## Parcel selection and inspection (R-016, R-017, R-032, R-038 through R-041)

Hover highlights a parcel temporarily. Click to select one parcel, even when dimmed. Shift-click adds or removes one parcel. Click empty map space or press Escape to clear. Escape dismisses an open menu or cancels drawing first.

Float the view selector and **Select by area** in one row 20 px from the top and left of the visualization. Match their heights and leave 12 px between them. While active, show a dark button, crosshair, marked corners, solid edges, dashed preview, translucent fill and a short instruction. Click corners and double-click to finish a polygon with at least three noncollinear points. Escape or a second button click cancels. Return to navigation after either completion or cancellation.

Use the centroid of the full geometry in map coordinates, weighting separate parts by area and subtracting holes. Include boundary points. Apply current filters at completion. Replace the selection unless Shift is held when activating the tool, starting the polygon or finishing it. In that case keep all previous BBLs and add matches once. In the future tree and cluster views use displayed parcel positions and count each BBL once.

Show “No parcel selected” for an empty set. For two or more, show the formatted count (“2 parcels selected”) and Clear selection below the heading. One parcel opens its details.

Lead with address and BBL. Use compact, collapsible two-column sections below, with each label next to its value. Pair codes with verified descriptions where available. Use the [detail configuration](../../src/config.json) for R-033. Start Overview and Floor area ratio open. Show all populated zoning districts together. Start Zoning details, Buildings & units, Site characteristics, Ownership and Preservation & environment closed. Keep the planner’s expanded sections when moving between parcels. Return to the top when the inspected parcel changes.

Use an indigo outline on hover and a thicker dark teal outline with a white halo for each selected parcel, including dimmed parcels. Preserve thematic fills. Show a dash for missing values and “Address unavailable” for a blank address. Keep zeroes, leading code zeroes and units visible.

### Scenario editing in Milestone 4 (R-009, R-010, R-017, R-018, R-040, R-065, R-068 through R-072)

For one parcel, place **Add to…** beside address and BBL. List all groups with checked memberships. Each change saves immediately. Below the heading and above the base attributes, show **Current scenario** even for an unannotated lot. List its groups as removable pill-shaped tags, then a multiline **Comments** field with **Save** and **Cancel**. Saving blank text clears the comment. Before changing or clearing selection with a draft, let the planner save, discard or stay. Escape while editing must not silently erase text.

For multiple parcels, put **Add to…** before **Clear selection**. Show each group’s member count within the selection and a three-state checkbox. The following example uses 12 selected lots.

| Members | Initial state | First click stages |
| --- | --- | --- |
| 0/12 | Unchecked | Add all 12 |
| 5/12 | Mixed | Include all 12 |
| 12/12 | Checked | Remove all 12 |

Show the proposed member counts as the planner makes changes. For a mixed group the second click stages removal from all selected lots and the third restores the original mix. **Apply** stays disabled until a group changes or a new group is staged. A failed request keeps the proposed changes and shows **Retry**.

**Apply** commits just the groups changed by the planner. **Cancel** closes without writing. Include selected dimmed lots and leave unselected members untouched. Both versions of **Add to…** offer **Create new group** with the same fields as the scenario menu. The selected lots become the initial members. For one lot, **Create group** saves immediately. For many, **Stage group** returns to the menu with the new name and options to edit or remove the proposed group before Apply. Show pending writes and actionable failures near the affected control.

## Attribute dropdowns (R-008, R-014, R-034, R-035, R-076)

Use a single horizontally scrolling header row with arrow buttons. Keep the scenario menu and parcel count stationary. Each colorable attribute has a Color by switch, a legend and a None action. Opening a menu previews the legend without changing the map. Show a 2 px dark outline on the active coloring attribute. Only active filters show a funnel. Fill it with `#ff7847` and retain the 1.7-unit current-color stroke. Leave the outline and icon independent.

Land use is the default. Activate one attribute at a time. Switch it off or choose None to restore uniform fill. Preserve inspection and map extent. Scales use the full extract. Counts follow R-037. A planner’s choice is private and should persist across views when they are added.

| LandUse | Category | Fill |
| --- | --- | --- |
| 01–03 | Residential | `#ffe346` |
| 04 | Mixed use | `#ffb347` |
| 05 | Commercial | `#ff7847` |
| 06 | Manufacturing | `#d9d2e9` |
| 07 | Transportation and utilities | `#b8b8b8` |
| 08 | Community facilities | `#cde9f9` |
| 09 | Open space and recreation | `#a8d5a2` |
| 10 | Parking | `#d6d6d6` |
| 11 | Vacant land | `#f5f5f5` |
| Missing or unmapped | Missing | `#e5e7eb` |

- R-060, R-061 — Show Wide street status in Overview and both underbuilt fields beside Built FAR. Offer all three immediately after Zoning district. Interpolate negative values from burnt orange to cream at zero and positive values from cream to teal. Give each side half the legend, spanning its own observed extreme. Place the end values and centered zero above the color bar. Omit the Diverging and Parcels headings on these two scales. Filter directly on the signed numbers, retaining the missing-value option.
- Zoning uses the primary district (ZoneDist1), with one swatch per distinct code. Consult parcel details for additional districts.
- Landmark and Historic district distinguish recorded and unrecorded values. An absent value makes no claim about a parcel’s legal status.
- Built FAR, lot area and building area use five quantiles. Take lower bounds at sorted indices floor(n × i / 5) for i from 0 through 4. Merge duplicate boundaries and keep ties together. Display observed ranges and counts.
- Residential FAR, commercial FAR and year built use a linear gradient between observed minimum and maximum. Show endpoints and the populated count. Exclude missing values from all numeric scales and show them separately in gray. Treat year 0 as unknown and retain zero FAR and area.

## Map (R-011, R-027, R-029, R-078)

Keep a fixed 29° bearing with the main Manhattan avenues vertical and numbered cross streets horizontal. Point the north arrow 29° left of vertical and hide it in the tree. Disable manual rotation. At startup and on **Fit study area**, center the full extract using the outermost parcel vertices in the rotated view, with 72 px clear at the top for the toolbar and at least 48 px on the other sides. Use the current viewport dimensions for each fit. Use a pale monochrome street map. Keep river edges, street names and neighborhood labels quiet enough to distinguish the parcels. For None use periwinkle `#9492db` and `#434472` boundaries. Without filters, use 80% fill opacity. Active filters follow R-015 and R-037. At overview scale preserve the street grid. Increase boundary contrast as lots become individually legible. The uniform fill conveys no land use. Notes and memberships alone never change parcel appearance (R-023).

Drag or use arrow keys to pan. Use the wheel, double click, plus or minus to zoom. Fit the study area again with one button. Show scale and attribution. Keep the parcel count stable during navigation. Report loading and failures without presenting a false count. The local layer must still work if the context tiles fail.

Verify at the sketch size and on a smaller laptop with the actual dataset. Check full extent, legible lot boundaries at high zoom, pan, zoom, fit, resize, and behavior with no basemap or missing local data. Record the map part of OQ-5 in the [roadmap](../roadmap.md).

## Attribute filters (R-008, R-015, R-034, R-036, R-037, R-038)

In the same scrolling row, place checkboxes beside categorical swatches. Use the configured land use groups. Landmark and Historic district match the presence of a recorded value. Owner type, Special district and Split zoning are filter-only. Keep the funnel icon and coloring outline independent.

- Search narrows the list without changing the filter. Match any checked option. No checked options means no constraint. Zoning checks ZoneDist1–4 and special districts check SPDist1–3. Count each BBL once per option, including secondary-only districts without a primary color. Counts can overlap.
- Each numeric menu has a histogram, two slider handles, inclusive Min and Max inputs and a missing-value checkbox when applicable. Blank limits are unbounded. With no limits the filter is inactive. Otherwise missing values are excluded unless requested. Keep the last valid range when Min exceeds Max and show an error. Treat year 0 as missing. Preserve zero FAR and area.
- Use a linear value axis for permitted FAR and year. Use log(1 + value) for built FAR and areas to make small values easier to target. The 32 histogram bars use square-root heights to keep sparse bins visible. These axes are independent of color classes.
- Combine active filters with AND. The header reports matching BBLs out of the entire extract. Each menu shows counts and distributions after applying all other filters, ignoring its own criteria and the map viewport. Show zero-count options. Retain the original color breaks.
- Keep full opacity for matches and 15% for nonmatches. Hover and selection outlines stay visible. Clear filter affects only the current menu. Clear all filters resets all predicates. Both preserve the coloring choice, selection and camera. Milestone 4 includes group filtering in this reset (R-067).
