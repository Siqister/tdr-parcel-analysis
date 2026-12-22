import { bindFilters } from "./filters.js"

const format = value => value.toLocaleString("en-US", { maximumFractionDigits: 6 })

// Derive the legend and the MapLibre expression together from the full extract.
export function scaleFor(attr, values, { ramp, missing }) {
  const get = ["get", attr.key]
  const rows = []
  const result = { rows, fill: () => missing }
  const addMissing = count => {
    if (count) rows.push({ label: "Missing", color: missing, count })
  }
  if (attr.scale === "presence") {
    const present = values.filter(value => value?.trim()).length
    rows.push({ label: "Recorded", color: ramp.at(-1), count: present },
      { label: "Not recorded", color: ramp[0], count: values.length - present })
    result.fill = p => p[attr.key]?.trim() ? ramp.at(-1) : ramp[0]
    result.expression = ["case", ["!=", ["coalesce", get, ""], ""], ramp.at(-1), ramp[0]]
    return result
  }

  if (attr.scale === "categories" || attr.scale === "distinct") {
    const counts = new Map()
    for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1)
    const categories = attr.categories ?? [...counts.keys()].filter(Boolean).sort().map((code, i) => ({
      values: [code], label: code, color: "hsl(" + (i * 137.508 % 360) + ",58%," + (53 + i % 3 * 10) + "%)",
    }))
    const colors = new Map()
    result.fill = p => colors.get(p[attr.key]) ?? missing
    const match = ["match", ["to-string", get]]
    for (const { values: codes, label, color } of categories) {
      const count = codes.reduce((sum, code) => sum + (counts.get(code) ?? 0), 0)
      rows.push({ label, color, count })
      for (const code of codes) colors.set(code, color)
      match.push(codes, color)
    }
    addMissing(values.length - rows.reduce((sum, row) => sum + row.count, 0))
    result.expression = categories.length ? [...match, missing] : missing
    result.caption = attr.key === "ZoneDist1" ? "Primary district" : "Category"
    return result
  }

  const sorted = values.filter(v => Number.isFinite(v) && !(attr.zeroIsMissing && v === 0)).sort((a, b) => a - b)
  const n = sorted.length
  let low = sorted[0], high = sorted.at(-1)
  const diverging = attr.scale === "diverging"
  const numeric = ["number", get]
  const valid = ["==", ["typeof", get], "number"]
  const hasValue = attr.zeroIsMissing ? ["all", valid, ["!=", get, 0]] : valid
  let paint
  if (!n) {
    result.expression = missing
    addMissing(values.length)
    return result
  }
  if (diverging) {
    // Each side uses half the palette even when the observed extremes differ.
    ramp = ["#b54414", "#f5a65b", "#fff9e9", "#51b7aa", "#00565a"]
    low = low < 0 ? low : -high || -1
    high = high > 0 ? high : -low
    paint = ["interpolate", ["linear"], numeric,
      low, ramp[0], low / 2, ramp[1], 0, ramp[2], high / 2, ramp[3], high, ramp[4]]
    result.gradient = { ramp, low, high, count: n }
  } else if (low === high) {
    paint = ramp[0]
    rows.push({ color: paint, label: format(low), count: n, end: high })
  } else if (attr.scale === "continuous") {
    paint = ["interpolate", ["linear"], numeric]
    ramp.forEach((color, i) => paint.push(low + (high - low) * i / (ramp.length - 1), color))
    result.gradient = { ramp, low, high, count: n }
    result.caption = "Continuous"
  } else {
    // Use observed lower bounds and never split equal values across classes.
    const starts = [...new Set(ramp.map((_, i) => sorted[Math.floor(n * i / ramp.length)]))]
    paint = ["step", numeric, ramp[0]]
    let index = 0
    for (const [i, start] of starts.entries()) {
      const color = ramp[i]
      if (i) paint.push(start, color)
      const first = index
      while (index < n && (i + 1 === starts.length || sorted[index] < starts[i + 1])) index++
      const end = sorted[index - 1]
      const label = format(start) + (start === end ? "" : " – " + format(end))
      rows.push({ label, color, count: index - first, end })
    }
    if (starts.length === 1) paint = ramp[0]
    result.caption = "Quantiles"
  }
  const channels = ramp.map(hex => hex.slice(1).match(/../g).map(c => parseInt(c, 16)))
  result.fill = p => {
    const v = p[attr.key]
    if (!Number.isFinite(v) || (attr.zeroIsMissing && !v)) return missing
    if (!result.gradient) return rows.find(row => v <= row.end).color
    const position = diverging ? 2 + 2 * v / (v < 0 ? -low : high)
      : (v - low) / (high - low) * (ramp.length - 1)
    const i = Math.floor(position)
    if (i === position) return ramp[i]
    return "#" + channels[i].map((start, j) =>
      Math.round(start + (channels[i+1][j] - start) * (position - i)).toString(16).padStart(2, "0")
    ).join("")
  }
  result.expression = ["case", hasValue, paint, missing]
  addMissing(values.length - n)
  return result
}

