import assert from "node:assert/strict"
import { test } from "node:test"
import { worker } from "../src/worker.js"
import { parseScenario } from "../src/scenario.js"

const p = "1000000001", q = "1000000002"
const original = "BBL,group:A,score\nnotes,Test,\n1000000001,Y,007\n9999999999,Y,-1"
function fixture(seed = original) {
  let data = seed, version = 0
  const copies = new Map()
  const bucket = {
    async get(key) {
      assert.equal(key, "soft-sites.csv")
      const snapshot = data
      return { text: async () => snapshot, etag: String(version) }
    },
    async put(key, value, options) {
      if (key.startsWith("recovery/")) return copies.set(key, value)
      assert.equal(key, "soft-sites.csv")
      if (options.onlyIf.etagMatches !== String(version)) return null
      assert.ok([...copies.values()].includes(data))
      data = value
      return { etag: String(++version) }
    },
  }
  const limiter = { limit: async () => ({ success: true }) }
  const env = { SCENARIOS: bucket, READS: limiter, WRITES: limiter }
  const app = worker(new Set([p,q]))
  const send = (edit, path = "/api/soft-sites") => {
    const body = JSON.stringify(edit)
    const options = edit ? { method: "POST", body, headers: {
      "Content-Length": String(Buffer.byteLength(body)), "Content-Type": "application/json",
    } } : {}
    return app.fetch(new Request("https://example.org" + path, options), env)
  }
  return { send, copies, env, read: () => parseScenario(data) }
}

const comment = value => ({ type: "comment", bbls: [p], comment: value })
const create = (name, bbls = []) => ({ type: "groups", bbls, create: { name, description: "Review" } })

test("simultaneous edits reapply to the latest version and preserve untouched cells", async () => {
  const { send, read, copies } = fixture()
  const edits = await Promise.all([send(comment("first")), send(create("Team", [p,q]))])
  assert.ok(edits.every(response => response.ok))
  assert.equal(read().lots.get(p).comments, "first")
  assert.equal(read().lots.get(p)["group:Team"], "Y")
  assert.equal(read().lots.get(q)["group:Team"], "Y")
  assert.equal(read().notes["group:Team"], "Review")
  assert.equal(read().lots.get(p).score, "007")
  assert.equal(read().lots.get("9999999999").score, "-1")
  assert.ok([...copies.values()].includes(original))
  assert.ok((await send(comment("second"))).ok)
  assert.equal(read().lots.get(p).comments, "second")
  assert.ok((await send(comment(""))).ok)
  assert.equal(read().lots.get(p).comments, "")
  assert.ok((await send({ type: "groups", bbls: [p,q], memberships: { Team: false, A: true } })).ok)
  for (const key of [p,q]) {
    assert.equal(read().lots.get(key)["group:Team"], "")
    assert.equal(read().lots.get(key)["group:A"], "Y")
  }
  assert.equal(parseScenario([...copies.values()].at(-1)).lots.get(q)["group:Team"], "Y")
})

test("only one concurrent group creation succeeds, including empty groups", async () => {
  const { send, read } = fixture()
  const results = await Promise.all([send(create("New")), send(create("New"))])
  assert.deepEqual(results.map(r => r.status).sort(), [200,400])
  assert.equal(read().notes["group:New"], "Review")
})

test("reject invalid batches, replacement, oversized bodies and rate-limited edits", async () => {
  const { send, copies, env } = fixture()
  for (const bad of [create(" "), create("A"), create("Group", [p,"9999999999"]),
    { type: "groups", bbls: [p,q], memberships: { A: false, missing: true } },
    { type: "groups", bbls: [], memberships: { A: true } },
    { type: "groups", bbls: [p] },
    { csv: original }, comment(1), comment("x".repeat(8001))]) {
    assert.equal((await send(bad)).status, 400)
  }
  assert.equal((await send(comment("x".repeat(262145)))).status, 413)
  env.WRITES = { limit: async () => ({ success: false }) }
  assert.equal((await send(comment("blocked"))).status, 429)
  assert.equal(copies.size, 0)
})

