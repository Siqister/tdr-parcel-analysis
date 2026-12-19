import assert from "node:assert/strict"
import { before, after, test } from "node:test"
import { chromium } from "playwright-core"

const url = "http://127.0.0.1:8000/"
let browser
before(async () => {
  browser = await chromium.launch({ channel: "chrome", args: ["--enable-unsafe-swiftshader"] })
})
after(async () => browser?.close())

async function openPage(t) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1024 } })
  t.after(() => page.close())
  page.setDefaultTimeout(10000)
  // Exercise the real local renderer without depending on the tile service.
  await page.route(/^https:/, route => route.fulfill({ status: 503 }))
  return page
}

test("desktop layout, full extract and navigation without street tiles", async t => {
  const page = await openPage(t)
  await page.goto(url)
  await page.getByText("16,588 parcels").waitFor()
  await page.getByText(/basemap details are unavailable/).waitFor()
  const box = selector => page.locator(selector).boundingBox()
  assert.equal((await box("header")).height, 80)
  assert.equal((await box("header > details")).width, 240)
  assert.deepEqual(await box("#map"), { x: 360, y: 80, width: 1080, height: 944 })
  for (const name of ["Clusters", "Zoning tree"]) {
    assert.ok(await page.getByRole("button", { name }).isDisabled())
  }

  const scale = page.locator(".maplibregl-ctrl-scale")
  const original = await scale.innerText()
  const canvas = page.locator("canvas")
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
  await page.waitForFunction(() => document.querySelector("canvas").clientWidth === 744)
  assert.deepEqual(await box("#map"), { x: 280, y: 80, width: 744, height: 620 })
  assert.equal(await page.getByRole("status").first().innerText(), "16,588 parcels")
})

test("missing parcel file shows an error and leaves map controls disabled", async t => {
  const page = await openPage(t)
  await page.route("**/parcels.geojson", route => route.fulfill({ status: 404 }))
  await page.goto(url)
  await page.getByText("Map unavailable").waitFor()
  assert.match(await page.getByRole("alert").innerText(), /prepared parcel file/)
  assert.ok(await page.getByRole("button", { name: "Zoom in" }).isDisabled())
})

test("scenario and filter previews open independently and preserve the map", async t => {
  const page = await openPage(t)
  await page.goto(url)
  await page.getByText("16,588 parcels").waitFor()
  const menus = page.locator("header details[open]")
  const trigger = name => page.locator("header summary", { hasText: name })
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
  await trigger("Land use").click()
  assert.equal(await menus.count(), 1)
  const colors = await menus.locator(".swatch").evaluateAll(items =>
    items.map(item => getComputedStyle(item).backgroundColor))
  assert.deepEqual(colors, ["rgb(255, 120, 71)", "rgb(255, 227, 70)", "rgb(205, 233, 249)", "rgb(217, 210, 233)"])
  await trigger("Zoning district").click()
  assert.equal(await menus.count(), 1)
  assert.equal(await menus.locator("button:disabled").count(), 3)
  await page.keyboard.press("Escape")
  assert.equal(await menus.count(), 0)
  await trigger("Land use").click()
  await page.locator("aside").click()
  assert.equal(await menus.count(), 0)
  assert.equal(await page.locator("#count").innerText(), "16,588 parcels")
})

test("inspection persists across hover and clears on Escape or empty map", async t => {
  const page = await openPage(t)
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(url)
  await page.getByText("16,588 parcels").waitFor()
  const value = key => page.locator('[data-field="' + key + '"]').innerText()
  const canvas = page.locator("canvas")
  const beforeHover = await canvas.screenshot()
  await page.mouse.move(800, 440)
  await page.waitForFunction(() => document.querySelector("canvas").style.cursor === "pointer")
  assert.notDeepEqual(await canvas.screenshot(), beforeHover)
  assert.ok(await page.locator("#inspection").isHidden())
  await page.mouse.click(800, 440)
  await page.getByText("1000 5 AVENUE").waitFor()
  const bbl = page.locator("#bbl")
  assert.equal(await bbl.innerText(), "1011110001")
  assert.equal(await value("LandUse"), "09 · Open space or recreation")
  assert.equal(await value("LotArea"), "36,590,000 ft²")
  assert.equal(await value("BuiltFAR"), "0.00")
  assert.equal(await page.locator("#sections details[open] dd").count(), 10)
  assert.equal(await page.locator("#sections details:not([open])").count(), 5)
  await page.getByText("Buildings & units").click()
  assert.equal(await value("NumFloors"), "—")
  await page.mouse.move(795, 422)
  assert.equal(await bbl.innerText(), "1011110001")
  await page.mouse.click(795, 422)
  assert.equal(await bbl.innerText(), "1011300001")
  assert.equal(await value("NumFloors"), "7")
  assert.equal(await value("BuiltFAR"), "1.84")
  await page.locator("header summary", { hasText: "Land use" }).click()
  await page.keyboard.press("Escape")
  assert.ok(await page.locator("#inspection").isVisible())
  await page.keyboard.press("Escape")
  assert.ok(await page.locator("#inspection").isHidden())
  await page.mouse.click(800, 440)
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
  await page.getByText("16,588 parcels").waitFor()
  await page.mouse.click(900, 552)
  await page.getByText("Custom", { exact: true }).waitFor()
  assert.ok(await page.getByText("Custom area").isHidden())
  await page.getByText("Custom", { exact: true }).click()
  assert.ok(await page.getByText("Custom area").isVisible())
  assert.equal(await page.locator("#sections dd").count(), 1)
})
