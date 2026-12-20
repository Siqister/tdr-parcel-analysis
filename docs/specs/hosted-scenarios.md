# Hosted scenarios

[Requirements](../requirements.md) · [Milestones 3 and 4](../roadmap.md) · [Decisions D-026 through D-028](../decisions.md)

## Access and deployment (OQ-1, R-002, R-020, R-027, R-028, R-051, R-052)

The owner prepares the [parcel extract](parcel-data.md) locally. Deploy the browser assets and prepared GeoJSON through Cloudflare Workers Static Assets. Keep the raw GeoPackage, credentials and backups out of the deployment. The owner updates the field configuration when adding fields for display. Recheck BBL identity and geometry when parcel boundaries change.

Store current scenario CSVs in R2 independently of releases. Route scenario requests through the Worker. Anyone with the URL has all planner permissions. The prepared data, scenario names, notes and extra columns are public. Retain local development without Cloudflare credentials.

## Planner workflow (OQ-2, R-004 through R-008, R-021, R-024 through R-026, R-053 through R-055)

| Planner action | Saved result |
| --- | --- |
| Create `Baseline` | A new `Baseline.csv` with a header and no parcel rows. An existing name cannot be overwritten by Create. |
| Upload `Alternative.csv` for the first time | A new scenario called Alternative, available in the [scenario menu](visual.md). |
| Download Alternative | The latest saved `Alternative.csv`, independent of any unsaved edits in the browser. |
| Edit the file externally and upload under the same name | After validation and confirmation naming Alternative, replace the entire file. Omitted rows and columns are removed. |
| Upload a copy named `Workshop 1.csv` | A separate scenario. Alternative remains unchanged. |
| Switch scenarios | Load the latest saved copy and reset the private view per R-021. |

The owner handles renames and deletions directly in hosted storage. A spreadsheet is an external editor. Changes enter the app only through upload. Other open copies stay unchanged until their users load or reload. In Milestone 4, Save writes the whole local copy and the last successful write wins, including after another planner's upload. No automatic merge. Never store private selections, filters, view settings or coloring in the file.

## CSV contents (R-003, R-006, R-009, R-018, R-052, R-055 through R-057)

Example using the existing sample's group convention plus a note.

```csv
BBL,Note,group_1,group_2
1006650211,"Review ownership, then discuss",y,y
1006690001,,y,
```

- Use one row per annotated BBL and the same ten-digit key as the base data. Accept the existing sample without a Note column. A blank note means no comment. Each group has its own column with `y` for membership and blank otherwise.
- Retain additional scenario columns and their cell values by BBL, including rows whose only annotation is an extra value. Preserve zeroes, leading zeroes and quoted text. Omit rows with no note, memberships or other values. Never copy base fields into the CSV or apply CSV values to the base dataset.
- Count valid BBLs absent from the current extract separately from invalid rows. Hide unmatched rows from parcel views but preserve them through ordinary saves and downloads. Rejoin them when the BBL returns. A confirmed whole-file replacement takes precedence over retention.
- Milestone 3 supports external editing and file exchange. Milestone 4 exposes notes and groups in the app. Extra attributes remain for external use only.

## Public writes and recovery (R-051, R-054, R-058, R-059)

Use a long random URL and discourage indexing. Treat the URL as shareable. Avoid alternate public paths that bypass the Worker. Enforce filename, CSV structure, key and group validation on the server. Limit upload sizes and request rates. Reject invalid requests without changing the saved file. Give planners an actionable error.

Before replacing a current file by upload or Save, retain the displaced contents for owner recovery. Keep copies separate from current scenarios, including when multiple overwrites occur close together. Make them recoverable for 30 days and configure automatic expiration. Verify that public requests cannot list, fetch or overwrite backups, even with a known backup name. Document owner restoration outside the app.

## Details to settle before implementation

- Before 3.3, agree on how to distinguish group headers from extra columns without guessing from values. One proposal is to reserve a prefix for extra columns and keep existing group names unchanged. Define filename matching and spreadsheet-safe handling of formula-like text, including negative numbers. See [OWASP on CSV injection](https://owasp.org/www-community/attacks/CSV_Injection).
- Before public writes in 3.4, choose and test size and request limits with representative files and workshop traffic. Check [R2 lifecycle timing](https://developers.cloudflare.com/r2/buckets/object-lifecycles/) when testing recovery and expiry.
