import { districts, renderTree } from "./tree.js"
import { filterOpacity } from "./filters.js"
import { setupAttributes } from "./coloring.js"
import { enableSelection } from "./selection.js"

const count = document.querySelector("#count")
const notice = document.querySelector("[role=alert]")
const fit = document.querySelector("#fit")
const plus = document.querySelector("#plus")
const minus = document.querySelector("#minus")

function hostedScenario(features, setScenario) {
  const keys = new Set(features.map(feature => feature.properties.BBL))
  document.querySelector("#scenario-title").textContent = "Soft Sites"
  document.querySelector("header details .menu").replaceWith(
    document.querySelector("#hosted-scenario").content.cloneNode(true))
  const sync = document.querySelector("#sync")
  const download = document.querySelector("#download")
  const summary = document.querySelector("#scenario-count")
  const status = document.querySelector("#scenario-status")
  let scenario

  async function refresh() {
    sync.disabled = true
    status.textContent = "Syncing…"
    try {
      const response = await fetch("/api/soft-sites", { cache: "no-store" })
      if (!response.ok) throw new Error()
      const next = await response.json()
      const ids = Object.keys(next.lots)
      const missing = ids.filter(id => !keys.has(id)).length
      const groups = next.columns.filter(field => field.startsWith("group:")).length
      setScenario(next)
      scenario = next
      summary.textContent = [ids.length + " annotated lots", groups + " groups", missing + " unmatched"].join(" · ")
      status.textContent = "Synced at " + new Date().toLocaleTimeString()
    } catch {
      status.textContent = scenario ? "Sync failed. Previous data retained. Try again." : "Could not load Soft Sites. Retry Sync."
    } finally {
      sync.disabled = false
    }
  }
  sync.onclick = refresh
  download.onclick = async () => {
    download.disabled = true
    try {
      const response = await fetch("/api/soft-sites.csv", { cache: "no-store" })
      if (!response.ok || !response.headers.get("Content-Type")?.startsWith("text/csv")) throw new Error()
      const link = document.createElement("a")
      link.href = URL.createObjectURL(await response.blob())
      link.download = "soft-sites.csv"
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 30000)
    } catch {
      status.textContent = "Download failed. Try again."
    } finally {
      download.disabled = false
    }
  }
  refresh()
}

const scenarios = document.querySelector("[data-scenarios]")
const rowTemplate = document.querySelector("#scenario-row")
for (const number of scenarios.dataset.scenarios.split(",").filter(Boolean)) {
  const row = rowTemplate.content.cloneNode(true)
  row.querySelector("span").textContent = "Scenario " + number
  scenarios.append(row)
}

document.addEventListener("click", event => {
  for (const menu of document.querySelectorAll("header details[open]")) {
    if (!menu.contains(event.target)) menu.open = false
  }
})
document.querySelector("header").addEventListener("keydown", event => {
  const menu = event.target.closest("details[open]")
  if (event.key === "Escape" && menu) {
    event.stopPropagation()
    menu.open = false
    menu.querySelector("summary").focus()
  }
})

function showNotice(message) {
  notice.classList.toggle("basemap", message.startsWith("Some basemap"))
  notice.textContent = message
  notice.hidden = false
}

// Keep the local layer independent of network requests for street context.
const context = [
  { id: "land", type: "background", paint: { "background-color": "#efefef" } },
  { id: "parks", "source-layer": "park", type: "fill", source: "streets",
    paint: { "fill-color": "#e1e1e1" } },
  { id: "water", "source-layer": "water", type: "fill", source: "streets",
    paint: { "fill-color": "#cdcdcd" } },
  { id: "roads", "source-layer": "transportation", type: "line", source: "streets",
    filter: ["match", ["get", "class"], ["rail", "transit", "ferry", "path"], false, true],
    paint: { "line-color": "#fff", "line-width": ["interpolate", ["exponential", 2], ["zoom"], 10, 0.6, 13, 2, 18, 40] } },
]

