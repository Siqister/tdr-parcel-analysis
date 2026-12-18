# TDR Parcel Analysis

TDR Parcel Analysis helps 20 urban planners shortlist parcels in Uptown and Midtown Manhattan for further investigation. Planners explore parcels independently and share named parcel groups and notes within a scenario. This short-lived desktop web app supports a single planning decision process.

The planned workflow uses manual **Save scenario** and **Reload scenario**. Each save replaces the entire set of shared notes and groups. Planners should coordinate who saves, then reload before taking over. Reload discards local edits and resets the view.

The MVP includes the interactive map, zoning tree, cluster view and shared scenarios. The first workshop is targeted for mid-January 2027. The project is in planning and there is no application to run yet.

## Getting started

1. Start with Chunk 1.1 in the [roadmap](docs/roadmap.md) to prepare the local data.
2. Review the [parcel data specification](docs/specs/parcel-data.md) for the GIS extract and separate scenario CSV.
3. Check the [requirements](docs/requirements.md) and [decision log](docs/decisions.md) before implementing a chunk.

See the [working instructions](AGENTS.md) for how to implement and verify a chunk. The project reserves `src/` for implementation, `tests/` for automated checks and `docs/specs/` for detailed domain rules.
