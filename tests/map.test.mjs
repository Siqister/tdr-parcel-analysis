import { openApp } from "./login.mjs"
import { observeMap } from "./map-probe.mjs"
import assert from "node:assert/strict"
import { before, after, test } from "node:test"
import { chromium } from "playwright-core"

const url = process.env.WORKER_PREVIEW ? "http://127.0.0.1:8787/" : "http://127.0.0.1:8000/"
let browser, storageState
before(async () => {
  browser = await chromium.launch({ channel: "chrome", args: ["--enable-unsafe-swiftshader"] })
  if (process.env.WORKER_PREVIEW) {
    const page = await browser.newPage()
    await page.route(/^https:/, route => route.abort())
    await openApp(page, url)
    storageState = await page.context().storageState()
    await page.close()
  }
})
after(async () => browser?.close())

function authenticatedFetch(path, options = {}) {
  const cookie = storageState.cookies.map(c => c.name + "=" + c.value).join("; ")
  return fetch(path, { ...options, headers: { ...options.headers, cookie } })
}

if (process.env.WORKER_PREVIEW) {
  test("only the login form is public, including after an incorrect password", async t => {
    for (const path of ["parcels.geojson", "config.json", "map.js", "api/soft-sites", "api/soft-sites.csv"]) {
      const response = await fetch(url + path)
      assert.equal(response.status, 401, path)
      assert.match(response.headers.get("cache-control"), /no-store/)
    }
    const page = await browser.newPage()
    t.after(() => page.close())
    await page.route(/^https:/, route => route.abort())
    await page.goto(url)
    assert.equal(await page.locator("input, button, a, img, svg, script").count(), 2)
    const field = page.getByLabel("Password")
    assert.equal(await field.getAttribute("type"), "password")
    await field.fill("wrong")
    await page.getByRole("button", { name: "log in", exact: true }).click()
    await page.getByRole("alert").getByText(/Incorrect password/).waitFor()
    assert.equal(await field.inputValue(), "")
    assert.equal((await page.context().cookies()).length, 0)
    await field.fill("preview")
    await field.press("Enter")
    await page.getByText("7,792 parcels").waitFor()
    await page.reload()
    await page.getByText("7,792 parcels").waitFor()
    assert.equal(await page.evaluate(() => document.cookie), "")
  })

  test("Cloudflare excludes local files and discourages indexing", async () => {
    for (const resource of ["", "parcels.geojson", "config.json"]) {
      const response = await authenticatedFetch(url + resource, { method: "HEAD" })
      assert.equal(response.status, 200, resource)
      assert.match(response.headers.get("cache-control"), /no-store/)
      assert.match(response.headers.get("x-robots-tag"), /\bnoindex\b/, resource)
    }
    for (const resource of ["parcel_v1.gpkg", "scenario_1.csv", ".env", "wrangler.json", "_headers"]) {
      assert.equal((await authenticatedFetch(url + resource, { method: "HEAD" })).status, 404, resource)
    }
  })
}

async function openPage(t) {
  const context = await browser.newContext({ storageState, viewport: { width: 1440, height: 1024 } })
  t.after(() => context.close())
  const page = await context.newPage()
  page.setDefaultTimeout(10000)
  // Exercise the real local renderer without depending on the tile service.
  await page.route(/^https:/, route => route.fulfill({ status: 503 }))
  await observeMap(page)
  return page
}

// Known interior points in geographic coordinates stay valid across viewport and fit changes.
const park = [-73.99429, 40.76819] // 1011000001
const museum = [-73.974058, 40.781355] // 1011300001

async function parcelPoint(page, coordinates) {
  return page.evaluate(lngLat => {
    const { x, y } = mapProbe.project(lngLat)
    const { left, top } = mapProbe.getCanvas().getBoundingClientRect()
    return [left + x, top + y]
  }, coordinates)
}

test("desktop layout, full extract and navigation without street tiles", async t => {
  const page = await openPage(t)
  await page.goto(url)
  await page.getByText("7,792 parcels").waitFor()
  await page.getByText(/basemap details are unavailable/).waitFor()
  const box = selector => page.locator(selector).boundingBox()
  assert.equal((await box("header")).height, 80)
  assert.equal((await box("header > details")).width, 240)
  assert.deepEqual(await box("#map"), { x: 360, y: 80, width: 1080, height: 944 })
  assert.ok(await page.getByRole("button", { name: "Clusters" }).isDisabled())
  assert.ok(await page.locator("#tree-view").isEnabled())

  async function checkSelectionButton() {
    const views = await box('[aria-label="Parcel views"]')
    const area = await box("#select-area")
    assert.equal(area.x, views.x + views.width + 12)
    assert.equal(area.y, views.y)
    assert.equal(area.height, views.height)
    assert.ok(area.x + area.width < (await box("#north")).x)
  }
  await checkSelectionButton()
  const scale = page.locator(".maplibregl-ctrl-scale")
  const original = await scale.innerText()
  const canvas = page.locator("#map canvas")
  const initial = await canvas.screenshot()
  await page.mouse.move(850, 450)
  await page.mouse.down()
  await page.mouse.move(1050, 450, { steps: 12 })
  await page.mouse.up()
  assert.notDeepEqual(await canvas.screenshot(), initial)
  await page.getByRole("button", { name: "Zoom in" }).click()
  await page.waitForFunction(text => document.querySelector(".maplibregl-ctrl-scale").innerText !== text, original)
  await page.getByRole("button", { name: "Fit study area" }).click()
  await page.getByText(original, { exact: true }).waitFor()
  await page.setViewportSize({ width: 1024, height: 700 })
  await page.waitForFunction(() => document.querySelector("#map canvas").clientWidth === 744)
  assert.deepEqual(await box("#map"), { x: 280, y: 80, width: 744, height: 620 })
  await checkSelectionButton()
  assert.equal(await page.getByRole("status").first().innerText(), "7,792 parcels")
})

test("the 29° overview fits parcel vertices below the toolbar and keeps true north visible", async t => {
  const page = await openPage(t)
  await page.goto(url)
  await page.getByText("7,792 parcels").waitFor()
  const north = page.getByRole("img", { name: "North points 29° left of vertical" })
  async function checkFit() {
    await page.waitForFunction(() => !mapProbe.isMoving() && mapProbe.isSourceLoaded("lots"))
    const frame = await page.evaluate(async () => {
      const map = mapProbe
      const { features } = await map.getSource("lots").getData()
      const { clientWidth, clientHeight } = map.getContainer()
      let left = Infinity, right = Infinity, top = Infinity, bottom = Infinity
      for (const { geometry } of features) {
        const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates
        for (const polygon of polygons) {
          for (const vertex of polygon[0]) {
            const { x, y } = map.project(vertex)
            left = Math.min(left, x)
            right = Math.min(right, clientWidth - x)
            top = Math.min(top, y)
            bottom = Math.min(bottom, clientHeight - y)
          }
        }
      }
      return { bearing: map.getBearing(), left, right, top, bottom }
    })
    assert.ok(Math.abs(frame.bearing - 29) < 0.001)
    assert.ok(Math.abs(frame.left - frame.right) < 1 && frame.left >= 47)
    assert.ok(Math.abs(frame.top - 72) < 1 && Math.abs(frame.bottom - 48) < 1)
    const angle = await north.evaluate(el => {
      const matrix = new DOMMatrix(getComputedStyle(el).transform)
      return Math.atan2(matrix.b, matrix.a) * 180 / Math.PI
    })
    assert.ok(Math.abs(angle + 29) < 0.001)
  }
  await checkFit()
  await page.locator("#map canvas").focus()
  await page.keyboard.press("Shift+ArrowRight")
  await page.mouse.move(850, 450)
  await page.mouse.down({ button: "right" })
  await page.mouse.move(950, 450, { steps: 5 })
  await page.mouse.up({ button: "right" })
  await page.click("#tree-view")
  await page.locator("#tree").waitFor()
  assert.ok(await north.isHidden())
  await page.click("#map-view")
  await checkFit()
  await page.setViewportSize({ width: 1024, height: 700 })
  await page.waitForFunction(() => mapProbe.getCanvas().clientWidth === 744)
  await page.click("#fit")
  await checkFit()
})

test("missing parcel file shows an error and leaves map controls disabled", async t => {
  const page = await openPage(t)
  await page.route("**/parcels.geojson", route => route.fulfill({ status: 404 }))
  await page.goto(url)
  await page.getByText("Map unavailable").waitFor()
  assert.match(await page.getByRole("alert").innerText(), /prepared parcel file/)
  assert.ok(await page.getByRole("button", { name: "Zoom in" }).isDisabled())
})

test("scenario and attribute menus open independently and preserve the map", async t => {
  const page = await openPage(t)
  await page.goto(url)
  await page.getByText("7,792 parcels").waitFor()
  const menus = page.locator("header details[open]")
  const trigger = name => page.locator("header summary", { hasText: name })
  if (process.env.WORKER_PREVIEW) {
    await trigger("Soft Sites").click()
    await page.locator("#scenario-count").getByText(/annotated lots/).waitFor()
    assert.ok(await page.locator("#sync").isEnabled())
    assert.ok(await page.locator("#download").isEnabled())
  } else {
    await trigger("Scenarios").click()
    const list = page.getByRole("list", { name: "Available scenarios" })
    const rows = list.getByRole("listitem")
    const numbers = (await list.getAttribute("data-scenarios")).split(",").filter(Boolean)
    assert.deepEqual(await rows.locator("span").allTextContents(), numbers.map(n => "Scenario " + n))
    const summary = await trigger("Scenarios").boundingBox()
    assert.ok((await list.boundingBox()).y > summary.y + summary.height)
    for (const row of await rows.all()) {
      assert.ok(await row.getByRole("button", { name: "Sync" }).isDisabled())
    }
    assert.ok(await page.getByRole("button", { name: "Create new scenario" }).isDisabled())
  }
  await trigger("Land use").click()
  assert.equal(await menus.count(), 1)
  const colors = await menus.locator(".swatch").evaluateAll(items =>
    items.map(item => getComputedStyle(item).backgroundColor))
  assert.equal(colors.length, 10)
  assert.equal(colors[0], "rgb(255, 227, 70)")
  assert.equal(colors[1], "rgb(255, 179, 71)")
  assert.equal(colors.at(-1), "rgb(229, 231, 235)")
  assert.match(await menus.innerText(), /4,626/)
  assert.equal(await menus.getByRole("switch").getAttribute("aria-checked"), "true")
  await trigger("Zoning district").click()
  assert.equal(await menus.count(), 1)
  assert.equal(await menus.locator(".legend-row").count(), 43)
  assert.equal(await menus.getByRole("switch").getAttribute("aria-checked"), "false")
  await page.keyboard.press("Escape")
  assert.equal(await menus.count(), 0)
  await trigger("Land use").click()
  await page.locator("aside").click()
  assert.equal(await menus.count(), 0)
  assert.equal(await page.locator("#count").innerText(), "7,792 parcels")
})

