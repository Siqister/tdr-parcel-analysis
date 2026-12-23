// Writes to a freshly seeded, disposable loopback Worker. Never use APP_URL here.
import { openApp } from "./login.mjs"
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { chromium } from "playwright-core"
import { downloadCsv, parseScenario } from "../src/scenario.js"
import { observeMap } from "./map-probe.mjs"

const url = "http://127.0.0.1:8787/"
const p = "1006700001", q = "1006740001"
const expected = parseScenario(await readFile("data/raw/soft-sites.csv", "utf8"))
const lot = (page, id) => page.locator('[data-bbl="' + id + '"]')
const open = page => page.click("#scenario-title")
const close = page => page.keyboard.press("Escape")
const member = (page, name) => page.locator("#memberships").getByRole("checkbox", { name, exact: true })

async function download(page) {
  const [file] = await Promise.all([page.waitForEvent("download"), page.click("#download")])
  assert.equal(file.suggestedFilename(), "soft-sites.csv")
  assert.deepEqual(parseScenario(await readFile(await file.path(), "utf8")), parseScenario(downloadCsv(expected)))
}

async function sync(page) {
  const [response] = await Promise.all([
    page.waitForResponse(url + "api/soft-sites"), page.click("#sync"),
  ])
  assert.equal(response.status(), 200)
  const { columns, notes, lots } = await response.json()
  assert.equal(downloadCsv({ columns, notes, lots: new Map(Object.entries(lots)) }), downloadCsv(expected))
  await page.getByText(/Synced at/).waitFor()
}

async function save(page, button) {
  const [response] = await Promise.all([
    page.waitForResponse(r => r.url() === url + "api/soft-sites" && r.request().method() === "POST"),
    page.click(button),
  ])
  assert.equal(response.status(), 200, await response.text())
  await page.locator("#sync:enabled").waitFor({ state: "attached" })
}

async function configure(page, group, category) {
  await page.click('[data-key="LandUse"] summary')
  await page.getByRole("checkbox", { name: category, exact: true }).check()
  await close(page)
  await open(page)
  await page.locator("#group-options").getByLabel(group, { exact: true }).check()
}

function state(page) {
  return page.evaluate(() => {
    const tree = document.querySelector("#tree")
    return {
      view: document.querySelector(".view[aria-current=true]").id,
      camera: [mapProbe.getCenter(), mapProbe.getZoom()],
      position: [tree.scrollTop, tree.scrollLeft, document.querySelector("#detail-zoom").innerText],
      coloring: document.querySelector(".color-active summary").innerText,
      filters: [...document.querySelectorAll("#attributes input:checked, #group-options input:checked, [name=match]:checked")]
        .map(input => [input.value, input.parentElement.textContent]),
      matches: document.querySelector("#count").innerText,
      selection: tree.hidden ? document.querySelector("#bbl").innerText :
        [...tree.querySelectorAll(".selected")].map(el => el.dataset.bbl).sort(),
    }
  })
}

