# Hosted scenarios

[Requirements](../requirements.md) · [Milestones 3 and 4](../roadmap.md) · [Decisions D-031 through D-036](../decisions.md) · [Desktop controls](visual.md)

## Soft Sites (OQ-1, OQ-2, R-003, R-006, R-020, R-027, R-028, R-052, R-063)

The workshop uses one scenario, **Soft Sites**. The owner validates `data/raw/soft-sites.csv` and initializes `soft-sites.csv` in R2 once. That hosted CSV holds the shared annotations. Keep it independent of app and [parcel extract](parcel-data.md) deployments. Never reseed it during deployment. The local map and tree still run without Cloudflare credentials or a scenario.

All signed-in planners can read and edit annotations and download all scenario columns. Keep the GeoPackage, credentials and recovery copies private. No planner upload, storage credentials or second scenario is needed.

## Workshop login (OQ-1, R-020, R-027, R-058, R-072, R-074, R-075)

The hosted URL opens a single password field and **log in** button. POST the password to `/login` over HTTPS. Check the request origin, limit login attempts separately to 60 per minute per IP to accommodate a shared workshop network, and allow retry after an error. Keep the password in a [Worker secret](../../README.md#workshop-password). Missing or blank configuration blocks access.

Run the Worker before serving any asset. Require a valid 12-hour signed [Secure, HttpOnly cookie](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie) for the workspace, parcel files and all API operations. Return HTTP 401 for unauthorized file and API requests. Send `Cache-Control: no-store`. Changing the password invalidates cookies signed with the previous password. If a session ends during editing, keep drafts in place and tell the planner to log in from another tab and retry.

## CSV contents (R-003, R-006, R-009, R-018, R-055 through R-057, R-064, R-068)

This example includes a custom numeric column.

```csv
BBL,group:CB7,group:CB4,comments,score
notes,From CB7 Needs Assessment,From CB4 Needs Assessment,,
1006700001,,Y,"Review ownership, then discuss",0
1006740001,Y,Y,,5
```

- Require a header with `BBL` and one row per annotated lot. Use unique ten-digit text keys. Reject malformed CSV, inconsistent widths, duplicate headers, malformed or repeated BBLs and invalid flags. Identify the offending row or field. Validate unmatched rows too.
- Each `group:<name>` column defines a group, even with zero members. Require a nonblank, unique name. Display the suffix, including punctuation. Read `Y` or `y` as membership and blank as absence. Write `Y` or blank. Preserve independent memberships.
- Allow one optional metadata row marked `notes` in the BBL column. Recognize it anywhere after the header, write it directly below the header when present and exclude it from parcel counts. Group cells hold optional plain-text descriptions. Preserve these across edits, including when a group loses its last lot.
- The optional `comments` column holds a single multiline text block per BBL. Blank means no comment. Add the column when first needed. Support quoted commas, quotes and line breaks.
- Preserve all additional columns and values by BBL, including leading zeroes, negative numbers and zero. Keep rows with only a custom value. Omit a lot only when it has no memberships, comment or custom values. Never add base attributes or apply custom values to the base extract.
- Retain valid unmatched BBLs in storage and downloads. Report their count, omit them from parcel views and rejoin by BBL if the parcel returns. The original four-row local checker fixture is separate from this format.

### Storage and download formats (R-055, R-056, R-058, R-064, R-073)

The [local check](../../README.md#check-soft-sites-locally) reads UTF-8 with an optional byte order mark. Accept CRLF, LF or CR record endings. Header names are case-sensitive. Only `group:` marks a group. The [CSV module](../../src/scenario.js) quotes every output field, doubles embedded quotes and separates records with CRLF.

- Use `serializeScenario` for storage. Keep text as supplied, including formula-like contents. Read those values as data.
- Use `downloadCsv` for spreadsheet downloads. Prefix a tab and apostrophe inside the quotes for cells beginning with `=`, `+`, `-`, `@`, their full-width equivalents, or a tab or line break. Check past leading whitespace and control characters too. Apply this to headers, descriptions, comments and custom values. Exempt plain signed decimals, including scientific notation.
- This extends [OWASP’s Excel guidance](https://owasp.org/www-community/attacks/CSV_Injection). A CSV reader sees both added characters. Spreadsheet behavior can vary across applications and after re-saving. Use the stored file for recovery.

## Shared edits and private state (R-007 through R-010, R-018, R-055, R-065 through R-072)

| Action | Result |
| --- | --- |
| Open Soft Sites | Read the latest saved annotations. All 7,792 current base parcels remain available, including lots without CSV rows. |
| Check groups in the scenario menu | Change only this planner’s filter. No write. |
| Confirm creation in the scenario menu | Save an empty group and optional description, regardless of selection. |
| Check or uncheck a single lot in Add to… or remove a tag | Save that membership immediately. Both controls reflect the result. |
| Apply a multi-lot edit | Save the requested membership changes together for the selected BBLs. Cancel or dismiss discards pending changes. |
| Create from Add to… | Save the new group, description and selected memberships together. For a multi-lot selection, stage creation until Apply. |
| Save a comment | Replace or clear just that BBL’s comment. Cancel abandons the draft without a write. |
| Sync | Fetch the latest saved data. Refresh memberships, comments, descriptions and match counts while preserving private state. |
| Download CSV | Fetch the latest saved file as `soft-sites.csv`, including empty groups, metadata, extra values and unmatched lots. Exclude drafts. Leave the browser copy untouched. |

Persist each committed action immediately. A successful edit updates the planner’s affected values. Other changes arrive on open or Sync. Never send a stale browser snapshot as the replacement. Coordinate writes against the latest stored file so different fields, including on the same BBL, survive simultaneous edits. Use explicit membership additions and removals. Leave untouched groups and unselected lots alone. For conflicting edits to the same comment or membership, the last successful edit wins. Concurrent creation of the same group name must not replace the first group.

Keep the active view, map camera, tree position and zoom, coloring, attribute filters, checked groups, **Any of** / **All of** choice and selection private. Keep any unfinished comment tied to its BBL across Sync. Cancel shows the latest fetched text. Preserve pending edits on failure and allow retry. A failed refresh leaves the last loaded annotations usable.

## Planner writes and recovery (R-058, R-059, R-065, R-072)

Use a long random URL and discourage indexing. Enforce server-side validation, size limits and request rate limits. Reject invalid changes without altering stored data. Show actionable errors. Preserve the actual preceding file for each successful replacement, including rapid successive edits. Keep backups separate, owner-only and recoverable for 30 days with automatic expiration. Verify even signed-in planner requests cannot list, read or overwrite them. Document owner restoration.

### Worker contract (R-055, R-058, R-059, R-065, R-068 through R-073, R-075)

GET `/api/soft-sites` returns columns, notes and lots by BBL. GET `/api/soft-sites.csv` downloads the latest protected copy. POST JSON to `/api/soft-sites` with distinct current `bbls` and either `type: "comment"` with one lot and a `comment`, or `type: "groups"` with a `memberships` object of group names to booleans and/or `create` containing a name and optional description. An empty selection can create an empty group. No arbitrary storage keys or file replacements.

Initial limits are 240 reads and 60 writes per minute per IP using [Cloudflare's local rate limiter](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/), 256 KiB per request and 1 MiB per stored CSV. Allow up to 128 columns, 100 UTF-16 units for a new group name, 1,000 for a description and 8,000 for a comment. Limits accommodate all 7,792 BBLs in one membership edit. Use [owner recovery](../../README.md#initialize-and-recover-soft-sites) and verify lifecycle configuration before production.