test("inspection persists across hover and clears on Escape or empty map", async t => {
  const page = await openPage(t)
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(url)
  await page.getByText("7,792 parcels").waitFor()
  const value = key => page.locator('[data-field="' + key + '"]').innerText()
  const canvas = page.locator("#map canvas")
  const beforeHover = await canvas.screenshot()
  await page.mouse.move(...await parcelPoint(page, park))
  await page.waitForFunction(() => document.querySelector("#map canvas").style.cursor === "pointer")
  assert.notDeepEqual(await canvas.screenshot(), beforeHover)
  assert.ok(await page.locator("#inspection").isHidden())
  await page.mouse.click(...await parcelPoint(page, park))
  await page.getByText("601 WEST 52 STREET").waitFor()
  const bbl = page.locator("#bbl")
  assert.equal(await bbl.innerText(), "1011000001")
  assert.equal(await value("LandUse"), "09 · Open space or recreation")
  assert.equal(await value("LotArea"), "253,919 ft²")
  assert.equal(await value("BuiltFAR"), "0.00")
  assert.equal(await page.locator("#sections details[open] dd").count(), 13)
  assert.equal(await page.locator("#sections details:not([open])").count(), 5)
  await page.getByText("Buildings & units").click()
  assert.equal(await value("NumFloors"), "1")
  await page.mouse.move(...await parcelPoint(page, museum))
  assert.equal(await bbl.innerText(), "1011000001")
  await page.mouse.click(...await parcelPoint(page, museum))
  assert.equal(await bbl.innerText(), "1011300001")
  assert.equal(await value("NumFloors"), "7")
  assert.equal(await value("BuiltFAR"), "1.84")
  await page.locator("header summary", { hasText: "Land use" }).click()
  await page.keyboard.press("Escape")
  assert.ok(await page.locator("#inspection").isVisible())
  await page.keyboard.press("Escape")
  assert.ok(await page.locator("#inspection").isHidden())
  await page.mouse.click(...await parcelPoint(page, park))
  assert.ok(await page.locator("#inspection").isVisible())
  await page.mouse.click(430, 515)
  assert.ok(await page.locator("#inspection").isHidden())
})

test("config controls disclosure, labels and hidden fields", async t => {
  const page = await openPage(t)
  await page.route("**/config.json", route => route.fulfill({ json: { sections: [
    { title: "Custom", open: false, fields: [
      { key: "LotArea", label: "Custom area" },
      { key: "OwnerName", label: "Owner", hidden: true },
    ] },
  ] } }))
  await page.goto(url)
  await page.getByText("7,792 parcels").waitFor()
  await page.mouse.click(...await parcelPoint(page, park))
  await page.getByText("Custom", { exact: true }).waitFor()
  assert.ok(await page.getByText("Custom area").isHidden())
  await page.getByText("Custom", { exact: true }).click()
  assert.ok(await page.getByText("Custom area").isVisible())
  assert.equal(await page.locator("#sections dd").count(), 1)
})

test("scroll for attributes, change color, then restore uniform fill without losing inspection", async t => {
  const page = await openPage(t)
  await page.setViewportSize({ width: 1024, height: 700 })
  await page.goto(url)
  await page.getByText("7,792 parcels").waitFor()
  const active = page.locator(".color-active summary")
  const menu = page.locator("#attributes details[open]")
  assert.equal(await active.innerText(), "Land use")
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 1024)
  await page.mouse.click(...await parcelPoint(page, park))
  await page.getByText("601 WEST 52 STREET").waitFor()
  await page.getByRole("button", {name:"Next attributes"}).click()
  assert.ok(await page.locator("#attributes").evaluate(el => el.scrollLeft > 0))
  await page.locator("#attributes summary", { hasText: "Historic district" }).click()
  assert.match(await menu.innerText(), /3,385/)
  await page.waitForFunction(() => document.querySelector("#attributes details[open] .legend")?.style.left)
  const box = await menu.locator(".legend").boundingBox()
  assert.ok(box.x >= 0 && box.x + box.width <= 1024)
  await menu.getByRole("switch").click()
  assert.equal(await active.innerText(), "Historic district")
  await menu.locator(".reset-color").click()
  assert.equal(await active.count(), 0)
  assert.deepEqual(await page.evaluate(() => [
    mapProbe.getPaintProperty("parcels", "fill-color"),
    mapProbe.getPaintProperty("parcels", "fill-opacity"),
  ]), ["#9492db", 0.8])
  assert.equal(await page.locator("#bbl").innerText(), "1011000001")
  assert.equal(await page.locator(".filter-icon:visible").count(), 0)
  await page.locator('[data-key="BuiltFAR"] summary').click()
  assert.equal(await menu.locator(".legend-row").count(), 5)
  await menu.getByRole("switch").click()
  assert.equal(await active.innerText(), "Built FAR")
  await page.locator("#attributes summary", { hasText: "Year built" }).click()
  assert.ok(await menu.locator(".gradient").isVisible())
  assert.match(await menu.innerText(), /247/)
})

async function checkFunnel(icon) {
  assert.ok(await icon.isVisible())
  const style = await icon.locator("path").evaluate(path => {
    const { fill, stroke, strokeWidth } = getComputedStyle(path)
    return { fill, stroke, strokeWidth }
  })
  assert.deepEqual(style, { fill: "rgb(255, 120, 71)", stroke: "rgb(19, 21, 24)", strokeWidth: "1.7px" })
}

test("live filters combine choices and ranges, update counts and preserve inspection", async t => {
  const page = await openPage(t)
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(url)
  await page.getByText("7,792 parcels").waitFor()
  const open = key => page.locator('[data-key="' + key + '"] summary').click()
  const menu = page.locator("#attributes details[open]")
  const check = name => menu.getByRole("checkbox", { name, exact: true }).check()
  const count = () => page.locator("#count").innerText()
  await open("LandUse")
  await check("Commercial")
  await check("Mixed use")
  assert.equal(await count(), "2,390 of 7,792 parcels")
  await checkFunnel(page.locator(".color-active.filter-active .filter-icon"))
  await open("BuiltFAR")
  await menu.getByLabel("Max", { exact: true }).fill("4")
  assert.equal(await count(), "1,092 of 7,792 parcels")
  await open("LandUse")
  const text = await menu.innerText()
  for (const n of ["837", "255", "3,404"]) assert.ok(text.includes(n))
  await menu.locator(".clear-filter").click()
  assert.ok(await page.locator(".color-active .filter-icon").isHidden())
  assert.equal(await count(), "5,103 of 7,792 parcels")
  await open("BuiltFAR")
  assert.ok(await menu.getByLabel("Include missing values").isHidden())
  await menu.getByLabel("Min", { exact: true }).fill("2")
  await page.keyboard.press("Escape")
  await page.mouse.click(...await parcelPoint(page, park))
  await page.getByText("601 WEST 52 STREET").waitFor()
  await page.locator("#clear-all").click()
  assert.equal(await count(), "7,792 parcels")
  assert.equal(await page.locator(".filter-active").count(), 0)
  assert.equal(await page.locator("#bbl").innerText(), "1011000001")
  assert.equal(await page.locator(".color-active summary").innerText(), "Land use")
})

test("search secondary districts, filter-only attributes and adjust a range", async t => {
  const page = await openPage(t)
  await page.setViewportSize({ width: 1024, height: 700 })
  await page.goto(url)
  await page.getByText("7,792 parcels").waitFor()
  const menu = page.locator("#attributes details[open]")
  const open = key => page.locator('[data-key="' + key + '"] summary').click()
  for (const [key, label, expected] of [
    ["ZoneDist1", "C6-2", 152], ["ZoneDist1", "R8", 1553], ["SPDist1", "HY", 338],
    ["OwnerType", "Missing", 7028], ["SplitZone", "Y · Yes", 616], ["HistDist", "Yes", 3385],
    ["Landmark", "No", 7673],
  ]) {
    await open(key)
    if (await menu.locator("input[type=search]").count()) {
      await menu.getByRole("searchbox").fill(label.toLowerCase())
    }
    await menu.getByRole("checkbox", { name: label, exact: true }).check()
    assert.equal(await page.locator("#count").innerText(), expected.toLocaleString("en-US") + " of 7,792 parcels")
    assert.ok(await menu.locator(".clear-filter").isVisible())
    await page.locator("#clear-all").click()
  }
  await open("YearBuilt")
  assert.equal(await menu.locator(".histogram i").count(), 32)
  await menu.getByRole("slider", { name: "Lower bound" }).press("ArrowRight")
  assert.equal(await menu.getByLabel("Min", { exact: true }).inputValue(), "1825")
  await menu.getByRole("slider", { name: "Upper bound" }).press("ArrowLeft")
  assert.equal(await menu.getByLabel("Max", { exact: true }).inputValue(), "2024")
  const opacity = () => page.evaluate(() => mapProbe.getPaintProperty("parcels", "fill-opacity"))
  const valid = await opacity()
  assert.equal(await page.locator("#count").innerText(), "7,538 of 7,792 parcels")
  await menu.getByLabel("Min", { exact: true }).fill("2025")
  assert.ok(await menu.locator(".range-error").isVisible())
  assert.equal(await page.locator("#count").innerText(), "7,538 of 7,792 parcels")
  assert.deepEqual(await opacity(), valid)
  await menu.locator(".clear-filter").click()
  assert.equal(await page.locator("#count").innerText(), "7,792 parcels")
})