function renderLegend(body, attr, scale) {
  if (attr.scale !== "diverging") {
    const heading = document.createElement("div")
    heading.className = "legend-caption"
    heading.textContent = (scale.caption ?? "Status") + (attr.unit ? " (" + attr.unit + ")" : "")
    const count = document.createElement("span")
    count.textContent = "Parcels"
    heading.append(count)
    body.append(heading)
  }
  if (scale.gradient) {
    const { low, high, ramp, count } = scale.gradient
    const bar = document.createElement("div")
    bar.className = "gradient"
    bar.style.background = "linear-gradient(to right," + ramp.join(",") + ")"
    const ends = document.createElement("div")
    ends.className = "legend-caption"
    const tick = attr.key === "YearBuilt" ? String : format
    const end = document.createElement("span")
    end.textContent = tick(high)
    ends.append(tick(low), end)
    if (attr.scale === "diverging") {
      ends.classList.add("diverging-ticks")
      const zero = document.createElement("span")
      zero.textContent = "0"
      ends.insertBefore(zero, end)
      body.append(ends, bar)
    } else {
      body.append(bar, ends)
    }
    const amount = document.createElement("div")
    amount.className = "legend-row"
    const total = document.createElement("span")
    total.textContent = format(count)
    amount.append("With data", total)
    body.append(amount)
  }
  for (const { label, color, count } of scale.rows) {
    const row = document.createElement("div")
    row.className = "legend-row"
    if (color) {
      const swatch = document.createElement("span")
      swatch.className = "swatch"
      swatch.style.backgroundColor = color
      row.append(swatch)
    }
    const total = document.createElement("span")
    total.textContent = format(count)
    row.append(label, total)
    body.append(row)
  }
}

export function setupAttributes({ coloring: config, filters = [] }, features, apply, applyFilters) {
  const attributes = new Map(config?.attributes.map(attr => [attr.key, attr]) ?? [])
  const specs = filters.map(filter => ({ ...attributes.get(filter.key), ...filter }))
  const filterKeys = new Set(specs.map(spec => spec.key))
  for (const spec of specs) if (!attributes.has(spec.key)) attributes.set(spec.key, spec)
  const strip = document.querySelector("#attributes")
  const previous = document.querySelector("#previous")
  const next = document.querySelector("#next")
  const menus = new Map()
  const scales = new Map()
  let active = config?.default ?? null

  function updateLabels() {
    for (const menu of menus.values()) {
      const summary = menu.querySelector("summary")
      const labels = [menu.dataset.label]
      if (menu.classList.contains("color-active")) labels.push("coloring active")
      if (menu.classList.contains("filter-active")) labels.push("filter active")
      summary.setAttribute("aria-label", labels.join(", "))
    }
  }

  function update() {
    for (const [key, menu] of menus) {
      const selected = key === active
      menu.classList.toggle("color-active", selected)
      menu.querySelector(".color-toggle").setAttribute("aria-checked", String(selected))
    }
    updateLabels()
    apply(scales.get(active)?.expression, scales.get(active)?.fill)
  }

  // Changing the count can resize the strip. Keep the slider under the pointer.
  let dragging = false
  strip.addEventListener("pointerdown", event => {
    if (!event.target.matches("input[type=range]")) return
    dragging = true
    const finish = () => {
      dragging = false
      document.removeEventListener("pointerup", finish)
      document.removeEventListener("pointercancel", finish)
      revealOpenMenu()
    }
    document.addEventListener("pointerup", finish)
    document.addEventListener("pointercancel", finish)
  })

  function position() {
    const menu = strip.querySelector("details[open]")
    if (!menu) return
    const box = menu.querySelector("summary").getBoundingClientRect()
    const popup = menu.querySelector(".legend")
    popup.style.left = Math.max(12, Math.min(box.left, window.innerWidth - popup.offsetWidth - 12)) + "px"
    popup.style.top = box.bottom + "px"
  }

  for (const attr of attributes.values()) {
    const scale = attr.scale && scaleFor(attr, features.map(f => f.properties[attr.key]), config)
    if (scale) scales.set(attr.key, scale)
    const menu = document.querySelector("#attribute").content.firstElementChild.cloneNode(true)
    menu.dataset.key = attr.key
    menu.dataset.label = attr.label
    if (!filterKeys.has(attr.key)) menu.querySelector(".clear-filter").remove()
    if (!scale) {
      menu.querySelector(".color-toggle").hidden = true
      menu.querySelector(".reset-color").hidden = true
    }
    menu.querySelector("summary span").textContent = attr.label
    menu.querySelector(".color-toggle span").textContent = "Color by " + attr.label[0].toLowerCase() + attr.label.slice(1)
    menu.querySelector(".color-toggle").onclick = () => {
      active = active === attr.key ? null : attr.key
      update()
    }
    menu.querySelector(".reset-color").onclick = () => {
      active = null
      update()
    }
    if (scale && (["quantile", "continuous", "diverging"].includes(attr.scale) || !filterKeys.has(attr.key))) {
      renderLegend(menu.querySelector(".legend-body"), attr, scale)
    }
    menu.addEventListener("toggle", () => {
      if (!menu.open) return
      menu.querySelector("summary").scrollIntoView({ block: "nearest", inline: "nearest" })
      position()
    })
    strip.append(menu)
    menus.set(attr.key, menu)
  }
  function revealOpenMenu() {
    if (dragging) return
    strip.querySelector("details[open] summary")?.scrollIntoView({ block: "nearest", inline: "nearest" })
    syncScroll()
  }
  const setScenario = bindFilters(specs, menus, scales, features, matches => {
    updateLabels()
    applyFilters(matches)
    requestAnimationFrame(revealOpenMenu)
  })
  function syncScroll() {
    if (dragging) return
    previous.disabled = strip.scrollLeft <= 1
    next.disabled = strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - 1
    const open = strip.querySelector("details[open]")
    if (open) {
      const trigger = open.getBoundingClientRect()
      const bounds = strip.getBoundingClientRect()
      if (trigger.right <= bounds.left || trigger.left >= bounds.right) open.open = false
      else position()
    }
  }
  for (const [button, sign] of [[previous, -1], [next, 1]]) {
    button.onclick = () => strip.scrollBy({ left: sign * strip.clientWidth * .75 })
  }
  strip.addEventListener("scroll", syncScroll)
  new ResizeObserver(syncScroll).observe(strip)
  document.fonts.ready.then(syncScroll)
  update()
  return setScenario
}
