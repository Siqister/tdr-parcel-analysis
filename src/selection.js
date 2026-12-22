import { buildPanel } from "./inspection.js"

// Translate to a local origin before computing signed triangle areas.
// Exterior rings contribute area, interior rings subtract it, regardless of winding.
export function centroid(geometry, project) {
  const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates
  const origin = project(polygons[0][0][0])
  let total = 0, x = 0, y = 0
  for (const polygon of polygons) {
    polygon.forEach((ring, index) => {
      let area = 0, mx = 0, my = 0
      let ax = 0, ay = 0
      for (const coordinate of ring) {
        const point = project(coordinate)
        const bx = point.x - origin.x, by = point.y - origin.y
        const cross = ax * by - bx * ay
        area += cross
        mx += (ax + bx) * cross
        my += (ay + by) * cross
        ax = bx
        ay = by
      }
      const sign = Math.sign(area) * (index ? -1 : 1)
      total += sign * area
      x += sign * mx
      y += sign * my
    })
  }
  return total ? { x: origin.x + x / (3 * total), y: origin.y + y / (3 * total) } : origin
}

export function contains(vertices, { x, y }) {
  let inside = false
  let a = vertices.at(-1)
  for (const b of vertices) {
    const cross = (x - a.x) * (b.y - a.y) - (y - a.y) * (b.x - a.x)
    if (cross === 0 && (x - a.x) * (x - b.x) <= 0 && (y - a.y) * (y - b.y) <= 0) return true
    if ((a.y > y) !== (b.y > y) && (cross < 0) === (b.y > a.y)) inside = !inside
    a = b
  }
  return inside
}

export function areaSelection(points, vertices, matches, previous, add) {
  const next = new Set(add ? previous : [])
  for (const [id, point] of points) {
    if ((!matches || matches.has(id)) && contains(vertices, point)) next.add(id)
  }
  return next
}

