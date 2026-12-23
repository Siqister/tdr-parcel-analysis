import { hostedScenario } from "./annotations.js"
import { districts, renderTree } from "./tree.js"
import { filterOpacity } from "./filters.js"
import { setupAttributes } from "./coloring.js"
import { enableSelection } from "./selection.js"

const count = document.querySelector("#count")
const notice = document.querySelector("[role=alert]")
const fit = document.querySelector("#fit")
const plus = document.querySelector("#plus")
const minus = document.querySelector("#minus")

const scenarios = document.querySelector("[data-scenarios]")
const rowTemplate = document.querySelector("#scenario-row")
for (const number of scenarios.dataset.scenarios.split(",").filter(Boolean)) {
  const row = rowTemplate.content.cloneNode(true)
  row.querySelector("span").textContent = "Scenario " + number
  scenarios.append(row)
}

document.addEventListener("click", event => {
  // The creation dialog belongs to the open membership menu until Apply or Cancel.
  if (event.target.closest("#new-group") && document.querySelector("#add-to[open]")) return
  for (const menu of document.querySelectorAll("header details[open], #add-to[open]")) {
    if (!menu.contains(event.target)) menu.open = false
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

const bearing = 29

// Fit the parcel vertices along the screen axes. Rotating a north-up bounding
// box would include empty corners and zoom out farther than necessary.
function studyAreaCamera(features, container) {
  const angle = bearing * Math.PI / 180
  const cos = Math.cos(angle), sin = Math.sin(angle)
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity
  for (const { geometry } of features) {
    const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates
    for (const polygon of polygons) {
      for (const point of polygon[0]) {
        const { x, y } = maplibregl.MercatorCoordinate.fromLngLat(point)
        const u = cos * x + sin * y, v = cos * y - sin * x
        left = Math.min(left, u)
        right = Math.max(right, u)
        top = Math.min(top, v)
        bottom = Math.max(bottom, v)
      }
    }
  }

  // MapLibre's Mercator world is 512 px wide at zoom zero. Recompute the
  // scale for each fit so it uses the current window and clears the toolbar.
  return () => {
    const width = Math.max(1, container.clientWidth - 2 * 48)
    const height = Math.max(1, container.clientHeight - 72 - 48)
    const scale = Math.min(width / (right - left), height / (bottom - top))
    const u = (left + right) / 2, v = (top + bottom) / 2 - (72 - 48) / (2 * scale)
    const center = new maplibregl.MercatorCoordinate(cos * u - sin * v, sin * u + cos * v).toLngLat()
    return { center, zoom: Math.log2(scale / 512), bearing }
  }
}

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
  const editor = document.documentElement.hasAttribute("data-hosted") ? hostedScenario(data.features, setScenario) : null
  const container = document.querySelector("#map")
  const camera = studyAreaCamera(data.features, container)
  document.querySelector("#north").style.transform = `rotate(${-bearing}deg)`

  // Keep full records for details and filters. Tiles only need identity and color fields.
  const keys = ["BBL", ...(config.coloring?.attributes ?? []).map(a => a.key)]
  const features = data.features.map(({ geometry, properties }) => ({
    type: "Feature", geometry, properties: Object.fromEntries(keys.map(key => [key, properties[key]])),
  }))
  map = new maplibregl.Map({
    container, ...camera(),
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
    ids => { if (!panel.hidden) tree.select(ids) }, editor)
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
        const response = await fetch("./zoning-tree-config.json")
        if (response.status === 401) return showNotice((await response.json()).error)
        const rules = await response.json()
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
  fit.onclick = () => map.easeTo({ ...camera(), duration: 400 })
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