test("private backups, uncached reads and protected download only", async () => {
  const { send, copies } = fixture()
  await send(comment("=1+2"))
  const path = "/" + [...copies.keys()][0]
  for (const route of [path, "/api" + path, "/api/recovery", "/api/soft-sites/backup"]) {
    assert.equal((await send(undefined, route)).status, 404)
    assert.equal((await send(comment("change"), route)).status, 404)
  }
  const response = await send()
  assert.equal(response.headers.get("Cache-Control"), "no-store")
  assert.equal((await response.json()).lots[p].comments, "=1+2")
  const download = await send(undefined, "/api/soft-sites.csv")
  assert.match(download.headers.get("Content-Disposition"), /soft-sites.csv/)
  assert.equal(parseScenario(await download.text()).lots.get(p).comments, "\t'=1+2")
})

test("a conflicting group name rejects the whole selection edit before any writes", async () => {
  const { send, read, copies } = fixture()
  const batch = { ...create("A", [p,q]), memberships: { A: false } }
  const before = read()
  assert.equal((await send(batch)).status, 400)
  assert.equal(copies.size, 0)
  assert.deepEqual(read(), before)
  batch.create.name = "New group"
  assert.equal((await send(batch)).status, 200)
  assert.equal(copies.size, 1)
  const after = read()
  for (const id of [p,q]) {
    assert.equal(after.lots.get(id)["group:A"], "")
    assert.equal(after.lots.get(id)["group:New group"], "Y")
  }
  assert.equal(after.lots.get(p).score, "007")
  assert.equal(after.lots.get("9999999999")["group:A"], "Y")
})

test("request guards reject bad headers and rate-limited reads without writing", async () => {
  const { send, env, copies } = fixture()
  const app = worker(new Set([p]))
  const body = JSON.stringify(comment("blocked"))
  for (const [name, value, status] of [
    ["Origin", "https://elsewhere.example", 403],
    ["Content-Type", "text/plain", 415],
    ["Content-Length", null, 413],
  ]) {
    const headers = new Headers({ "Content-Type": "application/json", "Content-Length": String(body.length) })
    if (value === null) headers.delete(name)
    else headers.set(name, value)
    const request = new Request("https://example.org/api/soft-sites", { method: "POST", headers, body })
    assert.equal((await app.fetch(request, env)).status, status, name)
  }
  env.READS = { limit: async () => ({ success: false }) }
  assert.equal((await send()).status, 429)
  assert.equal((await send(undefined, "/api/soft-sites.csv")).status, 429)
  assert.equal(copies.size, 0)
})

test("at 128 columns edits can use existing fields but cannot add a comment or group column", async () => {
  const header = ["BBL", ...Array.from({ length: 126 }, (_, i) => "custom" + i)].join(",")
  const { send, copies, read } = fixture(header + ",group:A")
  assert.equal((await send(comment("first"))).status, 400)
  assert.equal((await send(create("New"))).status, 400)
  assert.equal(copies.size, 0)
  assert.equal((await send({ type: "groups", bbls: [p], memberships: { A: true } })).status, 200)
  assert.equal(read().columns.length, 128)
  const existing = fixture(header + ",comments")
  assert.equal((await existing.send(comment("first"))).status, 200)
  assert.equal(existing.read().lots.get(p).comments, "first")
})

test("exhausted conditional writes advise a direct retry without Sync", async () => {
  const { send, env, read } = fixture()
  const put = env.SCENARIOS.put
  let conflicts = 0
  env.SCENARIOS.put = (key, ...args) => {
    if (key === "soft-sites.csv" && conflicts++ < 4) return null
    return put(key, ...args)
  }
  const edit = create("Review", [p,q])
  const response = await send(edit)
  assert.equal(response.status, 409)
  assert.equal((await response.json()).error, "Another edit was saving. Try again.")
  assert.deepEqual(read(), parseScenario(original))
  assert.equal((await send(edit)).status, 200)
  assert.equal(read().lots.get(q)["group:Review"], "Y")
})
