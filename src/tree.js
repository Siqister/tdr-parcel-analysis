const number = new Intl.NumberFormat("en-US").format

// A branch consumes its entire subtree. Only unclaimed lots stay on the parent row.
function group(rule, lots) {
  const children = rule.branches ?? []
  if (!children.length) return { rule, lots, own: lots, children: [] }
  const buckets = children.map(() => [])
  const rules = children.map(({ special, overlay, limitedHeight, otherwise }, index) => ({
    index, overlay, limitedHeight, special: [special].flat().filter(Boolean),
    // A named intersection wins over its components, then use the fallback.
    priority: otherwise ? 0 : Array.isArray(special) ? 2 : 1,
  }))
  const own = []
  for (const p of lots) {
    const districts = [p.SPDist1, p.SPDist2, p.SPDist3]
    let choices = []
    for (const rule of rules) {
      if (rule.limitedHeight && rule.limitedHeight !== p.LtdHeight) continue
      if (!rule.special.every(code => districts.includes(code))) continue
      if (rule.overlay && !rule.overlay.some(code => code === p.Overlay1 || code === p.Overlay2)) continue
      if (!choices.length || rule.priority > choices[0].priority) choices = [rule]
      else if (rule.priority === choices[0].priority) choices.push(rule)
    }
    if (choices.length > 1) throw Error("Ambiguous zoning path for " + p.BBL)
    if (choices.length) buckets[choices[0].index].push(p)
    else own.push(p)
  }
  return { rule, lots, own, children: children.map((child, i) => group(child, buckets[i]))
    .filter(node => node.lots.length) }
}

export function districts(config, features) {
  const configured = Object.keys(config)
  const roots = new Map(configured.map(code => [code, []]))
  for (const { properties: p } of features) {
    if (!roots.has(p.ZoneDist1)) roots.set(p.ZoneDist1, [])
    roots.get(p.ZoneDist1).push(p)
  }
  const sort = new Intl.Collator("en", { numeric: true })
  const unknown = [...roots.keys()].filter(code => !Object.hasOwn(config, code))
  return [...configured, ...unknown.sort(sort.compare)].filter(code => roots.get(code).length)
    .map(code => ({ code, ...group(config[code] ?? {},
      roots.get(code).sort((a, b) => a.BBL.localeCompare(b.BBL))) }))
}

// A status describes coverage of a tax lot, not a lot-wide entitlement.
export function streetGroups(rule, own) {
  if (rule.wideStreet) {
    const near = [], outside = []
    for (const p of own) {
      if (p.wide_streets_status === "None") outside.push(p)
      else if (["Full", "Partial"].includes(p.wide_streets_status)) near.push(p)
      else return [{ lots: own }]
    }
    if (near.length && outside.length) return [
      { label: "Beyond 100 ft of a wide street", lots: outside },
      { label: "Within 100ft of a wide street (full or partial)", lots: near },
    ]
  }
  return [{ lots: own }]
}

export function width(area) {
  const base = Math.max(8, Math.min(82, Math.round(Math.sqrt(area || 0) / 4)))
  return Math.round(base * 0.8)
}

function append(parent, tag, name, text) {
  const el = document.createElement(tag)
  el.className = name
  if (text) el.textContent = text
  parent.append(el)
  return el
}

