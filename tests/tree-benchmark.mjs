// Run alone with the prepared app on port 8000, as for the Chrome tests.
import { openApp } from "./login.mjs"
import assert from "node:assert/strict"
import { chromium } from "playwright-core"
import { observeMap } from "./map-probe.mjs"

async function run(browser, viewport) {
  const page = await browser.newPage({ viewport })
  const errors = []
  page.on("pageerror", error => errors.push(error.message))
  page.setDefaultTimeout(10000)
  await page.route("https://tiles.openfreemap.org/**", route => route.fulfill({ status: 503 }))
  await observeMap(page)
  await openApp(page, process.env.APP_URL || "http://127.0.0.1:8000/")
  await page.waitForFunction(() => window.mapProbe?.loaded() && !document.querySelector("#tree-view").disabled)
  const times = {}
  // Start at input dispatch. Allow one paint opportunity after the app's frame
  // callbacks. First entry also waits for the asynchronous overview layout.
  async function measure(name, action, event = "click") {
    await page.evaluate(type => {
      window.elapsed = null
      document.addEventListener(type, e => {
        function ready() {
          if (!document.querySelector("#window").style.height) return requestAnimationFrame(ready)
          requestAnimationFrame(() => { window.elapsed = performance.now() - e.timeStamp })
        }
        requestAnimationFrame(ready)
      }, { capture: true, once: true })
    }, event)
    await action()
    await page.waitForFunction(() => window.elapsed !== null)
    times[name] = Math.round(await page.evaluate(() => window.elapsed))
  }
  await measure("open", () => page.click("#tree-view"))
  const tree = page.locator("#tree")
  assert.equal(await tree.locator(".tree-row").count(), 104)
  assert.equal(await tree.locator("[data-bbl]").count(), 7792)
  await page.selectOption("#district", "R8")
  await measure("select", () => tree.locator('[data-district="R8"] .lots span').first().click())
  assert.equal(await page.locator(".selections b").innerText(), "1")
  await page.click('[data-key="LandUse"] summary')
  await measure("commercial", () => page.getByRole("checkbox", { name: "Commercial", exact: true }).check())
  assert.equal(await page.locator(".matches b").innerText(), "583")
  const far = page.locator('[data-key="BuiltFAR"]')
  await far.locator("summary").click()
  await measure("far", () => far.getByLabel("Max", { exact: true }).fill("4"), "input")
  assert.equal(await page.locator(".matches b").innerText(), "255")
  await measure("color", () => far.getByRole("switch").click())
  await page.keyboard.press("Escape")
  await measure("clear", () => page.click("#clear-all"))
  assert.equal(await page.locator(".matches b").innerText(), "7,792")
  await measure("zoom", () => page.click('[aria-label="Zoom in tree"]'))
  assert.equal((await tree.locator(".lots span").first().boundingBox()).height, 12.5)
  await page.click('[aria-label="Reset tree zoom"]')
  await page.selectOption("#district", "R8")
  const {x, y, width, height} = await tree.boundingBox()
  await page.click("#select-area")
  for (const [dx, dy] of [[5,5], [width-10,5], [width-10,height-10]]) await page.mouse.click(x+dx,y+dy)
  await measure("polygon", () => page.mouse.dblclick(x+5, y+height-10), "dblclick")
  const selected = await tree.locator(".selected").count()
  assert.ok(selected > 1)
  times.scrollFPS = await tree.evaluate(panel => new Promise(resolve => {
    let frames = 0
    const start = performance.now(), top = panel.scrollTop
    function scroll() {
      const elapsed = performance.now() - start
      if (elapsed >= 1000) return resolve(Math.round(frames * 1000 / elapsed))
      panel.scrollTop = top + elapsed * 3
      frames++
      requestAnimationFrame(scroll)
    }
    requestAnimationFrame(scroll)
  }))
  assert.deepEqual(errors, [])
  await page.close()
  console.log(viewport.width, selected, times)
}

const browser = await chromium.launch({ channel: "chrome", args: ["--enable-unsafe-swiftshader"] })
try {
  console.log("Chrome", browser.version())
  for (const viewport of [{width:1024, height:700}, {width:1440, height:1024}]) {
    for (let i = 0; i < 3; i++) await run(browser, viewport)
  }
} finally {
  await browser.close()
}