test("a first slider drag keeps the menu under the pointer on a laptop", async t => {
  const page = await openPage(t)
  await page.setViewportSize({ width: 1024, height: 700 })
  await page.goto(url)
  await page.getByText("7,792 parcels").waitFor()
  const menu = page.locator('[data-key="YearBuilt"]')
  await menu.locator("summary").click()
  await page.waitForFunction(() => document.querySelector("#attributes details[open] .legend")?.style.left)
  const slider = menu.locator(".slider")
  const { x, y, width } = await slider.boundingBox()
  await page.mouse.move(x + width - 8, y + 10)
  await page.mouse.down()
  await page.mouse.move(x + width * .75, y + 10, { steps: 5 })
  assert.equal((await slider.boundingBox()).x, x)
  await page.mouse.up()
  const year = Number(await menu.getByLabel("Max", { exact: true }).inputValue())
  assert.ok(year > 1960 && year < 1980)
})

test("Shift-click toggles a parcel and the panel follows the selection size", async t => {
  const page = await openPage(t)
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(url)
  await page.getByText("7,792 parcels").waitFor()
  await page.mouse.click(...await parcelPoint(page, park))
  await page.keyboard.down("Shift")
  await page.mouse.click(...await parcelPoint(page, museum))
  assert.equal(await page.locator("#selected-count").innerText(), "2 parcels selected")
  assert.ok(await page.locator("#inspection").isHidden())
  await page.mouse.click(...await parcelPoint(page, park))
  assert.ok(await page.locator("#inspection").isVisible())
  assert.equal(await page.locator("#bbl").innerText(), "1011300001")
  await page.mouse.click(...await parcelPoint(page, park))
  await page.keyboard.up("Shift")
  await page.locator("#clear-selection").click()
  assert.ok(await page.locator("#empty").isVisible())
})

test("drawing cancels safely, replaces or adds only matches, and returns to navigation", async t => {
  const page = await openPage(t)
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(url)
  await page.getByText("7,792 parcels").waitFor()
  const area = page.locator("#select-area")
  const count = () => page.locator("#selected-count").innerText()
  await page.mouse.click(...await parcelPoint(page, park))
  await area.click()
  await area.click()
  assert.ok(await page.locator("#drawing").isHidden())
  for (const corners of [2, 3]) {
    await area.click()
    await page.mouse.click(600, 300)
    if (corners === 3) await page.mouse.click(700, 300)
    await page.mouse.dblclick(800, 300)
    assert.ok(await page.locator("#drawing").isVisible())
    assert.equal(await page.locator("#drawing circle").count(), corners)
    assert.match(await page.locator("#drawing p").innerText(), /at least three corners/i)
    assert.ok(await page.getByText("601 WEST 52 STREET").isVisible())
    await page.keyboard.press("Escape")
    assert.ok(await page.locator("#drawing").isHidden())
    assert.ok(await page.getByText("601 WEST 52 STREET").isVisible())
  }

  await page.locator('[data-key="LandUse"] summary').click()
  await page.getByRole("checkbox", { name: "Commercial", exact: true }).check()
  await page.keyboard.press("Escape")
  async function encloseAll(shiftAt) {
    await area.click({ modifiers: shiftAt === "activation" ? ["Shift"] : [] })
    if (shiftAt === "start") await page.keyboard.down("Shift")
    await page.mouse.click(360, 160)
    if (shiftAt === "start") await page.keyboard.up("Shift")
    await page.mouse.click(1230, 160)
    await page.mouse.click(1090, 755)
    if (shiftAt === "finish") await page.keyboard.down("Shift")
    await page.mouse.dblclick(370, 755)
    if (shiftAt === "finish") await page.keyboard.up("Shift")
    assert.equal(await area.getAttribute("aria-pressed"), "false")
  }
  for (const phase of ["activation", "start", "finish"]) {
    await page.mouse.click(...await parcelPoint(page, park))
    assert.ok(await page.getByText("601 WEST 52 STREET").isVisible())
    await encloseAll(phase)
    assert.equal(await count(), "584 parcels selected", phase)
  }
  await encloseAll()
  assert.equal(await count(), "583 parcels selected")
  await page.locator("#clear-all").click()
  assert.equal(await count(), "583 parcels selected")
  await encloseAll()
  assert.equal(await count(), "7,792 parcels selected")
  await page.mouse.click(430, 515)
  assert.ok(await page.locator("#empty").isVisible())
})

async function mapOutlines(page) {
  await page.waitForFunction(() => mapProbe.isSourceLoaded("selection") && mapProbe.isSourceLoaded("lots"))
  return page.evaluate(() => [...new Set(mapProbe.queryRenderedFeatures({ layers: ["selection"] })
    .map(f => f.properties.BBL))].sort())
}

test("recolor, filter to zero and reset with a dimmed parcel in the selection", async t => {
  const page = await openPage(t)
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(url)
  await page.getByText("7,792 parcels").waitFor()
  const parkBBL = "1011000001"
  await page.mouse.click(...await parcelPoint(page, park))
  await page.locator('[data-key="LandUse"] summary').click()
  await page.getByRole("checkbox", { name: "Commercial", exact: true }).check()
  const far = page.locator('[data-key="BuiltFAR"]')
  await far.locator("summary").click()
  const max = far.getByLabel("Max", { exact: true })
  await max.fill("4")
  await far.getByRole("switch").click()
  await page.keyboard.press("Escape")
  assert.equal(await page.locator("#count").innerText(), "255 of 7,792 parcels")
  assert.deepEqual(await mapOutlines(page), [parkBBL])
  const opacity = await page.evaluate(() => mapProbe.getPaintProperty("parcels", "fill-opacity"))
  assert.equal(opacity[2].length, 255)
  assert.ok(!opacity[2].includes(parkBBL))
  assert.equal(opacity.at(-1), 0.15)

  await page.keyboard.down("Shift")
  await page.mouse.click(...await parcelPoint(page, museum))
  await page.keyboard.up("Shift")
  const pair = [parkBBL, "1011300001"]
  assert.deepEqual(await mapOutlines(page), pair)
  await far.locator("summary").click()
  await max.fill("-1")
  assert.equal(await page.locator("#count").innerText(), "0 of 7,792 parcels")
  assert.equal(await page.evaluate(() => mapProbe.getPaintProperty("parcels", "fill-opacity")), 0.15)
  assert.deepEqual(await mapOutlines(page), pair)
  await page.locator("#clear-all").click()
  assert.equal(await page.locator("#count").innerText(), "7,792 parcels")
  assert.equal(await page.locator(".color-active summary").innerText(), "Built FAR")
  assert.deepEqual(await mapOutlines(page), pair)
  await page.keyboard.press("Escape")
  assert.deepEqual(await mapOutlines(page), [])
})

test("zoning pilot keeps full layout, shading, filters and selection across views", async t => {
  const page = await openPage(t)
  await page.goto(url)
  await page.click("#tree-view")
  const root = page.locator('[data-district="R8"]')
  await root.waitFor()
  assert.equal(await page.locator("#tree > .branch").count(), 43)
  assert.equal(await page.locator("#tree [data-bbl]").evaluateAll(cells =>
    new Set(cells.map(c => c.dataset.bbl)).size), 7792)
  assert.deepEqual(await root.locator(".lots").evaluateAll(rows => rows.map(row =>
    row.children.length)), [276,188,51,539,40,69,279,18,1,2])
  const lot = page.locator('[data-bbl="1010770001"]')
  await page.selectOption("#district", "R8A")
  await lot.click()
  assert.equal(await page.locator("#bbl").innerText(), "1010770001")
  const before = await lot.boundingBox()
  await page.locator('[data-key="ZoneDist1"] summary').click()
  const menu = page.locator("#attributes details[open]")
  await menu.getByRole("searchbox").fill("r8")
  await menu.getByRole("checkbox", { name: "R8", exact: true }).check()
  await menu.locator(".color-toggle").click()
  await page.keyboard.press("Escape")
  assert.equal(await page.locator(".lots span:not(.dim)").count(), 1553)
  assert.ok(await lot.evaluate(el => el.matches(".split.selected:not(.dim)")))
  assert.deepEqual(await lot.boundingBox(), before)
  assert.equal(await root.locator("h2 .tree-count").first().innerText(), "1,463 / 1,463")
  await page.click("#map-view")
  assert.equal(await page.locator("#bbl").innerText(), "1010770001")
  assert.equal(await page.locator("#count").innerText(), "1,553 of 7,792 parcels")
  await page.click("#tree-view")
  assert.ok(await lot.evaluate(el => el.classList.contains("selected")))
})

test("tree polygon uses visible centers after scrolling on a laptop", async t => {
  const page = await openPage(t)
  await page.setViewportSize({ width: 1024, height: 700 })
  await page.goto(url)
  await page.click("#tree-view")
  await page.selectOption("#district", "R8 › Clinton › Commercial overlay")
  const lot = page.locator('[data-bbl="1010410002"]')
  await lot.scrollIntoViewIfNeeded()
  const {x,y,width,height} = await lot.boundingBox()
  await page.click("#select-area")
  await page.mouse.click(x,y)
  await page.mouse.click(x+width,y)
  await page.mouse.click(x+width,y+height)
  await page.mouse.dblclick(x,y+height)
  assert.equal(await page.locator("#bbl").innerText(), "1010410002")
  await page.click("#map-view")
  assert.equal(await page.locator("#bbl").innerText(), "1010410002")
})