function labels(layer, minzoom, layout) {
  return {
    id: layer, "source-layer": layer, type: "symbol", source: "streets", minzoom,
    layout: { "text-field": ["get", "name"], "text-font": ["Noto Sans Regular"], ...layout },
    paint: { "text-color": "#666666", "text-halo-color": "#ffffff", "text-halo-width": 1.5 },
  }
}

const parcelColor = getComputedStyle(document.body).getPropertyValue("--color-parcel").trim()
const hovered = ["boolean", ["feature-state", "hover"], false]
function boundaryOpacity(opacity) {
  return ["interpolate", ["linear"], ["zoom"], 11, ["*", opacity, 0.1], 13, ["*", opacity, 0.28], 16, opacity]
}
const lots = [
  { id: "parcels", type: "fill", source: "lots",
    paint: { "fill-color": parcelColor, "fill-opacity": 1, "fill-antialias": false } },
  { id: "boundaries", type: "line", source: "lots",
    paint: { "line-color": "#434472",
      "line-opacity": boundaryOpacity(1),
      "line-width": ["interpolate", ["linear"], ["zoom"], 11, 0.25, 15, 0.8, 18, 1.4] } },
  { id: "hover", type: "line", source: "lots",
    paint: { "line-color": "#302c94", "line-width": ["interpolate", ["linear"], ["zoom"],
      12, ["case", hovered, 1, 0], 15, ["case", hovered, 2, 0]] } },
  { id: "selection-halo", type: "line", source: "selection",
    paint: { "line-color": "#fff", "line-width": ["interpolate", ["linear"], ["zoom"], 12, 2, 15, 5] } },
  { id: "selection", type: "line", source: "selection",
    paint: { "line-color": "#005347", "line-width": ["interpolate", ["linear"], ["zoom"], 12, 1.2, 15, 3] } },
]