export function renderTree(panel, roots, click) {
  const cells = new Map()
  const counters = []
  const picker = document.querySelector("#district")
  const destinations = new Map()
  function count(parent, lots) {
    counters.push([append(parent, "span", "tree-count"), lots])
  }
  function branch(parent, { code, rule, lots, own, children }, path = "") {
    const node = append(parent, "section", "branch")
    const row = append(node, "div", "tree-row")
    const info = append(row, "div", "tree-info")
    const heading = append(info, "h2", "", code || rule.title)
    count(heading, lots)
    const label = code || path + " › " + rule.title
    destinations.set(label, node)
    picker.add(new Option(label, label))
    if (code) {
      node.dataset.district = code
      append(info, "h3", "", rule.title || "Primary district only")
    }
    if (rule.summary) {
      append(info, "p", "", rule.summary)
      for (const [section, url] of Object.entries(rule.sources)) {
        const link = append(info, "a", "", section)
        link.href = url
        link.target = "_blank"
        link.rel = "noopener noreferrer"
      }
    }
    const body = append(row, "div", "")
    if (rule.row) count(append(body, "div", "row-label", rule.row), own)
    const groups = streetGroups(rule, own)
    if (groups.length > 1) {
      const note = rule.wideStreet === "Preservation Area height"
        ? "Where Clinton Preservation Area rules apply, height follows R7A within 100 ft and modified R8B beyond."
        : rule.wideStreet + " limits can change within 100 ft. Partial coverage applies only to the affected portion."
      append(info, "p", "street-note", note)
    }
    for (const group of groups) {
      if (group.label) count(append(body, "div", "row-label street-label", group.label), group.lots)
      const strip = append(body, "div", "lots")
      for (const p of group.lots) {
        const cell = append(strip, "span", p.SplitZone === "Y" ? "split" : "")
        cell.dataset.bbl = p.BBL
        cell.style.width = width(p.LotArea) + "px"
        cell.title = [p.Address, p.BBL, p.LotArea ? number(p.LotArea) + " ft²" : "Area unknown",
          p.SplitZone === "Y" && "Split zoning"].filter(Boolean).join(" · ")
        cells.set(p.BBL, cell)
      }
    }
    for (const child of children) branch(node, child, label)
  }
  for (const root of roots) branch(panel, root)
  const overview = setupOverview(panel, cells, destinations)
  picker.onchange = () => destinations.get(picker.value).scrollIntoView()
  panel.onscroll = () => {
    overview.scroll()
    const top = panel.getBoundingClientRect().top
    let current
    for (const [label, node] of destinations) {
      if (node.getBoundingClientRect().top > top + 1) break
      current = label
    }
    picker.value = current ?? roots[0].code
  }
  panel.onmousedown = e => {
    // Keep Shift-click for parcel toggles without extending a browser text range.
    if (e.button === 0 && e.shiftKey && e.target.dataset.bbl) e.preventDefault()
  }
  panel.onclick = e => {
    if (e.target.closest(".tree-info, .row-label")) return
    // A drag across separate text blocks can dispatch the click to their common ancestor.
    const range = window.getSelection()
    if (!e.target.dataset.bbl && range && !range.isCollapsed && panel.contains(range.anchorNode)) return
    click(e.target.dataset.bbl, e.shiftKey)
  }
  let selected = new Set()
  return {
    filter(matches) {
      overview.filter(matches)
      for (const [el, lots] of counters) {
        const n = matches && lots.reduce((sum, p) => sum + matches.has(p.BBL), 0)
        el.textContent = (matches ? number(n) + " / " : "") + number(lots.length)
      }
      for (const [id, cell] of cells) cell.classList.toggle("dim", !!matches && !matches.has(id))
    },
    color(fill) {
      for (const root of roots) for (const p of root.lots) {
        cells.get(p.BBL).style.backgroundColor = fill ? fill(p) : ""
      }
    },
    select(next) {
      overview.select(next)
      for (const id of selected) cells.get(id).classList.remove("selected")
      for (const id of next) cells.get(id).classList.add("selected")
      selected = next
    },
  }
}

