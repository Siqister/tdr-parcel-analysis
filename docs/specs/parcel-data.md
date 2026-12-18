# Parcel data

This specification supports [R-003, R-006, R-014 through R-017 and R-027](../requirements.md) and [D-005 and D-006](../decisions.md).

## Local inputs

| Input | Contents | Use |
| --- | --- | --- |
| Augmented MapPLUTO geodatabase or GeoPackage | Parcel geometry, BBL and base attributes for the study area | Prepare a browser-readable dataset for the map, tree and clusters. |
| Scenario CSV | BBL and manually prepared annotations | Check parcel references locally. Incorporate annotations into scenarios in Milestone 4. |

Both inputs live in the project folder during local development. The map must work without a scenario CSV. Loading a different scenario leaves the base dataset intact.

## Parcel identity

Use the same BBL representation in the prepared dataset, CSV reader and working selections. Preserve the source identifier through conversion. The team manually validates one BBL per base parcel. The same parcel may occur in multiple groups. A stale scenario or an unmatched CSV row must never create a new base parcel.

## What to document with the first extract

1. Identify the source layer, coordinate system, BBL field and actual parcel count. Record how to reproduce the conversion and compare a sample of shapes and BBLs with the source.
2. Inventory the fields planners will use. For each retained field, document its label, type, units where relevant, missing values and whether it supports details, coloring or filtering.
3. Inspect a sample annotation CSV when available. Document how a note and multiple group memberships are represented. Check an exact BBL match and an unmatched row. Skipping unmatched rows remains an assumption for review.

The output format, attribute list and CSV columns depend on the supplied files. The local CSV layout does not decide the shared storage format.
