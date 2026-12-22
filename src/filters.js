const format = n => n.toLocaleString("en-US")

// Send the smaller side of the filter to MapLibre. Empty match lists are invalid.
export function filterOpacity(matches, features) {
  if (!matches || matches.size === features.length) return 1
  if (!matches.size) return 0.15
  if (matches.size <= features.length / 2) return ["match", ["get", "BBL"], [...matches], 1, 0.15]
  const excluded = []
  for (const { properties } of features) {
    if (!matches.has(properties.BBL)) excluded.push(properties.BBL)
  }
  return ["match", ["get", "BBL"], excluded, 0.15, 1]
}

// A parcel failing only one condition still contributes to that menu's counts.
export function evaluate(filters, parcels) {
  const active = filters.filter(filter => filter.active)
  const matches = new Set()
  const excludedBy = new Array(parcels.length)
  for (let i = 0; i < parcels.length; i++) {
    let failed = null
    for (const filter of active) {
      if (filter.matches(i)) continue
      if (failed) {
        failed = "multiple"
        break
      }
      failed = filter
    }
    if (!failed) matches.add(parcels[i].BBL)
    excludedBy[i] = failed
  }
  return { matches, excludedBy, active: active.length }
}

export function choicesFor(spec, parcels, scale) {
  const fields = [spec.key, ...(spec.also ?? [])]
  const codes = new Map()
  for (const group of spec.categories ?? []) {
    for (const code of group.values) codes.set(code, group.label)
  }
  const labels = new Set()
  const choices = parcels.map(parcel => {
    const values = fields.map(key => parcel[key]).filter(v => v != null && String(v).trim())
    let options
    if (spec.scale === "presence") options = [values.length ? "Yes" : "No"]
    else if (spec.categories) options = [codes.get(values[0]) ?? "Missing"]
    else options = values.length ? [...new Set(values.map(String))] : ["Missing"]
    for (const label of options) labels.add(label)
    return options
  })
  const rows = (scale?.rows ?? []).map((row, i) => ({
    ...row, label: spec.scale === "presence" ? ["Yes", "No"][i] : row.label,
  }))
  for (const row of rows) labels.delete(row.label)
  for (const label of [...labels].sort()) rows.push({ label })
  if (spec.also) rows.sort((a, b) => a.label.localeCompare(b.label))
  return { choices, rows }
}

function choiceControl(menu, spec, parcels, scale, change) {
  const body = menu.querySelector(".legend-body")
  const { choices, rows } = choicesFor(spec, parcels, scale)
  const selected = new Set()
  const header = document.createElement("div")
  header.className = "legend-caption"
  header.textContent = spec.also ? "Any district" : "Select one or more"
  const caption = document.createElement("span")
  caption.textContent = "Parcels"
  header.append(caption)
  body.append(header)
  const search = document.createElement("input")
  if (spec.search) {
    search.type = "search"
    search.className = "filter-search"
    search.placeholder = "Search " + spec.label.toLowerCase()
    search.setAttribute("aria-label", search.placeholder)
    body.before(search)
    const empty = document.createElement("p")
    empty.className = "district-note"
    empty.textContent = "No matching options"
    empty.hidden = true
    body.append(empty)
    search.oninput = () => {
      const query = search.value.trim().toLowerCase()
      for (const row of rows) row.element.hidden = !row.name.toLowerCase().includes(query)
      empty.hidden = rows.some(row => !row.element.hidden)
      body.scrollTop = 0
    }
  }
  if (spec.key === "ZoneDist1") {
    const note = document.createElement("p")
    note.className = "district-note"
    note.textContent = "Filter by any district. Color by primary district."
    body.prepend(note)
  }
  for (const row of rows) {
    const label = document.createElement("label")
    label.className = "legend-row"
    const input = document.createElement("input")
    input.type = "checkbox"
    row.name = spec.labels?.[row.label] ? row.label + " · " + spec.labels[row.label] : row.label
    input.setAttribute("aria-label", row.name)
    input.onchange = () => {
      if (input.checked) selected.add(row.label)
      else selected.delete(row.label)
      change()
    }
    label.append(input)
    if (scale) {
      const dot = document.createElement("span")
      dot.className = "swatch"
      if (row.color) dot.style.backgroundColor = row.color
      else dot.title = "Secondary district only"
      label.append(dot)
    }
    row.total = document.createElement("span")
    label.append(row.name, row.total)
    row.element = label
    body.append(label)
  }
  return {
    get active() { return selected.size > 0 },
    matches: i => choices[i].some(label => selected.has(label)),
    reset() {
      selected.clear()
      for (const row of rows) row.element.querySelector("input").checked = false
      search.value = ""
      search.oninput?.()
    },
    refresh(excludedBy) {
      const counts = new Map()
      for (let i = 0; i < choices.length; i++) {
        if (excludedBy[i] && excludedBy[i] !== this) continue
        for (const label of choices[i]) counts.set(label, (counts.get(label) ?? 0) + 1)
      }
      for (const row of rows) row.total.textContent = format(counts.get(row.label) ?? 0)
    },
  }
}