// Cache miniatures at layout changes. Scrolling moves just the viewport outline.
function setupOverview(panel, cells, destinations) {
  const track = document.querySelector("#context")
  const canvas = track.querySelector("canvas")
  const ctx = canvas.getContext("2d")
  const frame = track.querySelector("#window")
  const tip = track.querySelector("output")
  const [minus, reset, plus] = document.querySelectorAll("#detail-zoom button")
  let matches = null, selected = new Set()
  let rows = [], points = new Map(), scale = 1, zoom = 1
  let pending, dirty = true

  function scroll() {
    frame.style.height = panel.clientHeight * scale + "px"
    frame.style.top = panel.scrollTop * scale + "px"
  }
  function layout() {
    const ratio = window.devicePixelRatio
    canvas.width = Math.round(track.clientWidth * ratio)
    canvas.height = Math.round(track.clientHeight * ratio)
    ctx.scale(ratio, ratio)
    scale = track.clientHeight / panel.scrollHeight
    const origin = panel.getBoundingClientRect().top - panel.scrollTop
    rows = []
    points = new Map()
    for (const [label, node] of destinations) {
      const strips = node.querySelectorAll(":scope > .tree-row .lots")
      const ids = []
      for (const strip of strips) {
        const box = strip.getBoundingClientRect()
        const sx = (track.clientWidth - 44) / box.width
        for (const el of strip.children) {
          const rect = el.getBoundingClientRect()
          const id = el.dataset.bbl
          ids.push(id)
          points.set(id, { x: 34 + (rect.left - box.left) * sx,
            y: (rect.top - origin) * scale, w: Math.max(1, rect.width * sx) })
        }
      }
      rows.push({label, ids, name: node.querySelector(":scope > .tree-row .row-label:not(.street-label)")?.firstChild.textContent, top: (node.getBoundingClientRect().top - origin) * scale})
    }
    dirty = false
    scroll()
  }
  function paint() {
    pending = null
    if (panel.hidden) return
    if (dirty) layout()
    const w = track.clientWidth
    ctx.clearRect(0, 0, w, track.clientHeight)
    ctx.font = "10px DM Sans, sans-serif"
    let last = -20
    for (const row of rows) {
      if (!row.label.includes("›") && row.top - last >= 13 && row.label.length <= 6) {
        ctx.fillStyle = "#575d6a"
        ctx.fillText(row.label, 0, row.top + 9, 32)
        last = row.top
      }
    }
    // Paint light to dark so a match or selection survives overlapping marks.
    if (matches) {
      ctx.fillStyle = "#e6e6e6"
      for (const p of points.values()) ctx.fillRect(Math.round(p.x), Math.round(p.y), Math.ceil(p.w), 1)
    }
    ctx.fillStyle = "#808080"
    for (const id of matches ?? cells.keys()) {
      const p = points.get(id)
      ctx.fillRect(Math.round(p.x), Math.round(p.y), Math.ceil(p.w), 1)
    }
    ctx.fillStyle = "#000"
    for (const id of selected) {
      const p = points.get(id)
      ctx.fillRect(p.x - 1, p.y - 1, p.w + 2, 3)
      ctx.fillRect(w - 8, p.y - 2, 8, 5)
    }
  }
  function schedule() {
    pending ??= requestAnimationFrame(paint)
  }
  const resize = new ResizeObserver(() => { dirty = true; schedule() })
  resize.observe(panel)
  resize.observe(track)
  for (const node of destinations.values()) resize.observe(node)

  let grab
  function move(e) {
    const y = Math.max(0, Math.min(track.clientHeight, e.clientY - track.getBoundingClientRect().top))
    if (grab != null) panel.scrollTop = (y - grab) / scale
    const row = rows.findLast(r => r.top <= y) ?? rows[0]
    if (!row) return
    const count = set => number(set ? row.ids.filter(id => set.has(id)).length : row.ids.length)
    tip.textContent = row.label + (row.name ? " · " + row.name : "") + "\n" + count(matches) + " matching · " + count(selected) + " selected"
    tip.style.top = y + "px"
    tip.hidden = false
  }
  track.onpointerdown = e => {
    track.setPointerCapture(e.pointerId)
    const delta = e.clientY - frame.getBoundingClientRect().top
    grab = delta >= 0 && delta < frame.offsetHeight ? delta : frame.offsetHeight / 2
    move(e)
  }
  track.onpointermove = move
  track.onlostpointercapture = () => { grab = null; tip.hidden = true }
  track.onpointerleave = () => { tip.hidden = true }

  function magnify(value) {
    // Keep the parcel near the middle of the detail view in sight as rows wrap.
    const center = panel.scrollTop + panel.clientHeight / 2
    let nearest, distance = Infinity
    for (const [id, p] of points) {
      const d = Math.abs(p.y / scale - center)
      if (d < distance) { nearest = cells.get(id); distance = d }
    }
    const before = nearest?.getBoundingClientRect().top
    zoom = value
    panel.style.setProperty("--zoom", zoom)
    reset.textContent = zoom * 100 + "%"
    minus.disabled = zoom <= 0.75
    plus.disabled = zoom >= 2
    if (nearest) panel.scrollTop += nearest.getBoundingClientRect().top - before
    dirty = true
    schedule()
  }
  minus.onclick = () => magnify(zoom - 0.25)
  plus.onclick = () => magnify(zoom + 0.25)
  reset.onclick = () => magnify(1)
  return {
    scroll,
    filter(next) {
      matches = next
      document.querySelector(".matches b").textContent = number(matches?.size ?? cells.size)
      schedule()
    },
    select(next) {
      selected = next
      document.querySelector(".selections b").textContent = number(selected.size)
      schedule()
    },
  }
}