const browser = await chromium.launch({ channel: "chrome", args: ["--max-active-webgl-contexts=32"] })
try {
  const pages = []
  for (let i = 0; i < 20; i++) {
    const page = await browser.newPage({ viewport: { width: i % 2 ? 1024 : 1440, height: 800 } })
    page.setDefaultTimeout(20000)
    await page.route("https://tiles.openfreemap.org/**", route => route.fulfill({ status: 503 }))
    if (i < 2) await observeMap(page)
    await openApp(page, url)
    await page.getByText("7,792 parcels").waitFor()
    await open(page)
    await page.getByText(/Synced at/).waitFor()
    pages.push(page)
  }
  const [alice, bob] = pages
  await download(bob)
  console.log("20 independent sessions ready on the original CSV")
  for (const page of [alice, bob]) {
    await page.click("#tree-view")
    await lot(page, p).click()
  }
  await bob.click("#map-view")
  await bob.evaluate(() => mapProbe.jumpTo({ center: [-74, 40.75], zoom: 15 }))
  await lot(alice, q).click({ modifiers: ["Shift"] })
  await alice.click("#add-to summary")
  await alice.click("#create-selected")
  await alice.fill("#new-group input", "Shortlist")
  await alice.fill("#new-group textarea", "Discuss together")
  await alice.click("#new-group [type=submit]")
  await save(alice, "#apply-bulk")
  expected.columns.push("group:Shortlist")
  expected.notes["group:Shortlist"] = "Discuss together"
  for (const id of [p, q]) expected.lots.get(id)["group:Shortlist"] = "Y"

  await bob.fill("#comment", "Check access")
  await save(bob, "#save-comment")
  expected.lots.get(p).comments = "Check access"
  await alice.click('[aria-label="Zoom in tree"]')
  await alice.click('[data-key="BuiltFAR"] summary')
  await alice.locator("#attributes details[open] .color-toggle").click()
  await close(alice)
  await configure(alice, "CB4", "Commercial")
  await alice.locator("#group-filter label").filter({ hasText: "All of" }).click()
  await configure(bob, "CB7", "Community facilities")
  const before = await Promise.all([state(alice), state(bob)])
  assert.deepEqual(before.map(s => s.view), ["tree-view", "map-view"])
  assert.deepEqual(before[0].selection, [p, q])
  assert.equal(before[1].selection, p)
  assert.ok(before[0].position[0] > 0)
  assert.equal(before[1].camera[1], 15)
  assert.notEqual(before[0].coloring, before[1].coloring)
  await download(bob)
  assert.equal(await bob.locator("#group-options").getByText("Shortlist").count(), 0)
  await Promise.all([sync(alice), sync(bob)])
  assert.deepEqual(await Promise.all([state(alice), state(bob)]), before)
  for (const page of [alice, bob]) {
    await close(page)
    if (page === alice) await lot(page, q).click({ modifiers: ["Shift"] })
    assert.equal(await page.inputValue("#comment"), "Check access")
    await page.getByRole("button", { name: "Remove from Shortlist" }).waitFor()
  }
  console.log("Stale save, fresh download and both private views verified")

  await alice.fill("#comment", "Alice's update")
  await bob.fill("#comment", "Bob's update")
  await save(alice, "#save-comment")
  await save(bob, "#save-comment")
  expected.lots.get(p).comments = "Bob's update"
  await alice.fill("#comment", "Unpublished")
  await open(alice)
  await alice.route("**/api/soft-sites", route => route.fulfill({ status: 503 }), { times: 1 })
  const draftState = await state(alice)
  await alice.click("#sync")
  await alice.getByText(/Previous data retained/).waitFor()
  assert.deepEqual(await state(alice), draftState)
  assert.equal(await alice.inputValue("#comment"), "Unpublished")
  await sync(alice)
  await download(alice)
  await close(alice)
  assert.equal(await alice.inputValue("#comment"), "Unpublished")
  await alice.click("#cancel-comment")
  assert.equal(await alice.inputValue("#comment"), "Bob's update")
  console.log("Conflicting comments and draft through failed and successful Sync verified")

  await bob.click("#tree-view")
  for (const page of [alice, bob]) {
    await lot(page, q).click({ modifiers: ["Shift"] })
    await page.click("#add-to summary")
  }
  await member(alice, "CB7").check()
  await member(bob, "CB4").uncheck()
  await alice.route("**/api/soft-sites", route => route.fulfill({ status: 503, json: { error: "Retry this edit" } }), { times: 1 })
  await alice.click("#apply-bulk")
  await alice.getByText("Retry this edit").waitFor()
  assert.ok(await member(alice, "CB7").isChecked())
  await download(pages[2])
  const start = Date.now()
  await Promise.all([save(alice, "#apply-bulk"), save(bob, "#apply-bulk")])
  console.log("Concurrent bulk saves including retry took", Date.now() - start, "ms")
  for (const id of [p, q]) Object.assign(expected.lots.get(id), { "group:CB7": "Y", "group:CB4": "" })
  await Promise.all([open(alice), open(bob)])
  const refresh = Date.now()
  await Promise.all(pages.map(async page => {
    await sync(page)
    await page.locator("#group-options").getByLabel("Shortlist").waitFor()
    await download(page)
  }))
  console.log("20 sessions synced and downloaded identical expected CSVs in", Date.now() - refresh, "ms")
} finally {
  await browser.close()
}
