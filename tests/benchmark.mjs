// Run separately from the test suite to avoid competing for GPU time.
import { openApp } from "./login.mjs"
import assert from "node:assert/strict"
import { observeMap } from "./map-probe.mjs"
import { chromium } from "playwright-core"

const browser = await chromium.launch({ channel: "chrome", args: ["--enable-unsafe-swiftshader"] })
async function run() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  page.setDefaultTimeout(15000)
  const errors = []
  page.on("pageerror", error => errors.push(error.message))
  await observeMap(page)
  await openApp(page, process.env.APP_URL || "http://127.0.0.1:8000/")
  await page.waitForFunction(() => window.mapProbe?.loaded() && !document.querySelector("#select-area").disabled)
  const times = { load: Math.round(await page.evaluate(() => performance.now())) }
  const renderer = await page.evaluate(() => {
    const gl = mapProbe.getCanvas().getContext("webgl2")
    const info = gl.getExtension("WEBGL_debug_renderer_info")
    return info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL)
  })
  // Time from input dispatch to the first fully loaded render after the change.
  async function measure(name, event, action) {
    await page.evaluate(type => {
      window.elapsed = null
      document.addEventListener(type, e => {
        const start = e.timeStamp
        function rendered() {
          if (!mapProbe.loaded()) return
          mapProbe.off("render", rendered)
          window.elapsed = performance.now() - start
        }
        mapProbe.on("render", rendered)
      }, { capture: true, once: true })
    }, event)
    await action()
    await page.waitForFunction(() => window.elapsed !== null)
    times[name] = Math.round(await page.evaluate(() => window.elapsed))
  }
  const point = await page.evaluate(() => {
    const { x, y } = mapProbe.project([-73.99429, 40.76819])
    const { left, top } = mapProbe.getCanvas().getBoundingClientRect()
    return [x + left, y + top]
  })
  await measure("click", "click", () => page.mouse.click(...point))
  assert.equal(await page.locator("#bbl").innerText(), "1011000001")
  await page.locator('[data-key="LandUse"] summary').click()
  await measure("commercial", "click", () => page.getByRole("checkbox", { name: "Commercial", exact: true }).check())
  const far = page.locator('[data-key="BuiltFAR"]')
  await far.locator("summary").click()
  await measure("far", "input", () => far.getByLabel("Max", { exact: true }).fill("4"))
  await measure("color", "click", () => far.getByRole("switch").click())
  await page.keyboard.press("Escape")
  async function polygon(name) {
    await page.locator("#select-area").click()
    for (const [x, y] of [[360, 160], [1230, 160], [1090, 755]]) await page.mouse.click(x, y)
    await measure(name, "dblclick", () => page.mouse.dblclick(370, 755))
  }
  await polygon("filteredArea")
  assert.equal(await page.locator("#selected-count").innerText(), "255 parcels selected")
  for (const motion of ["pan", "zoom"]) {
    times[motion + "FPS"] = await page.evaluate(kind => new Promise(resolve => {
      const map = mapProbe
      let frames = 0
      const count = () => frames++
      map.on("render", count)
      const start = performance.now()
      map.once("moveend", () => {
        map.off("render", count)
        resolve(Math.round(frames * 1000 / (performance.now() - start)))
      })
      if (kind === "pan") map.panBy([180, 0], { duration: 1000 })
      else map.zoomIn({ duration: 1000 })
    }), motion)
  }
  await page.locator("#fit").click()
  await page.waitForFunction(() => !mapProbe.isMoving() && mapProbe.loaded())
  await measure("reset", "click", () => page.locator("#clear-all").click())
  await polygon("all")
  assert.equal(await page.locator("#selected-count").innerText(), "7,792 parcels selected")
  await far.locator("summary").click()
  await measure("broad", "input", () => far.getByLabel("Max", { exact: true }).fill("20"))
  await measure("zero", "input", () => far.getByLabel("Max", { exact: true }).fill("-1"))
  assert.equal(await page.locator("#count").innerText(), "0 of 7,792 parcels")
  assert.equal(await page.locator("#selected-count").innerText(), "7,792 parcels selected")
  await page.keyboard.press("Escape")
  await measure("replaceAll", "click", () => page.mouse.click(...point))
  assert.equal(await page.locator("#bbl").innerText(), "1011000001")
  assert.ok(await page.getByRole("alert").isHidden(), "Check street tile availability")
  assert.deepEqual(errors, [])
  await page.close()
  console.log(renderer, times)
}

try {
  console.log("Chrome", browser.version())
  for (let i = 0; i < 3; i++) await run()
} finally {
  await browser.close()
}