test("overview follows scroll, filters, selection, drag and tree zoom", async t => {
  const page = await openPage(t)
  await page.goto(url)
  await page.click("#tree-view")
  const tree = page.locator("#tree")
  const first = tree.locator(".lots span").first()
  await first.click()
  const base = await first.boundingBox()
  assert.equal(base.height, 10)
  assert.equal(await first.evaluate(el => getComputedStyle(el).borderRadius), "0px")
  assert.equal(await page.locator(".selections b").innerText(), "1")
  assert.equal(await page.locator(".matches b").innerText(), "7,792")
  await page.locator('[data-key="LandUse"] summary').click()
  await page.getByRole("checkbox", { name: "Commercial", exact: true }).check()
  await page.keyboard.press("Escape")
  assert.equal(await page.locator(".matches b").innerText(), "583")
  assert.equal(await page.locator(".selections b").innerText(), "1")
  assert.equal((await page.locator("#overview").boundingBox()).width, 200)
  await page.waitForFunction(() => {
    const canvas = document.querySelector("#context canvas")
    const pixels = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data
    const grays = new Set()
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i+3] === 255 && pixels[i] === pixels[i+1] && pixels[i] === pixels[i+2]) grays.add(pixels[i])
    }
    return [230, 128, 0].every(gray => grays.has(gray))
  })
  const track = await page.locator("#context").boundingBox()
  const frame = page.locator("#window")
  const start = await frame.boundingBox()
  await page.mouse.move(track.x + 30, start.y + start.height/2)
  await page.mouse.down()
  await page.mouse.move(track.x + 30, track.y + track.height/2, {steps: 5})
  await page.mouse.up()
  await page.waitForFunction(() => document.querySelector("#window").offsetTop > 100)
  assert.ok(await tree.evaluate(el => el.scrollTop > 1000))
  await page.click('[aria-label="Zoom in tree"]')
  assert.equal((await first.boundingBox()).height, 12.5)
  await page.click('[aria-label="Reset tree zoom"]')
  await page.locator("#context").click({position:{x:10,y:1}})
  await page.waitForFunction(() => document.querySelector("#tree").scrollTop === 0)
  assert.equal((await first.boundingBox()).height, 10)
  await page.click("#map-view")
  assert.ok(await page.locator("#overview").isHidden())
})

test("residential batch assigns every BBL exactly once and exposes all sourced branches", async t => {
  const page = await openPage(t)
  await page.goto(url)
  await page.click("#tree-view")
  await page.locator("#tree").waitFor()
  const stats = await page.locator("#tree").evaluate(panel => {
    const roots = [...panel.children].filter(el => el.dataset.district.startsWith("R"))
    const rows = roots.flatMap(el => [...el.querySelectorAll(".tree-row")])
    const ids = rows.flatMap(row => [...row.querySelectorAll("[data-bbl]")].map(el => el.dataset.bbl))
    return {
      roots: roots.length, rows: rows.length, total: ids.length, unique: new Set(ids).size,
      sourced: rows.every(row => row.querySelector(".tree-info p") && row.querySelector("a[href^='https://zr.planning.nyc.gov/']")),
    }
  })
  assert.deepEqual(stats, {roots:9, rows:30, total:5576, unique:5576, sourced:true})
  await page.setViewportSize({ width: 1024, height: 700 })
  await page.selectOption("#district", "R8B › Commercial overlay")
  await page.locator('[data-bbl="1007700035"]').click()
  assert.equal(await page.locator("#bbl").innerText(), "1007700035")
  assert.ok(await page.locator("#tree").evaluate(el => el.scrollWidth === el.clientWidth))
})

test("commercial district rows and nested paths remain accessible in the full tree", async t => {
  const page = await openPage(t)
  await page.setViewportSize({ width: 1024, height: 700 })
  await page.goto(url)
  await page.click("#tree-view")
  const tree = page.locator("#tree")
  await tree.waitFor()
  const commercial = tree.locator('[data-district^="C"]')
  assert.equal(await commercial.count(), 25)
  assert.equal(await commercial.locator("[data-bbl]").count(), 1875)
  assert.equal(await commercial.locator(".tree-info:not(:has(a))").count(), 0)
  const options = await page.locator("#district option").evaluateAll(nodes => nodes.map(n => n.value))
  assert.equal(new Set(options).size, options.length)
  for (const [code, bbl] of [["C1-6A","1007200047"], ["C2-6A","1007410002"], ["C6-4","1010337501"]]) {
    await page.selectOption("#district", code)
    await tree.locator('[data-district="' + code + '"] [data-bbl="' + bbl + '"]').click()
    assert.equal(await page.locator("#bbl").innerText(), bbl)
  }
  assert.ok(await tree.evaluate(el => el.scrollWidth === el.clientWidth))
})

test("paired districts stay distinct from manufacturing and split PARK lots remain selectable", async t => {
  const page = await openPage(t)
  await page.setViewportSize({ width: 1024, height: 700 })
  await page.goto(url)
  await page.click("#tree-view")
  const tree = page.locator("#tree")
  await tree.waitFor()
  assert.equal(await tree.locator('[data-district="M1-9A"] [data-bbl]').count(), 0)
  assert.equal(await tree.locator('[data-district="M1-9A/R12"] [data-bbl]').count(), 15)
  assert.equal(await tree.locator('[data-district="PARK"] .split').count(), 6)
  for (const [code, bbl] of [["M1-9A/R12","1007590037"], ["M2-3","1011030023"], ["PARK","1018970019"]]) {
    await page.selectOption("#district", code)
    await tree.locator('[data-district="' + code + '"] [data-bbl="' + bbl + '"]').click()
    assert.equal(await page.locator("#bbl").innerText(), bbl)
  }
  assert.ok(await tree.evaluate(el => el.scrollWidth === el.clientWidth))
})

test("full tree wraps in BBL order and keeps unknown and extreme areas selectable", async t => {
  const page = await openPage(t)
  await page.goto(url)
  await page.click("#tree-view")
  const tree = page.locator("#tree")
  await tree.waitFor()
  for (const viewport of [{width:1440, height:1024}, {width:1024, height:700}]) {
    await page.setViewportSize(viewport)
    const result = await tree.evaluate(panel => {
      const missing = []
      let count = 0, wrapped = 0
      for (const strip of panel.querySelectorAll(".lots")) {
        const bounds = strip.getBoundingClientRect()
        let last, previous = ""
        for (const cell of strip.children) {
          const id = cell.dataset.bbl
          const box = cell.getBoundingClientRect()
          if (id <= previous || box.height !== 10 || box.width < 6 || box.width > 66 ||
              box.left < bounds.left || box.right > bounds.right || cell.getClientRects().length !== 1)
            throw Error("Invalid order or rectangle for " + id)
          if (last && box.top !== last.top) {
            if (box.top < last.bottom || box.left !== bounds.left) throw Error("Invalid wrap at " + id)
            if (strip.closest('[data-district="R8"]')) wrapped++
          } else if (last && box.left < last.right) throw Error("Overlap at " + id)
          if (cell.title.includes("Area unknown")) missing.push(id)
          last = box
          previous = id
          count++
        }
      }
      return { count, wrapped, missing, overflow:panel.scrollWidth - panel.clientWidth }
    })
    assert.equal(result.count, 7792)
    assert.equal(result.overflow, 0)
    assert.ok(result.wrapped > 0)
    assert.equal(result.missing.length, 0)
    for (const id of [...result.missing, "1011000001"]) {
      const parcel = tree.locator('[data-bbl="' + id + '"]')
      assert.equal((await parcel.boundingBox()).width, id === "1011000001" ? 66 : 6)
      await parcel.click()
      assert.equal(await page.locator("#bbl").innerText(), id)
    }
  }
})

async function districtFilter(page, key, code) {
  const menu = page.locator('[data-key="' + key + '"]')
  await menu.locator("summary").click()
  await menu.getByRole("searchbox").fill(code)
  await menu.getByRole("checkbox", { name: code, exact: true }).check()
  await page.keyboard.press("Escape")
}

test("Clinton and R8 filters preserve every row and reconcile tree and map matches", async t => {
  const page = await openPage(t)
  await page.goto(url)
  await page.click("#tree-view")
  const tree = page.locator("#tree")
  await tree.waitFor()
  const positions = () => tree.evaluate(panel => [...panel.querySelectorAll(".lots")].map(strip => {
    const box = strip.getBoundingClientRect()
    return [box.left, box.top + panel.scrollTop, box.width, box.height]
  }))
  for (const viewport of [{width:1024,height:700}, {width:1440,height:1024}]) {
    await page.setViewportSize(viewport)
    await page.selectOption("#district", "R8")
    const before = await positions()
    for (const [key, code] of [["SPDist1","CL"], ["ZoneDist1","R8"]]) {
      await districtFilter(page, key, code)
      assert.deepEqual(await positions(), before)
      const matches = await tree.locator(".lots span:not(.dim)").evaluateAll(nodes => nodes.map(n => n.dataset.bbl).sort())
      const opacity = await page.evaluate(() => mapProbe.getPaintProperty("parcels", "fill-opacity"))
      assert.deepEqual(opacity.slice(3), [1, 0.15])
      assert.deepEqual(opacity[2].sort(), matches)
      const counts = await tree.locator('[data-district="R8"] h2 .tree-count').allTextContents()
      if (code === "CL") {
        assert.deepEqual(counts.slice(0,4), ["927 / 1,463","0 / 51","927 / 927","348 / 348"])
      } else {
        assert.equal(counts[0], "1,463 / 1,463")
        assert.equal(matches.length, 1553)
        assert.equal(await tree.locator('[data-district="R8A"] .split:not(.dim)[data-bbl="1010770001"]').count(), 1)
      }
      await page.click("#clear-all")
      assert.deepEqual(await positions(), before)
    }
  }
})

const treeSelection = page => page.locator("#tree .selected").evaluateAll(nodes => nodes.map(n => n.dataset.bbl).sort())

