// Read-only exercise for the workshop server. Run while the CSV is stable.
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { chromium } from "playwright-core"
import { downloadCsv, parseScenario } from "../src/scenario.js"

const url = new URL(process.env.APP_URL || "http://127.0.0.1:8787/")
const browser = await chromium.launch({ channel: "chrome" })
try {
  const initial = await fetch(new URL("/api/soft-sites", url))
  assert.equal(initial.status, 200)
  assert.match(initial.headers.get("cache-control"), /no-store/)
  const { lots, notes, columns } = await initial.json()
  const expected = parseScenario(downloadCsv({ lots: new Map(Object.entries(lots)), notes, columns }))
  const pages = []
  // Stagger map loads on one machine, then refresh all sessions together.
  for (let i = 0; i < 20; i++) {
    const page = await browser.newPage({ viewport: { width: i % 2 ? 1024 : 1440, height: 800 } })
    page.setDefaultTimeout(20000)
    await page.route("https://tiles.openfreemap.org/**", route => route.fulfill({ status: 503 }))
    await page.goto(url.href)
    await page.getByText("7,792 parcels").waitFor()
    await page.locator("#scenario-title").click()
    await page.getByText(/Synced at/).waitFor()
    const count = await page.locator("#scenario-count").innerText()
    assert.ok(count.startsWith(Object.keys(lots).length + " annotated lots"))
    if (!i) console.log(count)
    if (i < 2) {
      await page.click("#tree-view")
      await page.locator("#tree [data-bbl]").first().waitFor()
      assert.equal(await page.locator("#tree [data-bbl]").count(), 7792)
      await page.click("#map-view")
      await page.locator("#scenario-title").click()
    }
    pages.push(page)
  }
  const start = Date.now()
  await Promise.all(pages.map(async page => {
    const [response] = await Promise.all([page.waitForResponse(res => res.url().endsWith("/api/soft-sites")), page.click("#sync")])
    assert.equal(response.status(), 200)
    assert.deepEqual((await response.json()).lots, lots)
    const [file] = await Promise.all([page.waitForEvent("download"), page.click("#download")])
    assert.equal(file.suggestedFilename(), "soft-sites.csv")
    assert.deepEqual(parseScenario(await readFile(await file.path(), "utf8")), expected)
  }))
  console.log("20 separate browser sessions synced and downloaded matching CSVs in", Date.now() - start, "ms")
} finally {
  await browser.close()
}