function rangeControl(menu, spec, parcels, scale, change) {
  const body = menu.querySelector(".legend-body")
  const panel = document.querySelector("#range-filter").content.firstElementChild.cloneNode(true)
  body.prepend(panel)
  const [min, max] = panel.querySelectorAll("input[type=number]")
  const [left, right] = panel.querySelectorAll("input[type=range]")
  const missing = panel.querySelector("input[type=checkbox]")
  const warning = panel.querySelector(".range-error")
  const values = parcels.map(p => {
    const v = p[spec.key]
    return Number.isFinite(v) && !(spec.zeroIsMissing && v === 0) ? v : null
  })
  const numbers = values.filter(v => v !== null)
  const low = numbers.length ? Math.min(...numbers) : 0
  const high = numbers.length ? Math.max(...numbers) : 0
  const transform = spec.log ? Math.log1p : x => x
  const span = transform(high) - transform(low)
  const position = v => span ? Math.max(0, Math.min(1, (transform(Math.max(low, v)) - transform(low)) / span)) : 0
  function fromSlider(input) {
    const x = transform(low) + span * Number(input.value) / 10000
    const value = spec.log ? Math.expm1(x) : x
    const step = spec.step ?? 1
    return Math.min(high, Math.max(low, Number((Math.round(value / step) * step).toFixed(6))))
  }
  min.placeholder = String(low)
  max.placeholder = String(high)
  missing.parentElement.hidden = numbers.length === values.length
  const bars = Array.from({ length: 32 }, () => document.createElement("i"))
  const plot = panel.querySelector(".histogram")
  plot.append(...bars)
  const caption = document.createElement("p")
  caption.className = "district-note"
  caption.textContent = "Distribution" + (spec.unit ? " (" + spec.unit + ")" : "") + (spec.log ? " · Log scale" : "")
  plot.before(caption)
  const bins = values.map(v => v === null ? -1 : Math.min(bars.length - 1, Math.floor(position(v) * bars.length)))
  const totals = body.querySelectorAll(".legend-row span:last-child")
  let lower, upper
  function read() {
    const a = min.value === "" ? -Infinity : min.valueAsNumber
    const b = max.value === "" ? Infinity : max.valueAsNumber
    warning.hidden = a <= b
    if (a > b) return
    lower = a
    upper = b
    const start = position(a)
    const end = b === Infinity ? 1 : position(b)
    left.value = start * 10000
    right.value = end * 10000
    left.setAttribute("aria-valuetext", min.value || String(low))
    right.setAttribute("aria-valuetext", max.value || String(high))
    left.style.zIndex = start > .98 ? 2 : 1
    panel.style.setProperty("--from", start * 100 + "%")
    panel.style.setProperty("--to", end * 100 + "%")
  }
  const control = {
    get active() { return Number.isFinite(lower) || Number.isFinite(upper) },
    matches(i) {
      const v = values[i]
      return v === null ? missing.checked : lower <= v && v <= upper
    },
    reset() {
      min.value = max.value = ""
      missing.checked = false
      read()
    },
    refresh(excludedBy) {
      const counts = bars.map(() => 0)
      const legend = Array(totals.length).fill(0)
      for (let i = 0; i < values.length; i++) {
        if (excludedBy[i] && excludedBy[i] !== this) continue
        const v = values[i]
        if (v !== null) counts[bins[i]]++
        if (!legend.length) continue
        const row = v === null ? legend.length - 1 : scale.gradient ? 0 : scale.rows.findIndex(r => v <= r.end)
        legend[row]++
      }
      const peak = Math.max(1, ...counts)
      bars.forEach((bar, i) => {
        bar.style.height = 100 * Math.sqrt(counts[i] / peak) + "%"
        bar.title = format(counts[i]) + " parcels"
      })
      totals.forEach((total, i) => { total.textContent = format(legend[i]) })
    },
  }
  left.oninput = () => { min.value = Math.min(fromSlider(left), upper) }
  right.oninput = () => { max.value = Math.max(fromSlider(right), lower) }
  for (const [handle, field, fallback] of [[left, min, low], [right, max, high]]) {
    handle.onkeydown = event => {
      const direction = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[event.key]
      if (!direction) return
      event.preventDefault()
      const value = (field.value === "" ? fallback : field.valueAsNumber) + direction * (spec.step ?? 1)
      const bound = Math.min(handle === left ? upper : high, Math.max(handle === right ? lower : low, value))
      field.value = Number(bound.toFixed(6))
      read()
      change()
    }
  }
  panel.oninput = () => { read(); change() }
  control.reset()
  return control
}