test("cross-view sidebar and outlines retain dimmed selections, secondary matches and coloring", async t => {
  const page = await openPage(t)
  await page.goto(url)
  await page.getByText("7,792 parcels").waitFor()
  await districtFilter(page, "ZoneDist1", "R8")
  await page.mouse.click(...await parcelPoint(page, park))
  const parkId = "1011000001", splitId = "1010770001"
  const pair = [splitId, parkId]
  const cell = id => page.locator('[data-bbl="' + id + '"]')
  await page.click("#tree-view")
  await page.selectOption("#district", "PARK")
  assert.deepEqual(await treeSelection(page), [parkId])
  assert.ok(await cell(parkId).evaluate(el => el.matches(".dim.selected") && getComputedStyle(el).outlineStyle === "solid"))
  assert.equal(await page.locator("#bbl").innerText(), parkId)
  await page.selectOption("#district", "M1-9A/R12")
  const paired = cell("1007590037")
  await paired.hover()
  assert.equal(await page.locator("#bbl").innerText(), parkId)
  assert.ok(await paired.evaluate(el => el.matches(".dim.split") && getComputedStyle(el).outlineStyle === "solid"))
  await paired.click()
  assert.equal(await page.locator('#inspection [data-field="ZoneDist1"]').innerText(), "M1-9A/R12, C6-4M")
  await cell(parkId).click()
  await page.selectOption("#district", "R8A")
  const split = cell(splitId)
  const fill = () => split.evaluate(el => getComputedStyle(el).backgroundColor)
  const initial = await fill()
  await split.click({modifiers:["Shift"]})
  assert.equal(await page.locator("#selected-count").innerText(), "2 parcels selected")
  await page.click('[data-key="BuiltFAR"] summary')
  await page.locator('[data-key="BuiltFAR"]').getByRole("switch").click()
  await page.keyboard.press("Escape")
  const color = await fill()
  assert.notEqual(color, initial)
  const paint = () => page.evaluate(() => mapProbe.getPaintProperty("parcels", "fill-color"))
  const expression = await paint()
  for (const view of ["map","tree","map"]) {
    await page.click("#" + view + "-view")
    assert.equal(await page.locator("#count").innerText(), "1,553 of 7,792 parcels")
    assert.equal(await page.locator("#selected-count").innerText(), "2 parcels selected")
    assert.equal(await page.locator(".color-active summary").innerText(), "Built FAR")
    assert.deepEqual(await paint(), expression)
    if (view === "map") assert.deepEqual(await mapOutlines(page), pair)
    else {
      assert.deepEqual(await treeSelection(page), pair)
      assert.equal(await fill(), color)
      assert.ok(await split.evaluate(el => el.matches(".split.selected:not(.dim)")))
    }
  }
  await page.click("#clear-all")
  assert.deepEqual(await mapOutlines(page), pair)
  await page.click("#tree-view")
  assert.equal(await page.locator(".lots .dim").count(), 0)
  assert.equal(await fill(), color)
  await cell(parkId).click({modifiers:["Shift"]})
  assert.equal(await page.locator("#address").innerText(), "666 11 AVENUE")
  await cell(parkId).click({modifiers:["Shift"]})
  await page.click("#clear-selection")
  assert.deepEqual(await treeSelection(page), [])
  assert.ok(await page.locator("#empty").isVisible())
  await page.click("#map-view")
  assert.deepEqual(await mapOutlines(page), [])
})

test("tree selection clears on empty space or Escape outside menus", async t => {
  const page = await openPage(t)
  await page.goto(url)
  await page.click("#tree-view")
  await page.selectOption("#district", "R8")
  const parcel = page.locator('[data-bbl="1007230015"]')
  await parcel.click()
  await page.click('[data-key="LandUse"] summary')
  await page.keyboard.press("Escape")
  assert.equal(await page.locator("#bbl").innerText(), "1007230015")
  await page.keyboard.press("Escape")
  assert.ok(await page.locator("#empty").isVisible())
  await parcel.click()
  await page.locator("#tree").click({position:{x:5,y:100}})
  assert.ok(await page.locator("#empty").isVisible())
})

test("tree polygon includes boundary centers, skips dimmed lots and supports every Shift timing", async t => {
  const page = await openPage(t)
  // Choose a viewport where the tested R8 center lands on an integer mouse coordinate.
  await page.setViewportSize({width:1348, height:900})
  await page.goto(url)
  await page.click("#tree-view")
  const far = page.locator('[data-key="BuiltFAR"]')
  await far.locator("summary").click()
  await far.getByLabel("Max", {exact:true}).fill("6")
  await far.getByRole("switch").click()
  await page.keyboard.press("Escape")
  await page.selectOption("#district", "R8")
  const row = page.locator('[data-district="R8"] .lots').first()
  const dim = row.locator('[data-bbl="1007230015"]')
  assert.ok(await dim.evaluate(el => el.matches(".dim")))
  const first = await row.locator("span").first().boundingBox()
  const edge = await row.locator('[data-bbl="1007240010"]').boundingBox()
  const left = first.x - 2, right = edge.x + edge.width/2
  assert.ok(Number.isInteger(right), String(right))
  const top = Math.floor(first.y), bottom = Math.ceil(first.y + first.height)
  const area = page.locator("#select-area")
  const hits = ["1007177506","1007240010"]
  for (const phase of ["replace","activation","first","finish"]) {
    await dim.click()
    await area.click({modifiers:phase === "activation" ? ["Shift"] : []})
    if (phase === "first") await page.keyboard.down("Shift")
    await page.mouse.click(left,top)
    if (phase === "first") await page.keyboard.up("Shift")
    await page.mouse.click(right,top)
    await page.mouse.click(right,bottom)
    if (phase === "finish") await page.keyboard.down("Shift")
    await page.mouse.dblclick(left,bottom)
    if (phase === "finish") await page.keyboard.up("Shift")
    assert.equal(await area.getAttribute("aria-pressed"), "false")
    assert.deepEqual(await treeSelection(page), phase === "replace" ? hits : [...hits,"1007230015"].sort(), phase)
  }
  const selected = await treeSelection(page)
  for (const cancel of ["Escape","toggle","switch"]) {
    await area.click()
    await page.mouse.click(left,top)
    await page.mouse.click(right,top)
    if (cancel === "Escape") await page.keyboard.press("Escape")
    if (cancel === "toggle") await area.click()
    if (cancel === "switch") {
      await page.click("#map-view")
      assert.deepEqual(await mapOutlines(page), selected)
      await page.click("#tree-view")
    }
    assert.equal(await area.getAttribute("aria-pressed"), "false")
    assert.equal(await page.locator("#drawing circle").count(), 0)
    assert.deepEqual(await treeSelection(page), selected)
    await page.selectOption("#district", "R8A")
    await page.selectOption("#district", "R8")
  }
  assert.equal(await page.locator(".color-active summary").innerText(), "Built FAR")
  assert.equal(await far.getByLabel("Max", {exact:true}).inputValue(), "6")

  await page.click("#clear-all")
  await districtFilter(page, "ZoneDist1", "R8")
  await page.selectOption("#district", "R8A")
  const split = page.locator('[data-district="R8A"] [data-bbl="1010770001"]')
  await split.scrollIntoViewIfNeeded()
  const {x,y,width,height} = await split.boundingBox()
  await area.click()
  await page.mouse.click(x,y)
  await page.mouse.click(x+width,y)
  await page.mouse.click(x+width,y+height)
  await page.mouse.dblclick(x,y+height)
  assert.deepEqual(await treeSelection(page), ["1010770001"])
  await page.click("#map-view")
  assert.deepEqual(await mapOutlines(page), ["1010770001"])
  assert.equal(await page.locator("#count").innerText(), "1,553 of 7,792 parcels")
  assert.equal(await page.locator(".color-active summary").innerText(), "Built FAR")
  await page.click("#tree-view")
  assert.ok(await split.evaluate(el => el.matches(".split.selected:not(.dim)")))
  assert.equal(await page.locator("#address").innerText(), "666 11 AVENUE")
})

test("tree polygon cannot pick centers scrolled behind the toolbar", async t => {
  const page = await openPage(t)
  await page.goto(url)
  await page.click("#tree-view")
  await page.selectOption("#district", "R8")
  const tree = page.locator("#tree")
  const lot = tree.locator('[data-bbl="1007230015"]')
  const {y} = await tree.boundingBox()
  const box = await lot.boundingBox()
  await tree.evaluate((el, dy) => { el.scrollTop += dy }, box.y - y + 14)
  await page.click("#select-area")
  const {x, width} = await lot.boundingBox()
  await page.mouse.click(x, y-18)
  await page.mouse.click(x+width, y-18)
  await page.mouse.click(x+width, y+10)
  await page.mouse.dblclick(x, y+10)
  assert.ok(!(await treeSelection(page)).includes("1007230015"))
  assert.ok((await treeSelection(page)).length > 0)
})

test("classic scrollbar gutter stays fixed when drawing starts and stops", async t => {
  const chrome = await chromium.launch({
    channel:"chrome", args:["--enable-unsafe-swiftshader"], ignoreDefaultArgs:["--hide-scrollbars"],
  })
  t.after(() => chrome.close())
  const page = await chrome.newPage({storageState, viewport:{width:1440, height:1024}})
  await page.route(/^https:/, route => route.fulfill({status:503}))
  await page.goto(url)
  await page.addStyleTag({content:"#tree::-webkit-scrollbar { width: 15px }"})
  await page.click("#tree-view")
  await page.selectOption("#district", "R8")
  const layout = () => page.locator("#tree").evaluate(panel => {
    const box = panel.querySelector('[data-bbl="1007240010"]').getBoundingClientRect()
    return {gutter:panel.offsetWidth - panel.clientWidth, scroll:panel.scrollTop, x:box.x, y:box.y}
  })
  const before = await layout()
  assert.equal(before.gutter, 15)
  await page.click("#select-area")
  assert.deepEqual(await layout(), before)
  await page.keyboard.press("Escape")
  assert.deepEqual(await layout(), before)
})

test("tree Shift-click across districts toggles parcels without highlighting prose", async t => {
  const page = await openPage(t)
  await page.goto(url)
  await page.click("#tree-view")
  await page.selectOption("#district", "R8")
  await page.locator('[data-bbl="1007230015"]').click()
  await page.locator('[data-bbl="1010770001"]').click({modifiers:["Shift"]})
  assert.deepEqual(await treeSelection(page), ["1007230015","1010770001"])
  assert.equal(await page.evaluate(() => getSelection().toString().length), 0)
})

