# Desktop visual specification

[Requirements](../requirements.md) · [Roadmap](../roadmap.md) · [Layout sketch](layout.png) · [Analytics precedent](precedent-1.webp)

## Workspace (R-001, R-029)

Keep the four regions in the sketch. At 1440 × 1024 the header is 80 px high. The scenario area ends at x = 240. Below it the detail panel ends at x = 360. Preserve this offset on other desktops by using one sixth of the width for scenarios (212–300 px) and one quarter for details (280–420 px). The visualization fills the remaining space. Scroll the sidebar independently.

| Sketch | Region | Chunk 1.2 | Later behavior |
| --- | --- | --- | --- |
| Red | Scenarios | Text and chevron open a list with one Sync button per row and Create new scenario below. | Switch or create a scenario (R-004, R-005, R-021). Show unsaved changes outside the menu (R-026). |
| Blue | Filters | Land use and Zoning district preview menus. Total parcel count at right. | Attribute and named group filters remain private (R-008, R-015, R-022). |
| Green | Parcel details | Heading and muted “No parcel selected” line. Leave remaining space free for details and error messages. | Base fields in 1.3. Add the active scenario’s shared note and all memberships in Milestone 4 (R-009, R-017, R-018). |
| White | Visualization | Map, view selector, north arrow, scale and navigation controls. | Zoning tree and Clusters replace the map in place (R-011–R-013). Preserve private coloring, filters and selection across views (R-014–R-016). |

## Type, spacing and controls (R-001, R-029, R-030)

Use the [analytics precedent](precedent-1.webp) for its white surfaces, restrained type hierarchy, low-contrast rules and compact dropdowns. The earlier warm paper and dark purple treatment is retired. Keep the workspace edge to edge.

- Use Tailwind CSS and DM Sans with a system sans fallback. Set section headings to 16 px semibold, controls and body to 14 px, and secondary actions to 12 px. Use tabular numerals for counts.
- Use white surfaces, near-black text `#131518`, muted text `#686e76`, dividers `#e8ebee` and gray backgrounds `#f3f5f7` for selected rows and the view selector. Place the active view on a white pill. Use `#5356a5` for keyboard focus.
- Use 24 px insets. Separate filter triggers by 8 px. Each is 36 px high with 12 px horizontal padding, an 8 px radius, a light 1 px border, leading line icon, label and trailing chevron. Place menus 8 px below the trigger. Use a subtle shadow and 12 px corners.
- Keep the header free of branding and help icons. Omit decorative empty-state artwork and the study area footer.

### Preview behavior (R-030)

Open one dropdown at a time. Close on a second click, clicking outside, or Escape. Escape returns focus to the trigger. The preview options, Sync and Create new scenario are disabled. Opening menus never changes the parcels, map extent or scenario.

For this mockup, list one row per local `scenario_<number>.csv` filename, in numeric order. Only the number enters the page. No annotations load. Create new scenario stays visible even with an empty list. Sync reserves space for the manual workflow in [D-004](../decisions.md). Save replaces shared annotations and Reload discards local edits (R-024, R-025). The preview makes no storage or synchronization decision.

## Parcel inspection (R-016, R-017, R-031, R-032)

Hover gives a temporary highlight. A click keeps the inspected parcel highlighted while the pointer moves away. Clicking another parcel updates the highlight and panel together. Clicking empty map space or pressing Escape clears inspection. Keep the working selection independent.

Lead with address and BBL. Use compact, collapsible two-column sections below, with each label next to its value. Pair codes with verified descriptions where available. Use the [detail configuration](../../src/config.json) for R-033. Start Overview and Floor area ratio open. Show all populated zoning districts together. Start Zoning details, Buildings & units, Site characteristics, Ownership and Preservation & environment closed. Keep the planner’s expanded sections when moving between parcels. Return to the top when the inspected parcel changes.

Use indigo for hover and a teal fill with a dark outline for the inspected parcel. These are temporary cues for inspection in 1.3. Preserve thematic fills when integrating R-014. Show a dash for missing values and “Address unavailable” for a blank address. Keep zeroes, leading code zeroes and units visible.

In Milestone 4, show the active scenario’s group names as pill-shaped tags and display the parcel’s shared comment (R-009, R-018). Leave both out of 1.3.

## Land use colors (R-014, R-030)

Show labeled swatches in the Land use preview. Reserve these fills for thematic coloring in 1.4. Use the same category colors in the legend and all views. Mapping raw codes to these categories, mixed uses and missing values remains open for 1.4.

| Category | Fill |
| --- | --- |
| Commercial | `#ff7847` |
| Residential | `#ffe346` |
| Community facilities | `#cde9f9` |
| Manufacturing | `#d9d2e9` |

## Map (R-011, R-027, R-029)

Start north up with the full local extract in frame. Use a pale monochrome street map. Keep river edges, street names and neighborhood labels quiet enough to distinguish the parcels. Use periwinkle `#9492db` at 80% opacity for all lots and `#434472` for boundaries. At overview scale preserve the street grid. Increase boundary contrast as lots become individually legible. The default fill conveys no land use. Notes and memberships alone never change parcel appearance (R-023).

Drag or use arrow keys to pan. Use the wheel, double click, plus or minus to zoom. Fit the study area again with one button. Show scale and attribution. Keep the parcel count stable during navigation. Report loading and failures without presenting a false count. The local layer must still work if the context tiles fail.

Verify at the sketch size and on a smaller laptop with the actual dataset. Check full extent, legible lot boundaries at high zoom, pan, zoom, fit, resize, and behavior with no basemap or missing local data. Record the map part of OQ-5 in the [roadmap](../roadmap.md).