// Unchecked groups impose no restriction, even on lots absent from the CSV.
export function groupMatches(lots, fields, all) {
  if (!fields.length) return null
  const matches = new Set()
  for (const [id, row] of Object.entries(lots)) {
    const member = field => row[field] === "Y"
    if (all ? fields.every(member) : fields.some(member)) matches.add(id)
  }
  return matches
}

function groupControl(parcels, update) {
  const panel = document.querySelector("#group-filter")
  const options = panel.querySelector("#group-options")
  const all = panel.querySelector('[value="all"]')
  const button = panel.querySelector("#clear-groups")
  const menu = panel.closest("details")
  const trigger = menu.querySelector("summary")
  const tip = panel.querySelector("#group-tip")
  const hide = () => { tip.hidden = true }
  menu.addEventListener("toggle", hide)
  options.onscroll = hide
  let lots, matches = null
  const checked = () => [...options.querySelectorAll("input:checked")].map(input => input.value)
  function change() {
    matches = groupMatches(lots, checked(), all.checked)
    trigger.classList.toggle("filter-active", matches !== null)
    button.disabled = !matches
    update()
  }
  function reset() {
    for (const input of options.querySelectorAll("input")) input.checked = false
    matches = null
    trigger.classList.remove("filter-active")
    button.disabled = true
  }
  panel.onchange = change
  button.onclick = () => { reset(); update() }
  return {
    get active() { return matches !== null },
    matches: i => matches.has(parcels[i].BBL),
    reset,
    load(scenario) {
      lots = scenario.lots
      const keep = new Set(checked())
      hide()
      options.replaceChildren()
      for (const field of scenario.columns) {
        if (!field.startsWith("group:")) continue
        const label = document.createElement("label")
        const input = document.createElement("input")
        input.type = "checkbox"
        input.value = field
        input.checked = keep.has(field)
        label.append(input, field.slice(6))
        options.append(label)
        const description = scenario.notes?.[field]
        if (description) {
          input.setAttribute("aria-description", description)
          const show = () => {
            tip.textContent = description
            const box = label.getBoundingClientRect()
            tip.hidden = false
            tip.style.left = box.right + 12 + "px"
            tip.style.top = Math.max(8, Math.min(box.top, innerHeight - tip.offsetHeight - 8)) + "px"
          }
          label.onmouseenter = input.onfocus = show
          label.onmouseleave = input.onblur = hide
        }
      }
      panel.hidden = !options.childElementCount
      if (keep.size) change()
    },
  }
}

export function bindFilters(specs, menus, scales, features, apply) {
  const parcels = features.map(f => f.properties)
  const clear = document.querySelector("#clear-all")
  const filters = specs.map(spec => {
    const menu = menus.get(spec.key)
    const create = spec.type === "range" ? rangeControl : choiceControl
    const filter = create(menu, spec, parcels, scales.get(spec.key), update)
    const button = menu.querySelector(".clear-filter")
    button.onclick = () => { filter.reset(); update() }
    return Object.assign(filter, { menu, button })
  })
  let groups
  function update() {
    const { matches, active, excludedBy } = evaluate(groups ? [...filters, groups] : filters, parcels)
    clear.hidden = !active
    for (const filter of filters) {
      filter.menu.classList.toggle("filter-active", filter.active)
      filter.button.disabled = !filter.active && !filter.menu.querySelector("input:checked, .range-error:not([hidden])")
      filter.refresh(excludedBy)
    }
    apply(active ? matches : null)
  }
  clear.onclick = () => {
    groups?.reset()
    for (const filter of filters) filter.reset()
    update()
  }
  if (filters.length) update()
  return scenario => {
    groups ??= groupControl(parcels, update)
    groups.load(scenario)
  }
}