test("tree resize cancels unfinished geometry and preserves selection", async t => {
  const page = await openPage(t)
  await page.goto(url)
  await page.click("#tree-view")
  await page.selectOption("#district", "R8")
  const lot = page.locator('[data-bbl="1007230015"]')
  await lot.click()
  const {x,y,width} = await lot.boundingBox()
  await page.click("#select-area")
  await page.mouse.click(x,y)
  await page.mouse.click(x+width,y)
  assert.equal(await page.locator("#drawing circle").count(), 2)
  await page.setViewportSize({width:1024,height:700})
  await page.locator("#drawing").waitFor({state:"hidden", timeout:2000})
  assert.equal(await page.locator("#drawing circle").count(), 0)
  assert.equal(await page.locator("#select-area").getAttribute("aria-pressed"), "false")
  assert.deepEqual(await treeSelection(page), ["1007230015"])
})

test("tree text remains copyable without clearing parcels and Escape clears with Jump to closed", async t => {
  const page = await openPage(t)
  await page.goto(url)
  await page.click("#tree-view")
  const picker = page.locator("#district")
  await picker.selectOption("R8")
  const row = page.locator('[data-district="R8"] > .tree-row')
  await row.locator('[data-bbl="1007230015"]').click()
  for (const selector of ["h2", "h3", ".row-label", "p"]) {
    await row.locator(selector).first().click()
    assert.deepEqual(await treeSelection(page), ["1007230015"], selector)
  }
  const {x,y} = await row.locator("p").first().boundingBox()
  await page.mouse.move(x + 1, y + 8)
  await page.mouse.down()
  await page.mouse.move(x + 110, y + 8, {steps:5})
  await page.mouse.up()
  assert.match(await page.evaluate(() => getSelection().toString()), /Standard/)
  assert.deepEqual(await treeSelection(page), ["1007230015"])
  const heading = await row.locator("h3").boundingBox()
  await page.mouse.move(heading.x + 1, heading.y + 8)
  await page.mouse.down()
  await page.mouse.move(x + 110, y + 8, {steps:5})
  await page.mouse.up()
  assert.match(await page.evaluate(() => getSelection().toString()), /residential[\s\S]*Standard/)
  assert.deepEqual(await treeSelection(page), ["1007230015"])
  await picker.focus()
  await page.keyboard.press("Escape")
  assert.deepEqual(await treeSelection(page), [])
  assert.ok(await page.locator("#empty").isVisible())
})

test("underbuilt values and street groups share filters, selection and color across views", async t => {
  const page = await openPage(t)
  await page.goto(url)
  await page.click("#tree-view")
  await page.selectOption("#district", "R8")
  const root = page.locator('[data-district="R8"] > .tree-row')
  await root.locator('[data-bbl="1007230015"]').click()
  const field = key => page.locator('[data-field="' + key + '"]').innerText()
  assert.equal(await field("wide_streets_status"), "None")
  assert.equal(await field("UnderFAR"), "-1.16")
  assert.equal(await field("UnderPct"), "-17.85%")
  const pct = page.locator('[data-key="UnderPct"]')
  await pct.locator("summary").click()
  await pct.getByRole("switch").click()
  assert.deepEqual(await root.locator(".street-label").evaluateAll(labels =>
    labels.map(label => label.firstChild.textContent)), [
    "Beyond 100 ft of a wide street", "Within 100ft of a wide street (full or partial)",
  ])
  for (const key of ["UnderFAR", "UnderPct"]) {
    const legend = page.locator('[data-key="' + key + '"] .legend-body')
    assert.equal(await legend.locator(".diverging-ticks + .gradient").count(), 1)
    assert.equal(await legend.locator(".legend-caption:not(.diverging-ticks)").count(), 0)
  }
  const bar = await pct.locator(".gradient").boundingBox()
  const midpoint = await pct.locator(".diverging-ticks").getByText("0", {exact:true}).boundingBox()
  assert.ok(midpoint.y + midpoint.height <= bar.y)
  assert.ok(Math.abs(midpoint.x + midpoint.width/2 - bar.x - bar.width/2) < 1)
  await pct.getByLabel("Max", {exact:true}).fill("0")
  assert.equal(await page.locator("#count").innerText(), "1,383 of 7,792 parcels")
  await pct.getByLabel("Include missing values").check()
  assert.equal(await page.locator("#count").innerText(), "1,422 of 7,792 parcels")
  await page.click("#clear-all")
  const street = page.locator('[data-key="wide_streets_status"]')
  await street.locator("summary").click()
  await street.getByRole("checkbox", {name:"Partial",exact:true}).check()
  assert.equal(await page.locator("#count").innerText(), "1,539 of 7,792 parcels")
  await street.getByRole("checkbox", {name:"Full",exact:true}).check()
  await page.keyboard.press("Escape")
  assert.deepEqual(await root.locator(".street-label .tree-count").allTextContents(), ["0 / 276","188 / 188"])
  assert.equal(await root.locator(".lots span:not(.dim)").count(),188)
  await page.click("#map-view")
  assert.equal(await page.locator("#count").innerText(), "3,436 of 7,792 parcels")
  assert.equal(await page.locator("#bbl").innerText(), "1007230015")
  assert.equal(await page.locator(".color-active summary").innerText(), "% Underbuilt")
})

if (process.env.WORKER_PREVIEW) {
  test("Soft Sites download is fresh while Sync preserves the filtered tree and map camera", async t => {
    const page = await openPage(t)
    await page.goto(url)
    await page.click("#tree-view")
    await page.selectOption("#district", "R8A")
    const lot = page.locator('[data-bbl="1010770001"]')
    await lot.click()
    await page.locator('[data-key="ZoneDist1"] summary').click()
    const menu = page.locator("#attributes details[open]")
    await menu.getByRole("searchbox").fill("r8")
    await menu.getByRole("checkbox", { name: "R8", exact: true }).check()
    await menu.locator(".color-toggle").click()
    await page.keyboard.press("Escape")
    await page.locator("header summary").getByText("Soft Sites").click()
    await page.getByText(/Synced at/).waitFor()
    const count = page.locator("#scenario-count")
    const previous = await count.innerText()
    assert.match(previous, /264 annotated lots.*1 unmatched/)
    const state = () => page.evaluate(() => [
      mapProbe.getCenter(), mapProbe.getZoom(), document.querySelector("#tree").scrollTop,
      document.querySelector("#bbl").innerText, document.querySelector("#count").innerText,
      document.querySelector(".color-active summary").innerText,
    ])
    const before = await state()
    const position = await lot.boundingBox()
    const name = "Preview " + Date.now()
    const result = await authenticatedFetch(url + "api/soft-sites", { method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "groups", bbls: [], create: { name } }) })
    assert.equal(result.status, 200)
    const [file] = await Promise.all([page.waitForEvent("download"), page.click("#download")])
    assert.equal(file.suggestedFilename(), "soft-sites.csv")
    const { readFile } = await import("node:fs/promises")
    assert.ok((await readFile(await file.path(), "utf8")).includes("group:" + name))
    assert.equal(await count.innerText(), previous)
    await page.route("**/api/soft-sites", route => route.fulfill({ status: 503 }), { times: 1 })
    await page.click("#sync")
    await page.getByText(/Previous data retained/).waitFor()
    assert.equal(await count.innerText(), previous)
    await page.click("#sync")
    await page.getByText(/Synced at/).waitFor()
    assert.notEqual(await count.innerText(), previous)
    assert.deepEqual(await state(), before)
    assert.deepEqual(await lot.boundingBox(), position)
  })
}

if (process.env.WORKER_PREVIEW) {
  test("a missing parcel rejoins its retained Soft Sites annotation on refresh", async t => {
    const page = await openPage(t)
    await page.route("**/parcels.geojson", async route => {
      const response = await route.fetch()
      const data = await response.json()
      data.features = data.features.filter(f => f.properties.BBL !== "1006700001")
      await route.fulfill({ response, json: data })
    }, { times: 1 })
    for (const missing of [2,1]) {
      const [response] = await Promise.all([page.waitForResponse(r => r.url().endsWith("/api/soft-sites")), page.goto(url)])
      assert.equal((await response.json()).lots["1006700001"]["group:CB4"], "Y")
      await page.locator("#scenario-title").click()
      await page.getByText(new RegExp(missing + " unmatched")).waitFor()
      await page.getByText(missing === 2 ? "7,791 parcels" : "7,792 parcels", { exact: true }).waitFor()
    }
  })
}

