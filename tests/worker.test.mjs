import assert from "node:assert/strict"
import { test } from "node:test"
import { worker } from "../src/worker.js"
import { parseScenario } from "../src/scenario.js"

const p = "1000000001", q = "1000000002"
const original = "BBL,group:A,score\nnotes,Test,\n1000000001,Y,007\n9999999999,Y,-1"
function fixture() {
  let data = original, version = 0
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