export function enableSelection(map, features, sections, getMatches, onSelection, editor) {
  const tree = document.querySelector("#tree")
  const parcels = new Map(features.map(({ properties }) => [properties.BBL, properties]))
  // A separate lightweight source keeps selection independent of parcel paint changes.
  const outlines = new Map(features.map(({ properties, geometry }) =>
    [properties.BBL, { type: "Feature", properties: { BBL: properties.BBL }, geometry }]))
  const show = buildPanel(sections, parcels)
  let selected = new Set()
  let hovered = null
  function hover(id) {
    if (hovered === id) return
    if (hovered) map.removeFeatureState({ source: "lots", id: hovered }, "hover")
    hovered = id
    if (id) map.setFeatureState({ source: "lots", id }, { hover: true })
    map.getCanvas().style.cursor = id ? "pointer" : ""
  }
  function select(next) {
    hover(null)
    if (!next.size && !selected.size) return
    const id = next.size === 1 ? next.values().next().value : null
    if (editor && !editor.canLeave(id, () => select(next))) return
    map.getSource("selection").setData({
      type: "FeatureCollection", features: Array.from(next, id => outlines.get(id)),
    })
    selected = next
    show(selected)
    editor?.select(id, selected)
    onSelection(selected)
  }
  function hit(event) {
    if (!map.getLayer("parcels")) return null
    const [feature] = map.queryRenderedFeatures(event.point, { layers: ["parcels"] })
    return feature?.properties.BBL ?? null
  }

  map.on("mousemove", event => hover(hit(event)))
  map.on("mouseout", () => hover(null))
  map.on("movestart", () => hover(null))
  map.on("click", event => click(hit(event), event.originalEvent.shiftKey))
  function click(id, shift) {
    if (!id) return select(new Set())
    const next = new Set(shift ? selected : [])
    if (next.has(id)) next.delete(id)
    else next.add(id)
    select(next)
  }
  document.querySelector("#clear-selection").onclick = () => select(new Set())

  const button = document.querySelector("#select-area")
  const drawing = document.querySelector("#drawing")
  const hint = drawing.querySelector("p")
  const project = coord => maplibregl.MercatorCoordinate.fromLngLat(coord)
  let centers
  let vertices = []
  let additive = false

  const screen = v => tree.hidden ? map.project(v) : v
  function draw(pointer) {
    const points = vertices.map(screen)
    const coords = points.map(p => p.x + "," + p.y)
    drawing.querySelector("polyline").setAttribute("points", coords.join(" "))
    if (pointer) coords.push(pointer.x + "," + pointer.y)
    drawing.querySelector("polygon").setAttribute("points", coords.join(" "))
  }
  function mode(on) {
    hover(null)
    vertices = []
    additive = false
    drawing.hidden = !on
    button.setAttribute("aria-pressed", String(on))
    drawing.querySelector("g").replaceChildren()
    hint.textContent = "Click corners · Double-click to finish · Shift to add · Esc to cancel"
    draw()
  }
  // Pixel vertices no longer describe the same parcels after the rows rewrap.
  // Map vertices are geographic and can still be projected after a resize.
  new ResizeObserver(() => {
    if (!tree.hidden && vertices.length) mode(false)
  }).observe(tree)
  button.onclick = event => {
    map.stop()
    mode(drawing.hidden)
    additive = event.shiftKey
  }
  map.on("move", () => {
    if (drawing.hidden || !tree.hidden) return
    draw()
    drawing.querySelectorAll("circle").forEach((circle, i) => {
      const point = map.project(vertices[i])
      circle.setAttribute("cx", point.x)
      circle.setAttribute("cy", point.y)
    })
  })
  drawing.onmousemove = event => draw({ x: event.offsetX, y: event.offsetY })
  drawing.onclick = event => {
    if (event.detail > 1) return
    const last = vertices.length && screen(vertices.at(-1))
    if (last && Math.hypot(last.x - event.offsetX, last.y - event.offsetY) < 1) return
    if (!vertices.length) additive ||= event.shiftKey
    vertices.push(tree.hidden ? map.unproject([event.offsetX, event.offsetY])
      : { x: event.offsetX, y: event.offsetY })
    const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle")
    circle.setAttribute("cx", event.offsetX)
    circle.setAttribute("cy", event.offsetY)
    circle.setAttribute("r", 4)
    drawing.querySelector("g").append(circle)
    draw()
  }
  drawing.ondblclick = event => {
    const polygon = tree.hidden ? vertices.map(project) : vertices
    const [a, b] = polygon
    if (polygon.length < 3 || !polygon.some(c =>
      Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) > 1e-18)) {
      hint.textContent = "Draw at least three corners · Double-click to finish · Esc to cancel"
      return
    }
    let points
    if (tree.hidden) {
      centers ??= features.map(f => [f.properties.BBL, centroid(f.geometry, project)])
      points = centers
    } else {
      const origin = drawing.getBoundingClientRect()
      // The drawing surface also covers the toolbar above the scrollable detail.
      const viewport = tree.getBoundingClientRect()
      points = []
      for (const cell of tree.querySelectorAll("[data-bbl]")) {
        const box = cell.getBoundingClientRect()
        const x = box.left + box.width / 2, y = box.top + box.height / 2
        if (x < viewport.left || x >= viewport.right || y < viewport.top || y >= viewport.bottom) continue
        points.push([cell.dataset.bbl, { x: x - origin.left, y: y - origin.top }])
      }
    }
    select(areaSelection(points, polygon, getMatches(), selected, additive || event.shiftKey))
    mode(false)
  }
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape" || document.querySelector("dialog[open]")) return
    // Prevent this same Escape from dismissing a draft dialog opened below.
    event.preventDefault()
    // A pending save may have disabled the focused menu control.
    const menu = document.querySelector("header details[open], #add-to[open]")
    if (menu) {
      menu.open = false
      menu.querySelector("summary").focus()
      return
    }
    if (drawing.hidden) select(new Set())
    else mode(false)
  })
  return { click, cancel: () => mode(false), current: () => selected }
}