if (process.env.WORKER_PREVIEW) {
  test("private group filters combine with attributes and persist across map and tree", async t => {
    const page = await openPage(t)
    const writes = []
    page.on("request", req => { if (req.method() === "POST") writes.push(req.url()) })
    await page.goto(url)
    await page.getByText("7,792 parcels").waitFor()
    const open = () => page.click("#scenario-title")
    const group = name => page.locator("#group-options").getByRole("checkbox", { name, exact: true })
    const count = async n => assert.equal(await page.locator("#count").innerText(), n + " of 7,792 parcels")
    const toggle = page.getByRole("radiogroup", { name: "Filter lots that belong to:" })
    const mode = name => toggle.getByText(name, { exact: true }).click()
    const funnel = page.locator("header > details summary .filter-icon")
    await open()
    const any = toggle.getByRole("radio", { name: "Any of" })
    assert.ok(await any.isChecked())
    const heading = await page.getByText("Groups", { exact: true }).boundingBox()
    const prompt = await page.locator("#match-label").boundingBox()
    const segments = await toggle.boundingBox()
    assert.ok(heading.y + heading.height <= prompt.y && prompt.y + prompt.height <= segments.y)
    const [anyWidth, allWidth] = await toggle.locator("label").evaluateAll(labels => labels.map(l => l.offsetWidth))
    assert.equal(anyWidth, allWidth)
    assert.equal(segments.width, (await page.locator("#group-filter").boundingBox()).width - 24)
    await any.press("ArrowRight")
    assert.ok(await toggle.getByRole("radio", { name: "All of" }).isChecked())
    await page.keyboard.press("ArrowLeft")
    assert.ok(await any.isChecked())
    await group("CB4").focus()
    await page.getByRole("tooltip", { name: "From CB4 Needs Assessment" }).waitFor()
    await group("CB7").hover()
    await page.getByRole("tooltip", { name: "From CB7 Needs Assessment" }).waitFor()
    await group("BKREA (119 + 33)").check()
    await group("Crystal's list").check()
    await count(221)
    await mode("All of")
    await count(72)
    await page.click("#clear-groups")
    assert.ok(await funnel.isHidden())
    await group("CB7").check()
    await group("CB4").check()
    await count(0)
    await mode("Any of")
    await count(65)
    await group("CB4").uncheck()
    await count(20)
    await page.locator('[data-key="LandUse"] summary').click()
    await checkFunnel(funnel)
    const community = page.getByRole("checkbox", { name: "Community facilities", exact: true })
    assert.match(await community.locator("..").innerText(), /16$/)
    await community.check()
    await count(16)
    await page.click("#select-area")
    for (const [x,y] of [[360,160],[1230,160],[1090,755]]) await page.mouse.click(x,y)
    await page.mouse.dblclick(370,755)
    assert.equal(await page.locator("#selected-count").innerText(), "16 parcels selected")
    await page.click("#tree-view")
    await page.locator("#tree .selected").first().waitFor()
    const ids = await treeSelection(page)
    const opacity = await page.evaluate(() => mapProbe.getPaintProperty("parcels", "fill-opacity"))
    assert.deepEqual(opacity[2].sort(), ids)
    assert.equal(await page.locator(".matches b").innerText(), "16")
    assert.equal(await page.locator(".lots span:not(.dim)").count(), 16)
    await open()
    await mode("All of")
    // Simulate another planner removing the first matching membership.
    await page.route("**/api/soft-sites", async route => {
      const response = await route.fetch()
      const json = await response.json()
      json.lots[ids[0]]["group:CB7"] = ""
      await route.fulfill({ response, json })
    }, { times: 1 })
    await page.click("#sync")
    await page.getByText("15 of 7,792 parcels").waitFor()
    assert.ok(await group("CB7").isChecked())
    assert.ok(await page.locator('[name=match][value=all]').isChecked())
    assert.deepEqual(await treeSelection(page), ids)
    assert.equal(await page.locator(".selected.dim").count(), 1)
    assert.equal(await page.locator(".matches b").innerText(), "15")
    assert.equal(await page.locator(".color-active summary").innerText(), "Land use")
    await page.click("#clear-groups")
    assert.ok(await funnel.isHidden())
    assert.ok(await page.locator('[data-key="LandUse"].filter-active').count())
    await group("CB7").check()
    await page.click("#clear-all")
    assert.equal(await page.locator("#count").innerText(), "7,792 parcels")
    assert.deepEqual(await treeSelection(page), ids)
    assert.ok(await funnel.isHidden())
    await open()
    assert.ok(!await group("CB7").isChecked())
    await group("CB7").check()
    await group("CB4").check()
    await count(0)
    await page.keyboard.press("Escape")
    const first = page.locator("#tree .lots span").first()
    await first.scrollIntoViewIfNeeded()
    const { x, y, width, height } = await first.boundingBox()
    await page.click("#select-area")
    await page.mouse.click(x,y)
    await page.mouse.click(x+width,y)
    await page.mouse.click(x+width,y+height)
    await page.mouse.dblclick(x,y+height)
    assert.deepEqual(await treeSelection(page), [])
    assert.deepEqual(writes, [])
  })
}

// Restore only fields touched by a test, even when it fails partway through.
function restoreAfter(t, edit) {
  t.after(async () => {
    if (edit.memberships) {
      const { columns } = await (await authenticatedFetch(url + "api/soft-sites")).json()
      for (const name of Object.keys(edit.memberships)) {
        if (!columns.includes("group:" + name)) delete edit.memberships[name]
      }
    }
    const response = await authenticatedFetch(url + "api/soft-sites", { method: "POST",
      headers: { "Content-Type": "application/json" }, body: JSON.stringify(edit) })
    assert.ok(response.ok, await response.text())
  })
}

if (process.env.WORKER_PREVIEW) {
  // These edits target only the disposable, loopback Worker started by host:preview.
  const saved = async () => {
    const { parseScenario } = await import("../src/scenario.js")
    return parseScenario(await (await authenticatedFetch(url + "api/soft-sites.csv")).text())
  }
  const openEditor = async t => {
    const page = await openPage(t)
    await page.goto(url)
    await page.click("#tree-view")
    await page.locator("#sync:enabled").waitFor({ state: "attached" })
    return page
  }
  const lot = (page, key) => page.locator(`#tree [data-bbl="${key}"]`)
  const failOnce = page => page.route("**/api/soft-sites", route =>
    route.fulfill({ status: 503, json: { error: "Please retry." } }), { times: 1 })

  test("session loss preserves a draft while the planner logs in in another tab", async t => {
    const page = await openEditor(t)
    await lot(page, "1006700001").click()
    await page.fill("#comment", "Keep this draft")
    await page.context().clearCookies()
    await page.click("#scenario-title")
    await page.click("#sync")
    await page.locator("#scenario-status").getByText(/Log in again/).waitFor()
    const other = await page.context().newPage()
    await other.route(/^https:/, route => route.abort())
    await openApp(other, url)
    await other.close()
    await page.click("#sync")
    await page.getByText(/Synced at/).waitFor()
    assert.equal(await page.inputValue("#comment"), "Keep this draft")
  })

  test("blocked selection shows feedback during a save and during Sync with a draft", async t => {
    const page = await openEditor(t)
    const p = "1006700001", q = "1006740001"
    await lot(page, p).click()
    for (const saving of [true, false]) {
      const hold = Promise.withResolvers()
      await page.route("**/api/soft-sites", async route => {
        await hold.promise
        if (saving) await route.fulfill({ json: { saved: true } })
        else await route.continue()
      }, { times: 1 })
      try {
        if (saving) {
          await page.click("#add-to summary")
          await page.locator("#memberships").getByLabel("CB7").check()
        } else {
          await page.fill("#comment", "Keep this draft")
          await page.click("#scenario-title")
          await page.click("#sync")
        }
        await page.locator("#sync:disabled").waitFor({ state: "attached" })
        await lot(page, q).click()
        assert.deepEqual(await treeSelection(page), [p])
        assert.match(await page.innerText("#selection-status"), saving ? /Saving.*Select again/ : /Syncing.*Select again/)
      } finally {
        hold.resolve()
      }
      await page.locator("#sync:enabled").waitFor({ state: "attached" })
      assert.equal(await page.innerText("#selection-status"), "")
      assert.deepEqual(await treeSelection(page), [p])
    }
    assert.equal(await page.inputValue("#comment"), "Keep this draft")
    await lot(page, q).click()
    await page.click("#draft [value=discard]")
    await page.locator("#bbl").getByText(q).waitFor()
  })

  test("Cancel drops a failed batch and changing selection cannot retarget it", async t => {
    const page = await openEditor(t)
    await lot(page, "1006700001").click()
    await lot(page, "1006740001").click({ modifiers: ["Shift"] })
    const member = page.locator("#memberships").getByLabel("CB7", { exact: true })
    for (const cancel of [true, false]) {
      await page.click("#add-to summary")
      await member.check()
      await failOnce(page)
      await page.click("#apply-bulk")
      await page.getByText("Please retry.").waitFor()
      if (cancel) await page.click("#cancel-bulk")
      else await lot(page, "1010390038").click({ modifiers: ["Shift"] })
      await page.click("#add-to summary")
      assert.ok(!await member.isChecked())
      assert.ok(await page.isDisabled("#apply-bulk"))
      await page.keyboard.press("Escape")
    }
  })

  test("scenario menu creates empty groups even with a selected lot, and preserves failed input", async t => {
    const page = await openEditor(t)
    const dialog = page.locator("#new-group")
    const name = "Shortlist " + Date.now()
    for (const selected of [false, true]) {
      const group = selected ? name + " B" : name
      if (selected) await lot(page, "1006700001").click()
      await page.click("#scenario-title")
      await page.click("#create-group")
      const input = dialog.getByLabel("Group name")
      await input.fill(" CB4 ")
      await dialog.getByText("Create group", { exact: true }).click()
      await dialog.getByText(/unique/).waitFor()
      await input.fill(group)
      if (selected) {
        await dialog.getByLabel(/Description/).fill("For review")
        await failOnce(page)
        await dialog.locator("[type=submit]").click()
        await dialog.getByText("Please retry.").waitFor()
        assert.equal(await input.inputValue(), group)
        assert.ok(!(await saved()).columns.includes("group:" + group))
      }
      await dialog.locator("[type=submit]").click()
      await dialog.waitFor({ state: "hidden" })
      const data = await saved()
      const field = "group:" + group
      assert.ok(data.columns.includes(field))
      assert.equal(data.notes[field], selected ? "For review" : "")
      assert.ok([...data.lots.values()].every(row => !row[field]))
      await page.click("#scenario-title")
      await page.click("#sync")
      await page.getByText(/Synced at/).waitFor()
      const option = page.locator("#group-options").getByLabel(group, { exact: true })
      assert.ok(!await option.isChecked())
      if (selected) {
        await option.hover()
        await page.getByRole("tooltip", { name: "For review" }).waitFor()
        assert.equal(await page.locator("#tags button").count(), 1)
      }
      await page.click("#scenario-title")
    }
  })

  test("checkboxes and tags save individual memberships, retry and dim in place", async t => {
    const page = await openEditor(t)
    const id = "1011000001"
    restoreAfter(t, { type: "groups", bbls: [id], memberships: { CB7: false, CB4: false } })
    const parcel = lot(page, id)
    await parcel.click()
    await page.getByText("No groups", { exact: true }).waitFor()
    const member = name => page.locator("#memberships").getByLabel(name, { exact: true })
    const tag = name => page.getByRole("button", { name: "Remove from " + name })
    await page.click("#add-to summary")
    await failOnce(page)
    await member("CB7").check()
    await page.getByText("Please retry.").waitFor()
    assert.ok(!(await saved()).lots.has(id))
    await page.getByText("Retry", { exact: true }).click()
    await tag("CB7").waitFor()
    assert.equal((await saved()).lots.get(id)["group:CB7"], "Y")
    await page.click("#add-to summary")
    await member("CB4").check()
    await tag("CB4").waitFor()
    assert.equal((await saved()).lots.get(id)["group:CB4"], "Y")
    await page.keyboard.press("Escape")
    await page.click("#scenario-title")
    await page.locator("#group-options").getByLabel("CB7").check()
    await page.keyboard.press("Escape")
    await tag("CB7").click()
    await tag("CB7").waitFor({ state: "detached" })
    assert.equal((await saved()).lots.get(id)["group:CB7"], "")
    assert.ok(await parcel.evaluate(el => el.matches(".selected.dim")))
    assert.ok(await tag("CB4").isVisible())
    await page.click("#add-to summary")
    assert.ok(!await member("CB7").isChecked())
    await member("CB4").uncheck()
    await tag("CB4").waitFor({ state: "detached" })
    assert.ok(!(await saved()).lots.has(id))
  })

  test("comment drafts survive Sync and failed writes, with save, discard and stay before leaving", async t => {
    const page = await openEditor(t)
    const p = "1006700001", q = "1006740001"
    restoreAfter(t, { type: "comment", bbls: [p], comment: "" })
    const box = page.locator("#comment")
    const text = 'Check "site",\nsecond line'
    await lot(page, p).click()
    await box.fill(text)
    await failOnce(page)
    await page.click("#save-comment")
    await page.getByText("Please retry.").waitFor()
    assert.equal(await box.inputValue(), text)
    assert.equal((await saved()).lots.get(p).comments, "")
    await page.click("#save-comment")
    await page.getByText("Saved", { exact: true }).waitFor()
    assert.equal((await saved()).lots.get(p).comments, text)
    await box.fill("unfinished")
    const result = await authenticatedFetch(url + "api/soft-sites", { method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "comment", bbls: [p], comment: "Another planner" }) })
    assert.equal(result.status, 200)
    await page.click("#scenario-title")
    await page.click("#sync")
    await page.getByText(/Synced at/).waitFor()
    await page.keyboard.press("Escape")
    assert.equal(await box.inputValue(), "unfinished")
    await page.click("#cancel-comment")
    assert.equal(await box.inputValue(), "Another planner")
    await box.fill("pending")
    await page.keyboard.press("Escape")
    await page.click("#draft [value=stay]")
    assert.equal(await box.inputValue(), "pending")
    await lot(page, q).click()
    await page.click("#draft [value=discard]")
    await page.locator("#bbl").getByText(q).waitFor()
    assert.equal(await box.inputValue(), "")
    assert.equal((await saved()).lots.get(p).comments, "Another planner")
    await lot(page, p).click()
    assert.equal(await box.inputValue(), "Another planner")
    await box.fill("Overwrite")
    await lot(page, q).click()
    await page.click("#draft [value=save]")
    await page.locator("#bbl").getByText(q).waitFor()
    assert.equal((await saved()).lots.get(p).comments, "Overwrite")
    await lot(page, p).click()
    await box.fill("")
    await page.click("#save-comment")
    await page.getByText("Saved", { exact: true }).waitFor()
    const row = (await saved()).lots.get(p)
    assert.equal(row.comments, "")
    assert.equal(row["group:CB4"], "Y")
  })
}