async function start() {
  const response = await fetch("./parcels.geojson", { cache: "no-store" })
  if (!response.ok) throw new Error("Parcel request failed: " + response.status)
  const data = await response.json()
  if (!data.features?.length) throw new Error("Empty parcel extract")
  const config = await fetch("./config.json", { cache: "no-store" }).then(r => r.json())
  const panel = document.querySelector("#tree")
  let map, tree, fill
  let matches = null
  let uniform = false
  let opacity = 1
  function updateOpacity() {
    const value = uniform && !matches ? 0.8 : opacity
    if (map) map.setPaintProperty("parcels", "fill-opacity", value)
    else lots[0].paint["fill-opacity"] = value
  }
  const setScenario = setupAttributes(config, data.features, (expression, colorFor) => {
    fill = colorFor
    if (!panel.hidden) tree.color(fill)
    uniform = !expression
    const color = expression ?? parcelColor
    if (map) map.setPaintProperty("parcels", "fill-color", color)
    else lots[0].paint["fill-color"] = color
    updateOpacity()
  }, next => {
    if (!map) return
    // One membership expression avoids thousands of individual feature-state updates.
    matches = next
    if (!panel.hidden) tree.filter(matches)
    opacity = filterOpacity(matches, data.features)
    map.setPaintProperty("boundaries", "line-opacity", boundaryOpacity(opacity))
    updateOpacity()
    count.textContent = (next ? next.size.toLocaleString("en-US") + " of " : "")
      + data.features.length.toLocaleString("en-US") + " parcels"
  })
  if (document.documentElement.hasAttribute("data-hosted")) hostedScenario(data.features, setScenario)
  const bounds = new maplibregl.LngLatBounds()
  for (const { geometry } of data.features) {
    const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates
    for (const polygon of polygons) {
      for (const point of polygon[0]) bounds.extend(point)
    }
  }

  // Keep full records for details and filters. Tiles only need identity and color fields.
  const keys = ["BBL", ...(config.coloring?.attributes ?? []).map(a => a.key)]
  const features = data.features.map(({ geometry, properties }) => ({
    type: "Feature", geometry, properties: Object.fromEntries(keys.map(key => [key, properties[key]])),
  }))
  map = new maplibregl.Map({
    container: "map", bounds, fitBoundsOptions: { padding: 48 },
    canvasContextAttributes: { antialias: true },
    minZoom: 9, maxZoom: 20, boxZoom: false, dragRotate: false, pitchWithRotate: false,
    maxPitch: 0, touchPitch: false, attributionControl: false,
    style: {
      version: 8,
      transition: { duration: 0 },
      glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
      sources: {
        streets: { type: "vector", url: "https://tiles.openfreemap.org/planet" },
        // Allow room for the 5 px selection halo without duplicating whole blocks at tile edges.
        selection: { type: "geojson", data: { type: "FeatureCollection", features: [] },
          buffer: 16, tolerance: 0, maxzoom: 17 },
        lots: { type: "geojson", data: { type: "FeatureCollection", features },
          promoteId: "BBL", buffer: 16, tolerance: 0, maxzoom: 17 },
      },
      layers: [
        ...context, ...lots,
        labels("transportation_name", 14, { "symbol-placement": "line", "text-size": 12 }),
        labels("waterway", 11, { "symbol-placement": "line", "text-size": 13, "text-letter-spacing": 0.18, "symbol-spacing": 450 }),
        { ...labels("place", 10, { "text-transform": "uppercase", "text-size": 11, "text-letter-spacing": 0.12 }),
          filter: ["match", ["get", "class"], ["suburb", "neighbourhood", "borough", "quarter", "city"], true, false], maxzoom: 15 },
      ],
    },
  })
  const selection = enableSelection(map, data.features, config.sections, () => matches,
    ids => { if (!panel.hidden) tree.select(ids) })
  const treeButton = document.querySelector("#tree-view")
  const mapButton = document.querySelector("#map-view")
  function switchView(active) {
    selection.cancel()
    panel.hidden = !active
    document.querySelector("#tree-tools").hidden = !active
    document.querySelector("#map").inert = active
    treeButton.setAttribute("aria-current", String(active))
    mapButton.setAttribute("aria-current", String(!active))
    if (active) {
      tree.filter(matches)
      tree.color(fill)
      tree.select(selection.current())
    }
  }
  mapButton.onclick = () => switchView(false)
  treeButton.onclick = async () => {
    if (!tree) {
      treeButton.disabled = true
      try {
        const rules = await fetch("./zoning-tree-config.json").then(r => r.json())
        tree = renderTree(panel, districts(rules, data.features), selection.click)
      } catch (error) {
        console.error(error)
        showNotice("Could not load the zoning tree. Check zoning-tree-config.json.")
        return
      } finally {
        treeButton.disabled = false
      }
    }
    switchView(true)
  }
  map.touchZoomRotate.disableRotation()
  map.keyboard.disableRotation()
  map.addControl(new maplibregl.ScaleControl({ unit: "imperial" }), "bottom-left")
  map.addControl(new maplibregl.AttributionControl({ compact: false }), "bottom-right")
  plus.onclick = () => map.zoomIn()
  minus.onclick = () => map.zoomOut()
  fit.onclick = () => map.fitBounds(bounds, { padding: 48, duration: 400 })
  map.on("zoom", () => {
    plus.disabled = map.getZoom() >= map.getMaxZoom()
    minus.disabled = map.getZoom() <= map.getMinZoom()
  })
  map.on("error", event => {
    if (event.sourceId === "lots") {
      count.textContent = "Parcels unavailable"
      showNotice("Could not draw the local parcels.")
    } else {
      showNotice("Some basemap details are unavailable.")
    }
  })
  map.on("sourcedata", event => {
    if (event.sourceId !== "lots" || !event.isSourceLoaded || !fit.disabled) return
    if (!matches) count.textContent = data.features.length.toLocaleString("en-US") + " parcels"
    document.querySelector("#select-area").disabled = false
    treeButton.disabled = false
    fit.disabled = plus.disabled = minus.disabled = false
  })
}

start().catch(error => {
  console.error(error)
  count.textContent = "Map unavailable"
  showNotice("Could not open the map. Check the prepared parcel file, config.json and WebGL support, then reload.")
})
