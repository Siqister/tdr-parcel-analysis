import assert from "node:assert/strict"
import { test } from "node:test"
import { worker } from "../src/worker.js"
import { parseScenario } from "../src/scenario.js"

const p = "1000000001", q = "1000000002"
const original = "BBL,group:A,score\nnotes,Test,\n1000000001,Y,007\n9999999999,Y,-1"
const origin = "https://example.org"
function login(app, env, password = env.WORKSHOP_PASSWORD, from = origin) {
  const body = new URLSearchParams({ password })
  return app.fetch(new Request(origin + "/login", {
    method: "POST", body, headers: { Origin: from, "Content-Length": String(body.toString().length) },
  }), env)
}

async function fixture(seed = original) {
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
  const env = {
    SCENARIOS: bucket, READS: limiter, WRITES: limiter, LOGINS: limiter,
    ASSETS: { fetch: async () => new Response(null, { status: 404 }) },
    WORKSHOP_PASSWORD: "test + & café",
  }
  const app = worker(new Set([p,q]))
  const session = await login(app, env)
  assert.equal(session.status, 303)
  const cookie = session.headers.get("Set-Cookie").split(";")[0]
  const send = (edit, path = "/api/soft-sites") => {
    const body = JSON.stringify(edit)
    const options = edit ? { method: "POST", body, headers: {
      "Content-Length": String(Buffer.byteLength(body)), "Content-Type": "application/json",
    } } : {}
    const request = new Request(origin + path, options)
    request.headers.set("Cookie", cookie)
    return app.fetch(request, env)
  }
  return { app, send, copies, env, cookie, read: () => parseScenario(data) }
}

const comment = value => ({ type: "comment", bbls: [p], comment: value })
const create = (name, bbls = []) => ({ type: "groups", bbls, create: { name, description: "Review" } })

test("simultaneous edits reapply to the latest version and preserve untouched cells", async () => {
  const { send, read, copies } = await fixture()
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
  const { send, read } = await fixture()
  const results = await Promise.all([send(create("New")), send(create("New"))])
  assert.deepEqual(results.map(r => r.status).sort(), [200,400])
  assert.equal(read().notes["group:New"], "Review")
})

test("reject invalid batches, replacement, oversized bodies and rate-limited edits", async () => {
  const { send, copies, env } = await fixture()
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
  const { send, copies } = await fixture()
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
  const { send, read, copies } = await fixture()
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
  const { send, env, copies, cookie } = await fixture()
  const app = worker(new Set([p]))
  const body = JSON.stringify(comment("blocked"))
  for (const [name, value, status] of [
    ["Origin", "https://elsewhere.example", 403],
    ["Content-Type", "text/plain", 415],
    ["Content-Length", null, 413],
  ]) {
    const headers = new Headers({ cookie, "Content-Type": "application/json", "Content-Length": String(body.length) })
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
  const { send, copies, read } = await fixture(header + ",group:A")
  assert.equal((await send(comment("first"))).status, 400)
  assert.equal((await send(create("New"))).status, 400)
  assert.equal(copies.size, 0)
  assert.equal((await send({ type: "groups", bbls: [p], memberships: { A: true } })).status, 200)
  assert.equal(read().columns.length, 128)
  const existing = await fixture(header + ",comments")
  assert.equal((await existing.send(comment("first"))).status, 200)
  assert.equal(existing.read().lots.get(p).comments, "first")
})

test("exhausted conditional writes advise a direct retry without Sync", async () => {
  const { send, env, read } = await fixture()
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

test("the shared login checks origin, limits attempts and sets a protected session", async () => {
  const { app, env } = await fixture()
  const incorrect = await login(app, env, "wrong")
  assert.equal(incorrect.status, 401)
  assert.equal(incorrect.headers.get("Set-Cookie"), null)
  assert.equal((await login(app, env, env.WORKSHOP_PASSWORD, "https://other.example")).status, 403)
  assert.equal((await login(app, env, "x".repeat(4096))).status, 400)
  const success = await login(app, env)
  assert.equal(success.headers.get("Location"), "/")
  const cookie = success.headers.get("Set-Cookie")
  assert.match(cookie, /^__Host-workshop=.*; Path=\/; Secure; HttpOnly; SameSite=Lax; Max-Age=43200$/)
  assert.ok(!cookie.includes(env.WORKSHOP_PASSWORD))
  env.LOGINS = { limit: async () => ({ success: false }) }
  assert.equal((await login(app, env)).status, 429)
})

test("unauthorized files, reads, downloads and edits never reach assets or R2", async t => {
  const { app, env, cookie } = await fixture()
  let accesses = 0
  env.ASSETS.fetch = env.SCENARIOS.get = () => { accesses++ }
  async function denied(value, status = 401) {
    const body = JSON.stringify(comment("blocked"))
    for (const path of ["/parcels.geojson", "/api/soft-sites", "/api/soft-sites.csv", "/config.json"]) {
      const response = await app.fetch(new Request(origin + path, { headers: { cookie: value } }), env)
      assert.equal(response.status, status)
    }
    const response = await app.fetch(new Request(origin + "/api/soft-sites", {
      method: "POST", body, headers: { cookie: value, "Content-Type": "application/json", "Content-Length": String(body.length) },
    }), env)
    assert.equal(response.status, status)
    assert.equal(accesses, 0)
  }
  await denied("")
  await denied(cookie.slice(0, -1) + (cookie.endsWith("a") ? "b" : "a"))
  await denied(cookie.replace(/=\d+/, "=9999999999999"))
  const now = Date.now()
  const clock = t.mock.method(Date, "now", () => now + 43200000)
  await denied(cookie)
  clock.mock.restore()
  env.WORKSHOP_PASSWORD = "rotated"
  await denied(cookie)
  delete env.WORKSHOP_PASSWORD
  await denied(cookie, 503)
  assert.equal((await login(app, env, "")).status, 503)
})