if (process.env.WORKER_PREVIEW) {
  test("map draft stays with its parcel through a membership change, view switch and failed save on exit", async t => {
    const page = await openPage(t)
    restoreAfter(t, { type: "groups", bbls: ["1011300001"], memberships: { CB4: false } })
    await page.goto(url)
    await page.getByText("7,792 parcels").waitFor()
    await page.mouse.click(...await parcelPoint(page, museum))
    await page.fill("#comment", "Keep this draft")
    await page.click("#add-to summary")
    const group = page.locator("#memberships").getByLabel("CB4", { exact: true })
    await group.check()
    await page.getByRole("button", { name: "Remove from CB4" }).waitFor()
    await page.keyboard.press("Escape")
    await page.click("#tree-view")
    await page.locator("#tree .selected").first().waitFor()
    assert.equal(await page.inputValue("#comment"), "Keep this draft")
    await page.click("#map-view")
    await page.mouse.click(...await parcelPoint(page, park))
    await page.route("**/api/soft-sites", route => route.abort(), { times: 1 })
    await page.click("#draft [value=save]")
    await page.locator("#edit-error").waitFor()
    assert.equal(await page.innerText("#bbl"), "1011300001")
    assert.equal(await page.inputValue("#comment"), "Keep this draft")
    await page.click("#cancel-comment")
    await page.getByRole("button", { name: "Remove from CB4" }).click()
    await page.getByText("No groups", { exact: true }).waitFor()
    const data = await (await authenticatedFetch(url + "api/soft-sites")).json()
    assert.ok(!data.lots["1011300001"])
  })
}

if (process.env.WORKER_PREVIEW) {
  test("Add to creates a group immediately for one lot and stages changes for a mixed selection", async t => {
    const page = await openPage(t)
    await page.setViewportSize({ width: 1024, height: 700 })
    const writes = []
    page.on("request", req => {
      if (req.method() === "POST" && req.url().endsWith("/api/soft-sites")) writes.push(req.postDataJSON())
    })
    const saved = async () => (await (await authenticatedFetch(url + "api/soft-sites")).json())
    const p = "1006700001", q = "1010390038"
    const one = "Visit " + Date.now(), both = "Review " + Date.now()
    restoreAfter(t, { type: "groups", bbls: [p,q], memberships: {
      CB4: true, CB7: false, [one]: false, [both]: false,
    } })
    const open = () => page.click("#add-to summary")
    const member = name => page.locator("#memberships").getByRole("checkbox", { name, exact: true })
    const createGroup = async name => {
      await page.click("#create-selected")
      await page.fill("#new-group input", name)
      await page.fill("#new-group textarea", "Walkthrough")
      await page.click("#new-group [type=submit]")
      await page.locator("#new-group").waitFor({ state: "hidden" })
    }
    await page.goto(url)
    await page.click("#tree-view")
    await page.locator(`[data-bbl="${p}"]`).click()
    await open()
    await createGroup(one)
    assert.equal(writes.length, 1)
    assert.deepEqual(writes[0].bbls, [p])
    await page.getByRole("button", { name: "Remove from " + one }).waitFor()
    await page.click("#scenario-title")
    await page.locator("#group-options").getByLabel(one, { exact: true }).check()
    await page.keyboard.press("Escape")
    await page.locator(`[data-bbl="${q}"]`).click({ modifiers: ["Shift"] })
    assert.equal(await page.locator("#tree .selected.dim").count(), 1)
    assert.equal(await page.locator("#bulk-tools #add-to + #clear-selection").count(), 1)
    await open()
    for (const [name, checked, mixed, count] of [
      ["CB4", true, false, "2/2"], [one, false, true, "1/2"], ["CB7", false, false, "0/2"],
    ]) {
      assert.deepEqual(await member(name).evaluate(el => [el.checked, el.indeterminate,
        el.parentElement.querySelector(".member-count").textContent]), [checked, mixed, count])
    }
    await member(one).click()
    assert.ok(await member(one).isChecked())
    await member(one).click()
    assert.ok(!await member(one).isChecked())
    await member(one).click()
    assert.ok(await member(one).evaluate(el => el.indeterminate))
    assert.ok(await page.isDisabled("#apply-bulk"))
    await member(one).click()
    await createGroup(both)
    await page.click("#cancel-bulk")
    await open()
    assert.ok(await page.isHidden("#pending-group"))
    assert.ok(await member(one).evaluate(el => el.indeterminate))
    await member("CB7").check()
    await page.keyboard.press("Escape")
    await open()
    assert.ok(!await member("CB7").isChecked())
    assert.equal(writes.length, 1)
    const before = await saved()
    await member(one).click()
    await member("CB4").uncheck()
    await member("CB7").check()
    await createGroup(both)
    assert.equal(writes.length, 1)
    await page.route("**/api/soft-sites", route => route.fulfill({ status: 409, json: { error: "Another edit was saving. Try again." } }), { times: 1 })
    await page.click("#apply-bulk")
    await page.getByText("Another edit was saving. Try again.").waitFor()
    await page.click("#scenario-title")
    await page.click("#sync")
    await page.getByText(/Synced at/).waitFor()
    await page.keyboard.press("Escape")
    await open()
    assert.equal(await page.innerText("#apply-bulk"), "Retry")
    assert.ok(!await member("CB4").isChecked())
    assert.ok(await member("CB7").isChecked())
    assert.equal(await member(one).evaluate(el => el.parentElement.querySelector(".member-count").textContent), "2/2")
    assert.deepEqual(await saved(), before)
    assert.ok((await page.innerText("#pending-group")).includes(both))
    assert.ok(await member(one).isChecked())
    assert.deepEqual(await treeSelection(page), [p,q])
    await page.click("#apply-bulk")
    await page.locator("#bulk-status").getByText("Saved").waitFor()
    assert.equal(writes.length, 3)
    assert.deepEqual(writes[1], writes[2])
    assert.deepEqual(writes[2].memberships, { [one]: true, CB4: false, CB7: true })
    assert.deepEqual(writes[2].bbls, [p,q])
    assert.deepEqual(await treeSelection(page), [p,q])
    assert.equal(await page.locator("#tree .selected.dim").count(), 0)
    const after = await saved()
    assert.equal(after.notes["group:" + both], "Walkthrough")
    for (const [key, row] of Object.entries(before.lots)) {
      const included = key === p || key === q
      assert.deepEqual(after.lots[key], {
        ...row, ["group:" + both]: included ? "Y" : "",
        ...(included ? { "group:CB4": "", "group:CB7": "Y", ["group:" + one]: "Y" } : {}),
      })
    }
  })
}
